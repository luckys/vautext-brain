import { connect } from '@tursodatabase/serverless'
import { createError, getRequestHeader, getRequestURL, setResponseHeader, type H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { isSameOrigin, parseAuthMode } from '../../shared/utils/auth-security'
import { OwnerAuthService } from '../domain/auth/owner-auth-service'
import { createPasswordHasher } from '../domain/auth/password'
import { TursoAuthThrottle } from '../infrastructure/turso-auth-throttle'
import { TursoOwnerRepository } from '../infrastructure/turso-owner-repository'
import { decodeAuthSecret } from './auth-session'

export function requireAuthMode(event: H3Event) {
  try {
    return parseAuthMode(useRuntimeConfig(event).authMode)
  } catch {
    throw createError({ statusCode: 503, message: 'Authentication mode is invalid' })
  }
}

export function tursoAuth(event: H3Event) {
  const config = useRuntimeConfig(event)
  const url = String(config.tursoDatabaseUrl || '')
  const authToken = String(config.tursoAuthToken || '')
  const sessionSecret = String(config.authSessionSecret || '')
  if (!url || !authToken || !sessionSecret) throw createError({ statusCode: 503, message: 'Turso authentication is not configured' })

  const connection = connect({ url, authToken })
  const owners = new TursoOwnerRepository(connection)
  return {
    owners,
    throttle: new TursoAuthThrottle(connection),
    service: new OwnerAuthService(owners, createPasswordHasher(), config.authBootstrapSecret ? String(config.authBootstrapSecret) : undefined),
    sessionSecret,
    bootstrapConfigured: Boolean(config.authBootstrapSecret)
  }
}

export function requireSameOrigin(event: H3Event) {
  const origin = getRequestHeader(event, 'origin')
  if (!origin) throw createError({ statusCode: 403, message: 'Request origin is required' })
  if (!isSameOrigin(origin, getRequestURL(event))) {
    throw createError({ statusCode: 403, message: 'Cross-origin request denied' })
  }
}

export function requireSecureAuthTransport(event: H3Event) {
  if (!import.meta.dev && getRequestURL(event).protocol !== 'https:') {
    throw createError({ statusCode: 400, message: 'Turso authentication requires HTTPS' })
  }
}

export function requireBootstrapSecret(value: unknown) {
  try {
    return decodeAuthSecret(String(value || ''))
  } catch {
    throw createError({ statusCode: 503, message: 'Registration bootstrap must be base64 for at least 32 random bytes' })
  }
}

export async function authFingerprint(event: H3Event, identity: string) {
  const address = getRequestHeader(event, 'cf-connecting-ip')
    || getRequestHeader(event, 'x-forwarded-for')?.split(',', 1)[0]?.trim()
    || 'unknown'
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${address}\n${identity.trim().toLowerCase()}`))
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function reserveAuthAttempts(event: H3Event, identities: readonly string[]) {
  const auth = tursoAuth(event)
  const fingerprints = await Promise.all(identities.map(identity => authFingerprint(event, identity)))
  const now = Math.floor(Date.now() / 1000)
  for (const fingerprint of fingerprints) {
    if (!await auth.throttle.reserve(fingerprint, now)) {
      setResponseHeader(event, 'retry-after', 900)
      throw createError({ statusCode: 429, message: 'Too many attempts. Try again later.' })
    }
  }
  return { ...auth, fingerprints, now }
}
