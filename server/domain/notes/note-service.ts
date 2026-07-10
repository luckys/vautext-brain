import type { CreateNoteRequest, UpdateNoteRequest } from '../../../shared/contracts/notes'
import { v7 as uuidv7 } from 'uuid'
import type { NoteRepository } from './note-repository'
import { isAttachmentTarget, parseWikilinks } from '../../../shared/utils/wikilinks'

export class NoteConflictError extends Error {}
export class NoteNotFoundError extends Error {}

export class NoteService {
  constructor(
    private readonly repository: NoteRepository,
    private readonly now: () => Date = () => new Date(),
    private readonly createId: () => string = uuidv7
  ) {}

  list() {
    return this.repository.list()
  }

  listDocuments() {
    return this.repository.listDocuments()
  }

  listTrash() {
    return this.repository.listTrash()
  }

  async get(id: string) {
    const note = await this.repository.find(id)
    if (!note) throw new NoteNotFoundError('Note not found')
    return note
  }

  async create(input: CreateNoteRequest) {
    if (await this.repository.findByPath(input.path)) throw new NoteConflictError('A note already exists at this path')
    const timestamp = this.now().toISOString()
    return this.repository.create({
      id: this.createId(),
      title: input.title,
      path: input.path,
      tags: input.tags,
      content: input.content,
      links: this.outgoingTargets(input.content),
      createdAt: timestamp,
      updatedAt: timestamp
    })
  }

  async update(id: string, input: UpdateNoteRequest, expectedEtag: string) {
    const current = await this.repository.find(id)
    if (!current) throw new NoteNotFoundError('Note not found')
    const pathOwner = await this.repository.findByPath(input.path)
    if (pathOwner && pathOwner.id !== id) throw new NoteConflictError('A note already exists at this path')
    const updated = await this.repository.update({
      id,
      title: input.title,
      path: input.path,
      tags: input.tags,
      content: input.content,
      links: this.outgoingTargets(input.content),
      createdAt: current.createdAt,
      updatedAt: this.now().toISOString()
    }, expectedEtag)
    if (!updated) throw new NoteConflictError('Note changed since it was loaded')
    return updated
  }

  async delete(id: string, expectedEtag: string) {
    const result = await this.repository.trash(id, expectedEtag, this.createId(), this.now().toISOString())
    if (result.status === 'not-found') throw new NoteNotFoundError('Note not found')
    if (result.status === 'conflict') throw new NoteConflictError('Note changed since it was loaded')
    return result.value
  }

  async restore(trashId: string, expectedEtag: string) {
    const trashed = await this.repository.findTrash(trashId)
    if (!trashed) throw new NoteNotFoundError('Trashed note not found')
    const pathOwner = await this.repository.findByPath(trashed.path)
    if (pathOwner) throw new NoteConflictError('Another note already uses this path')
    const result = await this.repository.restore(trashId, expectedEtag, this.createId())
    if (result.status === 'not-found') throw new NoteNotFoundError('Trashed note not found')
    if (result.status === 'conflict') throw new NoteConflictError('Trashed note changed or its identifier is already active')
    return result.value
  }

  async purge(trashId: string, expectedEtag: string) {
    const result = await this.repository.purge(trashId, expectedEtag, this.createId())
    if (result.status === 'not-found') throw new NoteNotFoundError('Trashed note not found')
    if (result.status === 'conflict') throw new NoteConflictError('Trashed note changed since it was loaded')
  }

  private outgoingTargets(content: string) {
    return [...new Set(parseWikilinks(content).filter(link => !isAttachmentTarget(link.target)).map(link => link.target))]
  }
}
