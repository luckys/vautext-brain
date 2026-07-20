import { describe, expect, it } from 'vitest'
import { buildNoteTree, notesInFolder } from '../app/utils/note-tree'

const note = (id: string, path: string, title = id) => ({
  id,
  title,
  path,
  tags: [],
  links: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  etag: id
})

describe('buildNoteTree', () => {
  it('builds sorted recursive folders and keeps root notes', () => {
    const tree = buildNoteTree([
      note('z', 'Projects/Beta.md', 'Beta'),
      note('root', 'Inbox.md', 'Inbox'),
      note('a', 'Projects/Alpha/Start.md', 'Start')
    ])

    expect(tree.map(node => [node.type, node.name])).toEqual([
      ['folder', 'Projects'],
      ['note', 'Inbox']
    ])
    expect(tree[0]).toMatchObject({
      type: 'folder',
      path: 'Projects',
      children: [
        { type: 'folder', name: 'Alpha', path: 'Projects/Alpha' },
        { type: 'note', name: 'Beta', note: { id: 'z' } }
      ]
    })
  })

  it('selects exact folder descendants without matching sibling prefixes', () => {
    const notes = [
      note('work', 'Work/Plan.md'),
      note('nested', 'Work/Ideas/New.md'),
      note('workshop', 'Workshop/Agenda.md'),
      note('root', 'Work.md')
    ]

    expect(notesInFolder(notes, 'Work').map(item => item.id)).toEqual(['work', 'nested'])
  })
})
