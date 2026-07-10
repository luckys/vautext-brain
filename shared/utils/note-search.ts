import type { NoteSearchResult, SearchDocument } from '../contracts/notes'

function compact(value: string) {
  return value.replace(/\s+/g, ' ').trim()
}

function makeSnippet(document: SearchDocument, terms: string[]) {
  const content = compact(document.content)
  if (!content) return document.path
  const lower = content.toLocaleLowerCase()
  const positions = terms.map((term) => {
    const match = lower.indexOf(term)
    return match < 0 ? Number.POSITIVE_INFINITY : match
  })
  const nearest = Math.min(...positions)
  const start = Number.isFinite(nearest) ? Math.max(0, nearest - 45) : 0
  const snippet = content.slice(start, start + 150)
  return `${start > 0 ? '…' : ''}${snippet}${start + 150 < content.length ? '…' : ''}`
}

export function searchDocuments(documents: readonly SearchDocument[], query: string, limit = 50): NoteSearchResult[] {
  const terms = compact(query).toLocaleLowerCase().split(' ').filter(Boolean)
  if (!terms.length) return []

  return documents.flatMap((document) => {
    const title = document.title.toLocaleLowerCase()
    const path = document.path.toLocaleLowerCase()
    const tags = document.tags.join(' ').toLocaleLowerCase()
    const content = document.content.toLocaleLowerCase()
    const haystack = `${title}\n${path}\n${tags}\n${content}`
    if (!terms.every(term => haystack.includes(term))) return []
    const score = terms.reduce((total, term) => total
      + (title.includes(term) ? 8 : 0)
      + (path.includes(term) ? 4 : 0)
      + (tags.includes(term) ? 3 : 0)
      + (content.includes(term) ? 1 : 0), 0)
    return [{ id: document.id, title: document.title, path: document.path, tags: document.tags, snippet: makeSnippet(document, terms), score }]
  }).sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
    .slice(0, limit)
    .map(({ score: _score, ...result }) => result)
}
