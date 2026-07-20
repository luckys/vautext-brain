import type { Note, TrashedNoteSummary } from '#shared/contracts/notes'
import type { NotesError } from './useNotes'

export interface PurgeTrashResult {
  purged: TrashedNoteSummary[]
  failed: Array<{ item: TrashedNoteSummary, error: NotesError }>
}

function normalizeTrashError(error: unknown): NotesError {
  const candidate = error as { statusCode?: number, status?: number, data?: { message?: string }, message?: string }
  const statusCode = candidate?.statusCode ?? candidate?.status
  return {
    statusCode,
    conflict: statusCode === 409 || statusCode === 412,
    message: candidate?.data?.message || candidate?.message || 'Something went wrong. Please try again.'
  }
}

export function useTrash() {
  const items = useState<TrashedNoteSummary[]>('vault-trash', () => [])
  const loading = useState('vault-trash-loading', () => false)
  const error = useState<NotesError | null>('vault-trash-error', () => null)

  function clearError() {
    error.value = null
  }

  async function fetchTrash() {
    loading.value = true
    clearError()
    try {
      items.value = await $fetch<TrashedNoteSummary[]>('/api/trash')
    } catch (cause) {
      error.value = normalizeTrashError(cause)
    } finally {
      loading.value = false
    }
  }

  async function restoreNote(item: TrashedNoteSummary) {
    clearError()
    try {
      const note = await $fetch<Note>(`/api/trash/${encodeURIComponent(item.trashId)}/restore`, {
        method: 'POST',
        headers: { 'If-Match': `"${item.etag}"` }
      })
      items.value = items.value.filter(candidate => candidate.trashId !== item.trashId)
      return note
    } catch (cause) {
      error.value = normalizeTrashError(cause)
      throw error.value
    }
  }

  async function purgeNote(item: TrashedNoteSummary) {
    clearError()
    try {
      await $fetch(`/api/trash/${encodeURIComponent(item.trashId)}`, {
        method: 'DELETE',
        headers: { 'If-Match': `"${item.etag}"` }
      })
      items.value = items.value.filter(candidate => candidate.trashId !== item.trashId)
    } catch (cause) {
      error.value = normalizeTrashError(cause)
      throw error.value
    }
  }

  async function purgeAll(candidates: readonly TrashedNoteSummary[]): Promise<PurgeTrashResult> {
    clearError()
    const result: PurgeTrashResult = { purged: [], failed: [] }
    for (const item of candidates) {
      try {
        await $fetch(`/api/trash/${encodeURIComponent(item.trashId)}`, {
          method: 'DELETE',
          headers: { 'If-Match': `"${item.etag}"` }
        })
        items.value = items.value.filter(candidate => candidate.trashId !== item.trashId)
        result.purged.push(item)
      } catch (cause) {
        result.failed.push({ item, error: normalizeTrashError(cause) })
      }
    }
    error.value = result.failed[0]?.error ?? null
    return result
  }

  return { items: shallowReadonly(items), loading: readonly(loading), error: readonly(error), clearError, fetchTrash, restoreNote, purgeNote, purgeAll }
}
