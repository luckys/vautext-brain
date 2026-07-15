import { describe, expect, it } from 'vitest'
import type { NoteSummary } from '../shared/contracts/notes'
import { buildNoteTagIndex } from '../app/utils/note-tags'

function note(id: string, title: string, tags: string[], updatedAt = '2026-01-01T00:00:00.000Z'): NoteSummary {
  return {
    id,
    title,
    path: `${id}.md`,
    tags,
    links: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt,
    etag: id
  }
}

describe('buildNoteTagIndex', () => {
  it('groups tags case-insensitively and removes duplicate note membership', () => {
    const index = buildNoteTagIndex([
      note('one', 'One', ['Project', 'project', '#writing']),
      note('two', 'Two', ['project'])
    ])

    expect(index.map(group => ({ key: group.key, label: group.label, notes: group.notes.map(item => item.id) }))).toEqual([
      { key: 'project', label: 'project', notes: ['one', 'two'] },
      { key: 'writing', label: 'writing', notes: ['one'] }
    ])
  })

  it('ignores empty tags and orders notes by recent activity', () => {
    const index = buildNoteTagIndex([
      note('older', 'Older', ['idea'], '2026-01-01T00:00:00.000Z'),
      note('newer', 'Newer', ['idea'], '2026-02-01T00:00:00.000Z'),
      note('empty', 'Empty', [' ', '###'])
    ])

    expect(index).toHaveLength(1)
    expect(index[0]?.notes.map(item => item.id)).toEqual(['newer', 'older'])
  })
})
