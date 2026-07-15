import type { AuthConfigResponse, AuthSessionResponse, LoginRequest, RegisterRequest } from '#shared/contracts/auth'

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

  async function login(input: LoginRequest) {
    return submit('/api/auth/login', input)
  }

  async function register(input: RegisterRequest) {
    return submit('/api/auth/register', input)
  }

  async function submit(url: '/api/auth/login' | '/api/auth/register', body: LoginRequest | RegisterRequest) {
    loading.value = true
    error.value = null
    try {
      session.value = await $fetch<AuthSessionResponse>(url, { method: 'POST', body })
      await fetchConfig(true)
      return session.value
    } catch (cause) {
      const requestError = normalizeAuthError(cause)
      if (url === '/api/auth/register' && requestError.statusCode === 409) {
        try {
          await fetchConfig(true)
        } catch {
          // Preserve the registration conflict as the actionable form error.
        }
      }
      error.value = requestError
      throw error.value
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    loading.value = true
    error.value = null
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
      session.value = null
      await navigateTo('/login')
    } catch (cause) {
      error.value = normalizeAuthError(cause)
      throw error.value
    } finally {
      loading.value = false
    }
  }

  function clearError() {
    error.value = null
  }

  return {
    config: readonly(config),
    session: readonly(session),
    error: readonly(error),
    loading: readonly(loading),
    fetchConfig,
    fetchSession,
    login,
    register,
    logout,
    clearError
  }
}
