import type { AuthConfigResponse, AuthSessionResponse } from '#shared/contracts/auth'
import { githubAuthorizeUrl } from '~/utils/auth-redirect'

interface AuthRequestError {
  message: string
  statusCode?: number
}

function normalizeAuthError(error: unknown): AuthRequestError {
  const candidate = error as { statusCode?: number, status?: number, data?: { message?: string }, message?: string }
  return {
    statusCode: candidate.statusCode ?? candidate.status,
    message: candidate.data?.message || candidate.message || 'Authentication could not be completed.'
  }
}

export function useAuth() {
  const config = useState<AuthConfigResponse | null>('auth-config', () => null)
  const session = useState<AuthSessionResponse | null>('auth-session', () => null)
  const error = useState<AuthRequestError | null>('auth-error', () => null)
  const loading = useState('auth-loading', () => false)

  async function fetchConfig(force = false) {
    if (config.value && !force) return config.value
    const requestFetch = useRequestFetch()
    config.value = await requestFetch<AuthConfigResponse>('/api/auth/config')
    return config.value
  }

  async function fetchSession(force = false) {
    if (session.value && !force) return session.value
    const requestFetch = useRequestFetch()
    try {
      session.value = await requestFetch<AuthSessionResponse>('/api/auth/session')
      return session.value
    } catch (cause) {
      if (normalizeAuthError(cause).statusCode === 401) {
        session.value = null
        return null
      }
      throw cause
    }
  }

  function authorizeWithGitHub(returnTo: unknown) {
    if (!import.meta.client || loading.value) return
    loading.value = true
    error.value = null
    window.location.assign(githubAuthorizeUrl(config.value?.authorizeUrl, returnTo))
  }

  async function logout() {
    loading.value = true
    error.value = null
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
      session.value = null
      await navigateTo('/login', { replace: true })
    } catch (cause) {
      error.value = normalizeAuthError(cause)
      throw error.value
    } finally {
      loading.value = false
    }
  }

  return {
    config: readonly(config),
    session: readonly(session),
    error: readonly(error),
    loading: readonly(loading),
    fetchConfig,
    fetchSession,
    authorizeWithGitHub,
    logout
  }
}
