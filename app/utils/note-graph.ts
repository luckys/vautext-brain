import type { NoteSummary } from '#shared/contracts/notes'
import { resolveWikilink } from '#shared/utils/wikilinks'

export interface NoteGraphNode {
  id: string
  title: string
  path: string
  tags: string[]
  incoming: number
  outgoing: number
  degree: number
  x: number
  y: number
}

export interface NoteGraphEdge {
  id: string
  sourceId: string
  targetId: string
}

export interface NoteGraphIssue {
  sourceId: string
  target: string
  status: 'ambiguous' | 'unresolved'
}

export interface NoteGraph {
  nodes: NoteGraphNode[]
  edges: NoteGraphEdge[]
  issues: NoteGraphIssue[]
  partial: boolean
}

const WIDTH = 1200
const HEIGHT = 760
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

export function buildNoteGraph(notes: readonly NoteSummary[]): NoteGraph {
  const counts = new Map(notes.map(note => [note.id, { incoming: 0, outgoing: 0 }]))
  const edgeKeys = new Set<string>()
  const edges: NoteGraphEdge[] = []
  const issues: NoteGraphIssue[] = []

  for (const source of notes) {
    for (const target of source.links) {
      const resolution = resolveWikilink(target, [...notes], source.path)
      if (resolution.status !== 'resolved') {
        issues.push({ sourceId: source.id, target, status: resolution.status })
        continue
      }

      const key = `${source.id}:${resolution.note.id}`
      if (edgeKeys.has(key)) continue
      edgeKeys.add(key)
      edges.push({ id: key, sourceId: source.id, targetId: resolution.note.id })
      counts.get(source.id)!.outgoing++
      counts.get(resolution.note.id)!.incoming++
    }
  }

  const ranked = [...notes].sort((left, right) => {
    const leftDegree = counts.get(left.id)!.incoming + counts.get(left.id)!.outgoing
    const rightDegree = counts.get(right.id)!.incoming + counts.get(right.id)!.outgoing
    return rightDegree - leftDegree || left.title.localeCompare(right.title) || left.path.localeCompare(right.path)
  })
  const nodes = ranked.map((note, index) => {
    const count = counts.get(note.id)!
    const radius = index === 0 ? 0 : Math.min(315, 58 + Math.sqrt(index) * 55)
    const angle = index * GOLDEN_ANGLE - Math.PI / 2
    return {
      id: note.id,
      title: note.title,
      path: note.path,
      tags: note.tags,
      incoming: count.incoming,
      outgoing: count.outgoing,
      degree: count.incoming + count.outgoing,
      x: WIDTH / 2 + Math.cos(angle) * radius * 1.45,
      y: HEIGHT / 2 + Math.sin(angle) * radius
    }
  })

  return {
    nodes,
    edges: edges.sort((left, right) => left.id.localeCompare(right.id)),
    issues,
    partial: notes.some(note => note.linksTruncated)
  }
}
