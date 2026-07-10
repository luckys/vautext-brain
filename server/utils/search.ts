import type { H3Event } from 'h3'
import type { SearchDocument } from '../../shared/contracts/notes'
import { searchDocuments } from '../../shared/utils/note-search'
import { noteService } from './notes'

const CACHE_TTL_MS = 30_000
let cache: { expiresAt: number, documents: Promise<SearchDocument[]> } | undefined

export function invalidateSearchDocuments() {
  cache = undefined
}

export async function searchNotes(event: H3Event, query: string) {
  if (!cache || cache.expiresAt <= Date.now()) {
    cache = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      documents: noteService(event).listDocuments()
    }
  }
  return searchDocuments(await cache.documents, query)
}
