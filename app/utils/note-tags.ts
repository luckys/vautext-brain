import type { NoteSummary } from '#shared/contracts/notes'

export interface NoteTagGroup {
  key: string
  label: string
  notes: NoteSummary[]
}

export function buildNoteTagIndex(notes: readonly NoteSummary[]): NoteTagGroup[] {
  const groups = new Map<string, { labels: Map<string, number>, notes: Map<string, NoteSummary> }>()

  for (const note of notes) {
    for (const rawTag of note.tags) {
      const label = rawTag.trim().replace(/^#+/, '')
      if (!label) continue

      const key = label.toLocaleLowerCase()
      const group = groups.get(key) ?? { labels: new Map(), notes: new Map() }
      group.labels.set(label, (group.labels.get(label) ?? 0) + 1)
      group.notes.set(note.id, note)
      groups.set(key, group)
    }
  }

  return [...groups.entries()].map(([key, group]) => ({
    key,
    label: [...group.labels.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]![0],
    notes: [...group.notes.values()].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.title.localeCompare(right.title))
  })).sort((left, right) => left.label.localeCompare(right.label))
}
