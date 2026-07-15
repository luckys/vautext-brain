import type { AuthMode } from '../contracts/auth'

export function parseAuthMode(value: unknown): AuthMode {
  const mode = String(value || 'access')
  if (mode !== 'access' && mode !== 'turso') throw new Error('Authentication mode is invalid')
  return mode
}

export function isSameOrigin(origin: string, requestUrl: URL) {
  try {
    return new URL(origin).origin === requestUrl.origin
  } catch {
    return false
  }
}

export function loginThrottleIdentities(email: string) {
  return ['login', `login:${email}`]
}

export function registrationThrottleIdentities() {
  return ['register']
}

export function contentLengthStatus(header: string | undefined, maximum: number): 'valid' | 'invalid' | 'too-large' {
  const length = Number(header)
  if (!header || !Number.isSafeInteger(length) || length < 0) return 'invalid'
  return length > maximum ? 'too-large' : 'valid'
}

export function resolveAccessIdentity(payload: Record<string, unknown>, allowedEmail: string, allowedServicePrincipal: string) {
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : ''
  const servicePrincipal = typeof payload.common_name === 'string' ? payload.common_name : ''
  if (allowedEmail && email === allowedEmail.toLowerCase()) return { principal: 'owner' as const, email }
  if (allowedServicePrincipal && servicePrincipal === allowedServicePrincipal) return { principal: 'agent' as const, email: undefined }
  return null
}
