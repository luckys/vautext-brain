import type { Note, NoteSummary, SearchDocument } from '../../shared/contracts/notes'
import type { R2Bucket, R2Conditional, R2Object, R2PutOptions } from '@cloudflare/workers-types'
import type { NewNoteRecord, NoteRepository } from '../domain/notes/note-repository'

const PREFIX = 'notes/'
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

  async create(note: NewNoteRecord): Promise<Note> {
    const object = await this.bucket.put(this.key(note.id), note.content, this.options(note, { etagDoesNotMatch: '*' }))
    if (!object) throw new Error('Generated note identifier already exists')
    return { ...note, etag: object.etag }
  }

  async update(note: NewNoteRecord, expectedEtag: string): Promise<Note | null> {
    const object = await this.bucket.put(this.key(note.id), note.content, this.options(note, { etagMatches: expectedEtag }))
    return object ? { ...note, etag: object.etag } : null
  }

  async delete(id: string, expectedEtag: string): Promise<'deleted' | 'not-found' | 'conflict'> {
    if (!await this.bucket.head(this.key(id))) return 'not-found'
    const tombstone = await this.bucket.put(this.key(id), '', {
      onlyIf: { etagMatches: expectedEtag },
      customMetadata: { deleted: 'true' },
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' }
    })
    if (!tombstone) return 'conflict'
    try {
      await this.bucket.delete(this.key(id))
    } catch {
      // The tombstone is the durable deletion; a later cleanup can remove it.
    }
    return 'deleted'
  }

  private key(id: string) {
    return `${PREFIX}${id}${SUFFIX}`
  }

  private options(note: NewNoteRecord, onlyIf: R2Conditional): R2PutOptions {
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
    return {
      onlyIf,
      httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
      customMetadata: metadata
    }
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
}
