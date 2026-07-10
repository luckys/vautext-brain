import type { Note, NoteSummary, SearchDocument, TrashedNote, TrashedNoteSummary } from '../../shared/contracts/notes'
import type { R2Bucket, R2Conditional, R2Object, R2PutOptions } from '@cloudflare/workers-types'
import type { NewNoteRecord, NoteMutationResult, NoteRepository } from '../domain/notes/note-repository'

const PREFIX = 'notes/'
const TRASH_PREFIX = 'trash/'
const SUFFIX = '.md'

export class R2NoteRepository implements NoteRepository {
  constructor(private readonly bucket: R2Bucket) {}

  async list(): Promise<NoteSummary[]> {
    const notes: NoteSummary[] = []
    let cursor: string | undefined
    do {
      const page = await this.bucket.list({ prefix: PREFIX, cursor, include: ['customMetadata'] })
      for (const object of page.objects) {
        const note = this.toSummary(object)
        if (note) notes.push(note)
      }
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    return notes.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  }

  async listDocuments(): Promise<SearchDocument[]> {
    const summaries = await this.list()
    const documents: SearchDocument[] = []
    for (let index = 0; index < summaries.length; index += 20) {
      const batch = summaries.slice(index, index + 20)
      const notes = await Promise.all(batch.map(summary => this.find(summary.id)))
      for (const note of notes) {
        if (note) documents.push({ id: note.id, title: note.title, path: note.path, tags: note.tags, content: note.content })
      }
    }
    return documents
  }

  async listTrash(): Promise<TrashedNoteSummary[]> {
    const notes: TrashedNoteSummary[] = []
    let cursor: string | undefined
    do {
      const page = await this.bucket.list({ prefix: TRASH_PREFIX, cursor, include: ['customMetadata'] })
      for (const object of page.objects) {
        const note = this.toTrashSummary(object)
        if (note) notes.push(note)
      }
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    return notes.sort((left, right) => right.deletedAt.localeCompare(left.deletedAt))
  }

  async findByPath(path: string): Promise<NoteSummary | null> {
    const notes = await this.list()
    return notes.find(note => note.path === path) ?? null
  }

  async find(id: string): Promise<Note | null> {
    const object = await this.bucket.get(this.key(id))
    if (!object) return null
    const summary = this.toSummary(object)
    if (!summary || !('text' in object)) return null
    return { ...summary, content: await object.text() }
  }

  async findTrash(trashId: string): Promise<TrashedNote | null> {
    const object = await this.bucket.get(this.trashKey(trashId))
    if (!object) return null
    const summary = this.toTrashSummary(object)
    if (!summary || !('text' in object)) return null
    return { ...summary, content: await object.text() }
  }

  async create(note: NewNoteRecord): Promise<Note> {
    const object = await this.bucket.put(this.key(note.id), note.content, this.options(note, { etagDoesNotMatch: '*' }))
    if (!object) throw new Error('Generated note identifier already exists')
    return { ...note, etag: object.etag }
  }

  async update(note: NewNoteRecord, expectedEtag: string): Promise<Note | null> {
    const object = await this.bucket.put(this.key(note.id), note.content, this.options(note, { etagMatches: expectedEtag }))
    return object ? { ...note, etag: object.etag } : null
  }

  async trash(id: string, expectedEtag: string, trashId: string, deletedAt: string): Promise<NoteMutationResult<TrashedNoteSummary>> {
    const source = await this.bucket.get(this.key(id))
    if (!source || !('text' in source)) return { status: 'not-found' }
    const note = this.toSummary(source)
    if (!note) return { status: 'not-found' }
    if (source.etag !== expectedEtag) return { status: 'conflict' }
    const content = await source.text()
    const sourceMetadata = source.customMetadata
    if (!sourceMetadata) return { status: 'not-found' }
    const trashObject = await this.bucket.put(this.trashKey(trashId), content, this.trashOptions(sourceMetadata, trashId, deletedAt, 'pending', { etagDoesNotMatch: '*' }))
    if (!trashObject) return { status: 'conflict' }

    const tombstone = await this.bucket.put(this.key(id), '', {
      onlyIf: { etagMatches: expectedEtag },
      customMetadata: { deleted: 'true', trashId },
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' }
    })
    if (!tombstone) {
      await this.bucket.delete(this.trashKey(trashId))
      return { status: 'conflict' }
    }
    const committed = await this.bucket.put(this.trashKey(trashId), content, this.trashOptions(sourceMetadata, trashId, deletedAt, 'committed', { etagMatches: trashObject.etag }))
    if (!committed) {
      await this.bucket.put(this.key(id), content, {
        onlyIf: { etagMatches: tombstone.etag },
        customMetadata: sourceMetadata,
        httpMetadata: { contentType: 'text/markdown; charset=utf-8' }
      })
      await this.bucket.delete(this.trashKey(trashId))
      return { status: 'conflict' }
    }
    try {
      await this.bucket.delete(this.key(id))
    } catch {
      // The tombstone is the durable deletion; a later cleanup can remove it.
    }
    return { status: 'ok', value: { ...note, trashId, deletedAt, etag: committed.etag } }
  }

  async restore(trashId: string, expectedEtag: string, _operationId: string): Promise<NoteMutationResult<Note>> {
    const source = await this.bucket.get(this.trashKey(trashId))
    if (!source || !('text' in source)) return { status: 'not-found' }
    const trashed = this.toTrashSummary(source)
    if (!trashed) return { status: 'not-found' }
    if (source.etag !== expectedEtag) return { status: 'conflict' }
    const content = await source.text()
    if (!source.customMetadata) return { status: 'not-found' }
    const restored = await this.bucket.put(this.key(trashed.id), content, this.activeOptions(source.customMetadata, { etagDoesNotMatch: '*' }))
    if (!restored) return { status: 'conflict' }
    const consumed = await this.bucket.put(this.trashKey(trashId), '', {
      onlyIf: { etagMatches: expectedEtag },
      customMetadata: { restored: 'true', trashId },
      httpMetadata: { contentType: 'text/plain; charset=utf-8' }
    })
    if (consumed) {
      try {
        await this.bucket.delete(this.trashKey(trashId))
      } catch {
        // The restore tombstone is hidden and can be cleaned up later.
      }
    }
    return { status: 'ok', value: this.toActiveNote(trashed, content, restored.etag) }
  }

  async purge(trashId: string, expectedEtag: string, operationId: string): Promise<NoteMutationResult<void>> {
    const source = await this.bucket.head(this.trashKey(trashId))
    if (!source || !this.toTrashSummary(source)) return { status: 'not-found' }
    const tombstone = await this.bucket.put(this.trashKey(trashId), `purged:${operationId}`, {
      onlyIf: { etagMatches: expectedEtag },
      customMetadata: { purged: 'true', trashId },
      httpMetadata: { contentType: 'text/plain; charset=utf-8' }
    })
    if (!tombstone) return { status: 'conflict' }
    try {
      await this.bucket.delete(this.trashKey(trashId))
    } catch {
      // The purge tombstone already destroyed the content.
    }
    return { status: 'ok', value: undefined }
  }

  private key(id: string) {
    return `${PREFIX}${id}${SUFFIX}`
  }

  private trashKey(trashId: string) {
    return `${TRASH_PREFIX}${trashId}${SUFFIX}`
  }

  private options(note: NewNoteRecord, onlyIf: R2Conditional): R2PutOptions {
    return {
      onlyIf,
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
      customMetadata: this.metadata(note)
    }
  }

  private trashOptions(metadata: Record<string, string>, trashId: string, deletedAt: string, trashState: 'pending' | 'committed', onlyIf: R2Conditional): R2PutOptions {
    return {
      onlyIf,
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
      customMetadata: { ...metadata, trashId, deletedAt, trashState }
    }
  }

  private activeOptions(metadata: Record<string, string>, onlyIf: R2Conditional): R2PutOptions {
    const customMetadata = { ...metadata }
    delete customMetadata.trashId
    delete customMetadata.deletedAt
    delete customMetadata.trashState
    return {
      onlyIf,
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
      customMetadata
    }
  }

  private metadata(note: Pick<NewNoteRecord, 'id' | 'title' | 'path' | 'tags' | 'links' | 'createdAt' | 'updatedAt'>): Record<string, string> {
    const metadata: Record<string, string> = {
      schemaVersion: '1',
      id: note.id,
      title: note.title,
      path: note.path,
      tags: JSON.stringify(note.tags),
      createdAt: note.createdAt,
      updatedAt: note.updatedAt
    }
    const encodedLinks = JSON.stringify(note.links)
    if (new TextEncoder().encode(JSON.stringify({ ...metadata, links: encodedLinks })).byteLength <= 1_000) metadata.links = encodedLinks
    else metadata.linksTruncated = 'true'
    return metadata
  }

  private toSummary(object: R2Object): NoteSummary | null {
    const metadata = object.customMetadata
    if (metadata?.schemaVersion !== '1' || metadata.deleted === 'true') return null
    const id = metadata.id ?? object.key.slice(PREFIX.length, -SUFFIX.length)
    if (!metadata.title || !metadata.path || !metadata.createdAt || !metadata.updatedAt) return null
    let tags: string[] = []
    let links: string[] = []
    try {
      const parsed = JSON.parse(metadata.tags ?? '[]')
      if (Array.isArray(parsed) && parsed.every(tag => typeof tag === 'string')) tags = parsed
      const parsedLinks = JSON.parse(metadata.links ?? '[]')
      if (Array.isArray(parsedLinks) && parsedLinks.every(link => typeof link === 'string')) links = parsedLinks
    } catch {
      return null
    }
    return {
      id,
      title: metadata.title,
      path: metadata.path,
      tags,
      links,
      ...(metadata.linksTruncated === 'true' ? { linksTruncated: true } : {}),
      createdAt: metadata.createdAt,
      updatedAt: metadata.updatedAt,
      etag: object.etag
    }
  }

  private toTrashSummary(object: R2Object): TrashedNoteSummary | null {
    const summary = this.toSummary(object)
    const metadata = object.customMetadata
    if (!summary || !metadata?.trashId || !metadata.deletedAt || metadata.trashState !== 'committed') return null
    return { ...summary, trashId: metadata.trashId, deletedAt: metadata.deletedAt }
  }

  private toActiveNote(note: TrashedNoteSummary, content: string, etag: string): Note {
    const { trashId: _trashId, deletedAt: _deletedAt, ...summary } = note
    return {
      ...summary,
      content,
      etag
    }
  }
}
