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
      links: [],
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
      links: [],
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

  it('copies the exact Markdown to a unique trash object before deleting the active key', async () => {
    const deleted: string[] = []
    const puts: Array<{ key: string, body: string, options: R2PutOptions }> = []
    const source = {
      key: 'notes/01980000-0000-7000-8000-000000000000.md',
      etag: 'active-etag',
      customMetadata: {
        schemaVersion: '1', id: '01980000-0000-7000-8000-000000000000', title: 'Plan', path: 'plan.md',
        tags: '[]', links: '[]', createdAt: '2026-07-10T12:00:00.000Z', updatedAt: '2026-07-10T12:00:00.000Z'
      },
      text: async () => '# Exact plan\n'
    }
    const bucket = {
      get: async () => source,
      put: async (key: string, body: string, options: R2PutOptions) => {
        puts.push({ key, body, options })
        return { etag: key.startsWith('trash/') ? 'trash-etag' : 'tombstone-etag' } as R2Object
      },
      delete: async (key: string) => deleted.push(key)
    } as unknown as R2Bucket

    const result = await new R2NoteRepository(bucket).trash(
      '01980000-0000-7000-8000-000000000000',
      'active-etag',
      '01980000-0000-7000-8000-000000000001',
      '2026-07-10T13:00:00.000Z'
    )

    expect(result).toMatchObject({ status: 'ok', value: { trashId: '01980000-0000-7000-8000-000000000001', etag: 'trash-etag' } })
    expect(puts[0]).toMatchObject({ key: 'trash/01980000-0000-7000-8000-000000000001.md', body: '# Exact plan\n' })
    expect(puts[0]?.options.onlyIf).toEqual({ etagDoesNotMatch: '*' })
    expect(puts[0]?.options.customMetadata?.trashState).toBe('pending')
    expect(puts[1]?.options.onlyIf).toEqual({ etagMatches: 'active-etag' })
    expect(puts[2]?.options.customMetadata?.trashState).toBe('committed')
    expect(deleted).toEqual(['notes/01980000-0000-7000-8000-000000000000.md'])
  })

  it('restores the active copy before consuming trash and preserves truncated-link metadata', async () => {
    const puts: Array<{ key: string, body: string, options: R2PutOptions }> = []
    const source = {
      key: 'trash/01980000-0000-7000-8000-000000000001.md',
      etag: 'trash-etag',
      customMetadata: {
        schemaVersion: '1', id: '01980000-0000-7000-8000-000000000000', title: 'Plan', path: 'plan.md',
        tags: '[]', linksTruncated: 'true', createdAt: '2026-07-10T12:00:00.000Z', updatedAt: '2026-07-10T12:00:00.000Z',
        trashId: '01980000-0000-7000-8000-000000000001', deletedAt: '2026-07-10T13:00:00.000Z', trashState: 'committed'
      },
      text: async () => '# Exact plan\n'
    }
    const bucket = {
      get: async () => source,
      put: async (key: string, body: string, options: R2PutOptions) => {
        puts.push({ key, body, options })
        return { etag: key.startsWith('notes/') ? 'restored-etag' : 'consumed-etag' } as R2Object
      },
      delete: async () => undefined
    } as unknown as R2Bucket

    const result = await new R2NoteRepository(bucket).restore(
      '01980000-0000-7000-8000-000000000001',
      'trash-etag',
      '01980000-0000-7000-8000-000000000002'
    )

    expect(result).toMatchObject({ status: 'ok', value: { id: '01980000-0000-7000-8000-000000000000', content: '# Exact plan\n', linksTruncated: true } })
    expect(puts[0]).toMatchObject({ key: 'notes/01980000-0000-7000-8000-000000000000.md', body: '# Exact plan\n' })
    expect(puts[0]?.options.customMetadata).toMatchObject({ linksTruncated: 'true' })
    expect(puts[0]?.options.customMetadata).not.toHaveProperty('trashId')
    expect(puts[1]).toMatchObject({ key: 'trash/01980000-0000-7000-8000-000000000001.md', body: '' })
  })
})
