import type { NoteSearchResult } from '#shared/contracts/notes'

export function useVaultSearch() {
  const query = shallowRef('')
  const results = shallowRef<NoteSearchResult[]>([])
  const loading = shallowRef(false)
  const error = shallowRef<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined

  async function search(value = query.value) {
    const normalized = value.trim()
    controller?.abort()
    if (normalized.length < 2) {
      results.value = []
      loading.value = false
      error.value = undefined
      return
    }
    const activeController = new AbortController()
    controller = activeController
    loading.value = true
    error.value = undefined
    try {
      results.value = await $fetch<NoteSearchResult[]>('/api/search', {
        query: { q: normalized },
        signal: activeController.signal
      })
    } catch (cause) {
      if (activeController.signal.aborted) return
      const candidate = cause as { data?: { message?: string }, message?: string }
      error.value = candidate.data?.message || candidate.message || 'Search is unavailable.'
    } finally {
      if (controller === activeController) loading.value = false
    }
  }

  watch(query, (value) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      void search(value)
    }, 250)
  })

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
    controller?.abort()
  })

  return { query, results: readonly(results), loading: readonly(loading), error: readonly(error), search }
}
