import type { CreateNoteRequest as NoteInput, Note, NoteSummary, TrashedNoteSummary } from '#shared/contracts/notes'

export type { Note, NoteInput, NoteSummary }

export interface NoteUpdate extends NoteInput {
  etag: string
}

export interface NotesError {
  message: string
  statusCode?: number
  conflict: boolean
}

function normalizeError(error: unknown): NotesError {
  const candidate = error as { statusCode?: number, status?: number, data?: { message?: string }, message?: string }
  const statusCode = candidate?.statusCode ?? candidate?.status
  return {
    statusCode,
    conflict: statusCode === 409 || statusCode === 412,
    message: candidate?.data?.message || candidate?.message || 'Something went wrong. Please try again.'
  }
}

export function useNotes() {
  const notes = useState<NoteSummary[]>('vault-notes', () => [])
  const isLoading = useState('vault-notes-loading', () => false)
  const listError = useState<NotesError | null>('vault-notes-list-error', () => null)
  const error = useState<NotesError | null>('vault-notes-error', () => null)

  function sortNotes(items: NoteSummary[]) {
    return items.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.title.localeCompare(right.title))
  }

  function clearError() {
    error.value = null
  }

  function upsertNote(note: NoteSummary) {
    notes.value = sortNotes([note, ...notes.value.filter(item => item.id !== note.id)])
  }

  async function fetchNotes() {
    isLoading.value = true
    listError.value = null
    try {
      notes.value = sortNotes(await $fetch<NoteSummary[]>('/api/notes'))
      return true
    } catch (cause) {
      listError.value = normalizeError(cause)
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function getNote(noteId: string) {
    error.value = null
    try {
      return await $fetch<Note>(`/api/notes/${encodeURIComponent(noteId)}`)
    } catch (cause) {
      error.value = normalizeError(cause)
      throw error.value
    }
  }

  async function createNote(input: NoteInput) {
    error.value = null
    try {
      const note = await $fetch<Note>('/api/notes', { method: 'POST', body: input })
      upsertNote(note)
      await fetchNotes()
      return note
    } catch (cause) {
      error.value = normalizeError(cause)
      throw error.value
    }
  }

  async function updateNote(noteId: string, input: NoteUpdate) {
    error.value = null
    try {
      const { etag, ...body } = input
      const note = await $fetch<Note>(`/api/notes/${encodeURIComponent(noteId)}`, {
        method: 'PUT',
        body,
        headers: { 'If-Match': `"${etag}"` }
      })
      upsertNote(note)
      await fetchNotes()
      return note
    } catch (cause) {
      error.value = normalizeError(cause)
      throw error.value
    }
  }

  async function deleteNote(noteId: string, etag: string) {
    error.value = null
    try {
      const trashed = await $fetch<TrashedNoteSummary>(`/api/notes/${encodeURIComponent(noteId)}`, {
        method: 'DELETE',
        headers: { 'If-Match': `"${etag}"` }
      })
      notes.value = notes.value.filter(item => item.id !== noteId)
      return trashed
    } catch (cause) {
      error.value = normalizeError(cause)
      throw error.value
    }
  }

  return { notes: shallowReadonly(notes), isLoading: readonly(isLoading), listError: readonly(listError), error: readonly(error), clearError, fetchNotes, getNote, createNote, updateNote, deleteNote, upsertNote }
}
