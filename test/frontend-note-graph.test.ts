import { describe, expect, it } from 'vitest'
import type { NoteSummary } from '../shared/contracts/notes'
import { buildNoteGraph } from '../app/utils/note-graph'

function note(id: string, title: string, path: string, links: string[] = [], extra: Partial<NoteSummary> = {}): NoteSummary {
  return {
    id,
    title,
    path,
    links,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    etag: id,
    ...extra
  }
}

describe('buildNoteGraph', () => {
  it('builds resolved edges and preserves isolated notes', () => {
    const graph = buildNoteGraph([
      note('source', 'Source', 'folder/source.md', ['Target', 'Target']),
      note('target', 'Target', 'folder/Target.md'),
      note('isolated', 'Isolated', 'isolated.md')
    ])

    expect(graph.nodes).toHaveLength(3)
    expect(graph.edges).toEqual([{ id: 'source:target', sourceId: 'source', targetId: 'target' }])
    expect(graph.nodes.find(node => node.id === 'source')).toMatchObject({ outgoing: 1, incoming: 0, degree: 1 })
    expect(graph.nodes.find(node => node.id === 'target')).toMatchObject({ outgoing: 0, incoming: 1, degree: 1 })
    expect(graph.nodes.find(node => node.id === 'isolated')).toMatchObject({ degree: 0 })
  })

  it('reports ambiguous and unresolved targets without inventing edges', () => {
    const graph = buildNoteGraph([
      note('source', 'Source', 'source.md', ['Shared', 'Missing']),
      note('one', 'Shared', 'one/Shared.md'),
      note('two', 'Shared', 'two/Shared.md')
    ])

    expect(graph.edges).toEqual([])
    expect(graph.issues).toEqual([
      { sourceId: 'source', target: 'Shared', status: 'ambiguous' },
      { sourceId: 'source', target: 'Missing', status: 'unresolved' }
    ])
  })

  it('marks the graph partial and gives connected nodes stable central positions', () => {
    const graph = buildNoteGraph([
      note('hub', 'Hub', 'hub.md', ['Leaf'], { linksTruncated: true }),
      note('leaf', 'Leaf', 'Leaf.md'),
      note('other', 'Other', 'other.md')
    ])

    expect(graph.partial).toBe(true)
    expect(graph.nodes[0]).toMatchObject({ id: 'hub', x: 600, y: 380 })
    expect(graph.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y))).toBe(true)
  })
})
