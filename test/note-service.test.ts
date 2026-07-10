import { describe, expect, it } from 'vitest'
import type { NoteRepository, NewNoteRecord } from '../server/domain/notes/note-repository'
import { NoteConflictError, NoteNotFoundError, NoteService } from '../server/domain/notes/note-service'

class FakeRepository implements NoteRepository {
  note = null as Awaited<ReturnType<NoteRepository['find']>>
  trashed = null as Awaited<ReturnType<NoteRepository['findTrash']>>
  conflict = false
  async list() { return this.note ? [this.note] : [] }
  async listDocuments() { return this.note ? [this.note] : [] }
  async listTrash() { return this.trashed ? [this.trashed] : [] }
  async find() { return this.note }
  async findTrash() { return this.trashed }
  async findByPath(path: string) { return this.note?.path === path ? this.note : null }
  async create(record: NewNoteRecord) { return this.note = { ...record, etag: 'v1' } }
  async update(record: NewNoteRecord) { return this.conflict ? null : (this.note = { ...record, etag: 'v2' }) }
  async trash(_id: string, _etag: string, trashId: string, deletedAt: string) {
    if (!this.note) return { status: 'not-found' as const }
    if (this.conflict) return { status: 'conflict' as const }
    this.trashed = { ...this.note, trashId, deletedAt, etag: 'trash-v1' }
    this.note = null
    return { status: 'ok' as const, value: this.trashed }
  }

  async restore() {
    if (!this.trashed) return { status: 'not-found' as const }
    if (this.conflict) return { status: 'conflict' as const }
    const { trashId: _trashId, deletedAt: _deletedAt, ...note } = this.trashed
    this.note = { ...note, etag: 'restored-v1' }
    this.trashed = null
    return { status: 'ok' as const, value: this.note }
  }

  async purge() {
    if (!this.trashed) return { status: 'not-found' as const }
    if (this.conflict) return { status: 'conflict' as const }
    this.trashed = null
    return { status: 'ok' as const, value: undefined }
  }
}

describe('NoteService', () => {
  it('creates a Markdown note with an injected UUID v7 and timestamps', async () => {
    const repository = new FakeRepository()
    const service = new NoteService(repository, () => new Date('2026-07-10T12:00:00Z'), () => '01980000-0000-7000-8000-000000000000')

    const note = await service.create({ title: 'Plan', path: 'plans/plan.md', tags: ['planning'], content: '# Plan\n[[Roadmap]]\n[[Roadmap|again]]' })

    expect(note).toMatchObject({ id: '01980000-0000-7000-8000-000000000000', links: ['Roadmap'], createdAt: '2026-07-10T12:00:00.000Z' })
  })

  it('reports an optimistic concurrency conflict', async () => {
    const repository = new FakeRepository()
    const service = new NoteService(repository)
    await service.create({ title: 'Plan', path: 'plan.md', tags: [], content: 'first' })
    repository.conflict = true

    await expect(service.update(repository.note!.id, { title: 'Plan', path: 'plan.md', tags: [], content: 'stale' }, 'old')).rejects.toBeInstanceOf(NoteConflictError)
  })

  it('rejects duplicate paths on create and rename', async () => {
    const repository = new FakeRepository()
    const service = new NoteService(repository)
    await service.create({ title: 'Plan', path: 'plan.md', tags: [], content: 'first' })

    await expect(service.create({ title: 'Copy', path: 'plan.md', tags: [], content: 'copy' })).rejects.toBeInstanceOf(NoteConflictError)

    const first = repository.note!
    repository.findByPath = async path => path === 'taken.md' ? { ...first, id: '01980000-0000-7000-8000-000000000001', path } : first
    await expect(service.update(first.id, { title: 'Plan', path: 'taken.md', tags: [], content: 'first' }, first.etag)).rejects.toBeInstanceOf(NoteConflictError)
  })

  it('moves a note to trash and restores its identity and content', async () => {
    const repository = new FakeRepository()
    const ids = ['01980000-0000-7000-8000-000000000000', '01980000-0000-7000-8000-000000000001', '01980000-0000-7000-8000-000000000002']
    const service = new NoteService(repository, () => new Date('2026-07-10T12:00:00Z'), () => ids.shift()!)
    const note = await service.create({ title: 'Plan', path: 'plan.md', tags: [], content: '# Plan' })

    const trashed = await service.delete(note.id, note.etag)
    expect(trashed).toMatchObject({ id: note.id, trashId: '01980000-0000-7000-8000-000000000001', content: '# Plan' })
    await expect(service.get(note.id)).rejects.toBeInstanceOf(NoteNotFoundError)

    const restored = await service.restore(trashed.trashId, trashed.etag)
    expect(restored).toMatchObject({ id: note.id, path: 'plan.md', content: '# Plan' })
  })

  it('rejects restoration when the original path has been reused', async () => {
    const repository = new FakeRepository()
    const ids = ['01980000-0000-7000-8000-000000000000', '01980000-0000-7000-8000-000000000001']
    const service = new NoteService(repository, undefined, () => ids.shift()!)
    const note = await service.create({ title: 'Plan', path: 'plan.md', tags: [], content: '# Plan' })
    const trashed = await service.delete(note.id, note.etag)
    repository.note = { ...note, id: '01980000-0000-7000-8000-000000000099', etag: 'replacement' }

    await expect(service.restore(trashed.trashId, trashed.etag)).rejects.toBeInstanceOf(NoteConflictError)
  })
})
