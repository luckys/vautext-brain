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

export interface DeleteNotesResult {
  deleted: NoteSummary[]
  failed: Array<{ note: NoteSummary, error: NotesError }>
}

export function deduplicateNotes(items: readonly NoteSummary[]) {
  const ids = new Set<string>()
  const paths = new Set<string>()
  return items.filter((note) => {
    if (ids.has(note.id) || paths.has(note.path)) return false
    ids.add(note.id)
    paths.add(note.path)
    return true
  })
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
  const latestListRequest = useState('vault-notes-list-request', () => 0)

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
    const requestId = latestListRequest.value + 1
    latestListRequest.value = requestId
    isLoading.value = true
    listError.value = null
    try {
      const fetched = await $fetch<NoteSummary[]>('/api/notes')
      if (requestId === latestListRequest.value) notes.value = sortNotes(deduplicateNotes(fetched))
      return true
    } catch (cause) {
      if (requestId === latestListRequest.value) listError.value = normalizeError(cause)
      return false
    } finally {
      if (requestId === latestListRequest.value) isLoading.value = false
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

  async function createNote(input: NoteInput, refresh = true) {
    error.value = null
    try {
      const note = await $fetch<Note>('/api/notes', { method: 'POST', body: input })
      upsertNote(note)
      if (refresh) await fetchNotes()
      return note
    } catch (cause) {
      error.value = normalizeError(cause)
      throw error.value
    }
  }

  async function updateNote(noteId: string, input: NoteUpdate, refresh = true) {
    error.value = null
    try {
      const { etag, ...body } = input
      const note = await $fetch<Note>(`/api/notes/${encodeURIComponent(noteId)}`, {
        method: 'PUT',
        body,
        headers: { 'If-Match': `"${etag}"` }
      })
      upsertNote(note)
      if (refresh) await fetchNotes()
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

  async function deleteNotes(candidates: readonly NoteSummary[]): Promise<DeleteNotesResult> {
    error.value = null
    const result: DeleteNotesResult = { deleted: [], failed: [] }
    for (const note of candidates) {
      try {
        await $fetch<TrashedNoteSummary>(`/api/notes/${encodeURIComponent(note.id)}`, {
          method: 'DELETE',
          headers: { 'If-Match': `"${note.etag}"` }
        })
        notes.value = notes.value.filter(item => item.id !== note.id)
        result.deleted.push(note)
      } catch (cause) {
        result.failed.push({ note, error: normalizeError(cause) })
      }
    }
    error.value = result.failed[0]?.error ?? null
    return result
  }

  return { notes: shallowReadonly(notes), isLoading: readonly(isLoading), listError: readonly(listError), error: readonly(error), clearError, fetchNotes, getNote, createNote, updateNote, deleteNote, deleteNotes, upsertNote }
}
