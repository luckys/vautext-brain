export interface NoteSummary {
  id: string
  title: string
  path: string
  tags: string[]
  links: string[]
  linksTruncated?: boolean
  createdAt: string
  updatedAt: string
  etag: string
}

export interface Note extends NoteSummary {
  content: string
}

export interface TrashedNoteSummary extends NoteSummary {
  trashId: string
  deletedAt: string
}

export interface TrashedNote extends TrashedNoteSummary {
  content: string
}

export interface CreateNoteRequest {
  title: string
  path: string
  tags: string[]
  content: string
}

export type UpdateNoteRequest = CreateNoteRequest

export interface SearchDocument {
  id: string
  title: string
  path: string
  tags: string[]
  content: string
}

export interface NoteSearchResult {
  id: string
  title: string
  path: string
  tags: string[]
  snippet: string
}

export interface ApiErrorResponse {
  statusCode: number
  message: string
}
