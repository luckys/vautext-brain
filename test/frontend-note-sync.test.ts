import type { NoteSummary } from '../shared/contracts/notes'
import { describe, expect, it } from 'vitest'
import { deduplicateNotes } from '../app/composables/useNotes'

function note(id: string, path: string): NoteSummary {
  return {
    id,
    path,
    title: path,
    tags: [],
    links: [],
    createdAt: '2026-07-20T00:00:00.000Z',
    updatedAt: '2026-07-20T00:00:00.000Z',
    etag: id
  }
}

describe('note synchronization', () => {
  it('keeps one note for duplicate IDs and paths', () => {
    const original = note('1', 'inbox/idea.md')
    const duplicateId = note('1', 'inbox/copy.md')
    const duplicatePath = note('2', 'inbox/idea.md')
    const distinct = note('3', 'inbox/other.md')

    expect(deduplicateNotes([original, duplicateId, duplicatePath, distinct])).toEqual([original, distinct])
  })
})
