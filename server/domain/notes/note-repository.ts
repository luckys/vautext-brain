import type { Note, NoteSummary, SearchDocument } from '../../../shared/contracts/notes'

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

export interface NoteRepository {
  list(): Promise<NoteSummary[]>
  listDocuments(): Promise<SearchDocument[]>
  find(id: string): Promise<Note | null>
  findByPath(path: string): Promise<NoteSummary | null>
  create(note: NewNoteRecord): Promise<Note>
  update(note: NewNoteRecord, expectedEtag: string): Promise<Note | null>
  delete(id: string, expectedEtag: string): Promise<'deleted' | 'not-found' | 'conflict'>
}
