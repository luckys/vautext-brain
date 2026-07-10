import type { R2Bucket, R2Object, R2PutOptions } from '@cloudflare/workers-types'
import { describe, expect, it } from 'vitest'
import { R2NoteRepository } from '../server/infrastructure/r2-note-repository'

describe('R2NoteRepository', () => {
  it('stores Markdown at the canonical key with safe custom metadata', async () => {
    let storedKey = ''
    let storedMarkdown = ''
    let storedOptions: R2PutOptions | undefined
    const bucket = {
      async put(key: string, markdown: string, options: R2PutOptions) {
        storedKey = key
        storedMarkdown = markdown
        storedOptions = options
        return { etag: 'etag-1' } as R2Object
      }
    } as unknown as R2Bucket
    const repository = new R2NoteRepository(bucket)

    await repository.create({
      id: '01980000-0000-7000-8000-000000000000',
      title: 'A: title\nwithout frontmatter',
      path: 'architecture/note.md',
      tags: ['architecture'],
      content: '---\nuser source\n---',
      createdAt: '2026-07-10T12:00:00.000Z',
      updatedAt: '2026-07-10T12:00:00.000Z'
    })

    expect(storedKey).toBe('notes/01980000-0000-7000-8000-000000000000.md')
    expect(storedMarkdown).toBe('---\nuser source\n---')
    expect(storedOptions?.customMetadata?.title).toBe('A: title\nwithout frontmatter')
    expect(storedOptions?.customMetadata?.path).toBe('architecture/note.md')
    expect(storedOptions?.customMetadata?.tags).toBe('["architecture"]')
    expect(storedOptions?.onlyIf).toEqual({ etagDoesNotMatch: '*' })
  })

  it('maps a failed conditional write to a conflict result', async () => {
    const bucket = { put: async () => null } as unknown as R2Bucket
    const repository = new R2NoteRepository(bucket)

    const result = await repository.update({
      id: '01980000-0000-7000-8000-000000000000',
      title: 'Title',
      path: 'title.md',
      tags: [],
      content: 'source',
      createdAt: '2026-07-10T12:00:00.000Z',
      updatedAt: '2026-07-10T13:00:00.000Z'
    }, 'stale-etag')

    expect(result).toBeNull()
  })

  it('lists search documents with their original Markdown', async () => {
    const object = {
      key: 'notes/01980000-0000-7000-8000-000000000000.md',
      etag: 'etag-1',
      customMetadata: {
        schemaVersion: '1', id: '01980000-0000-7000-8000-000000000000', title: 'Plan', path: 'plan.md',
        tags: '["work"]', links: '["Roadmap"]', createdAt: '2026-07-10T12:00:00.000Z', updatedAt: '2026-07-10T12:00:00.000Z'
      }
    } as unknown as R2Object
    const bucket = {
      list: async () => ({ objects: [object], truncated: false }),
      get: async () => ({ ...object, text: async () => '<!-- open-vault:user-authored -->\n# Plan\n[[Roadmap]]' })
    } as unknown as R2Bucket

    await expect(new R2NoteRepository(bucket).listDocuments()).resolves.toEqual([{
      id: '01980000-0000-7000-8000-000000000000', title: 'Plan', path: 'plan.md', tags: ['work'], content: '<!-- open-vault:user-authored -->\n# Plan\n[[Roadmap]]'
    }])
  })
})
