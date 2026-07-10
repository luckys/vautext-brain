import { describe, expect, it } from 'vitest'
import type { NoteRepository, NewNoteRecord } from '../server/domain/notes/note-repository'
import { NoteConflictError, NoteService } from '../server/domain/notes/note-service'

class FakeRepository implements NoteRepository {
  note = null as Awaited<ReturnType<NoteRepository['find']>>
  conflict = false
  async list() { return this.note ? [this.note] : [] }
  async listDocuments() { return this.note ? [this.note] : [] }
  async find() { return this.note }
  async findByPath(path: string) { return this.note?.path === path ? this.note : null }
  async create(record: NewNoteRecord) { return this.note = { ...record, etag: 'v1' } }
  async update(record: NewNoteRecord) { return this.conflict ? null : (this.note = { ...record, etag: 'v2' }) }
  async delete() { return 'deleted' as const }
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
})
