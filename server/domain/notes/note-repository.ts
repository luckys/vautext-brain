import type { Note, NoteSummary, SearchDocument, TrashedNote, TrashedNoteSummary } from '../../../shared/contracts/notes'

export interface NewNoteRecord {
  id: string
  title: string
  path: string
  tags: string[]
  content: string
  createdAt: string
  updatedAt: string
  links: string[]
}

export type NoteMutationResult<T>
  = | { status: 'ok', value: T }
    | { status: 'not-found' }
    | { status: 'conflict' }

export interface NoteRepository {
  list(): Promise<NoteSummary[]>
  listDocuments(): Promise<SearchDocument[]>
  listTrash(): Promise<TrashedNoteSummary[]>
  find(id: string): Promise<Note | null>
  findTrash(trashId: string): Promise<TrashedNote | null>
  findByPath(path: string): Promise<NoteSummary | null>
  create(note: NewNoteRecord): Promise<Note>
  update(note: NewNoteRecord, expectedEtag: string): Promise<Note | null>
  trash(id: string, expectedEtag: string, trashId: string, deletedAt: string): Promise<NoteMutationResult<TrashedNoteSummary>>
  restore(trashId: string, expectedEtag: string, operationId: string): Promise<NoteMutationResult<Note>>
  purge(trashId: string, expectedEtag: string, operationId: string): Promise<NoteMutationResult<void>>
}
