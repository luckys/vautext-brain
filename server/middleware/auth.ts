import { createRemoteJWKSet, jwtVerify } from 'jose'
import { createError, defineEventHandler, getRequestHeader, setResponseHeader, type H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { contentLengthStatus, resolveAccessIdentity } from '../../shared/utils/auth-security'
import { requireAuthMode, requireSameOrigin, requireSecureAuthTransport, tursoAuth } from '../utils/auth'
import { readOwnerSession } from '../utils/auth-session'

const PUBLIC_AUTH_PATHS = new Set(['/api/auth/config', '/api/auth/login', '/api/auth/register', '/api/auth/logout'])
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export default defineEventHandler(async (event) => {
  const path = event.path.split('?', 1)[0]!
  if (!path.startsWith('/api/')) return

  setResponseHeader(event, 'cache-control', 'private, no-store')
  enforceRequestShape(event, path)
  if (PUBLIC_AUTH_PATHS.has(path)) return

  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.localAuthBypass === true) {
    event.context.vaultPrincipal = 'owner'
    event.context.vaultEmail = 'owner@localhost'
    return
  }

  const mode = requireAuthMode(event)
  if (mode === 'turso') {
    requireSecureAuthTransport(event)
    const auth = tursoAuth(event)
    let session
    try {
      session = await readOwnerSession(event, auth.sessionSecret)
    } catch {
      throw createError({ statusCode: 401, message: 'Invalid or expired session' })
    }
    if (!session) throw createError({ statusCode: 401, message: 'Authentication required' })
    if (UNSAFE_METHODS.has(event.method)) requireSameOrigin(event)
    event.context.vaultPrincipal = 'owner'
    event.context.vaultEmail = session.email
    return
  }

  await authenticateAccess(event)
})

export function enforceRequestShape(event: H3Event, path: string) {
  const isNotesApi = path === '/api/notes' || path.startsWith('/api/notes/')
  const isAssetsApi = path === '/api/assets' || path.startsWith('/api/assets/')
  const isAuthWrite = ['/api/auth/login', '/api/auth/register'].includes(path)
  if ((isNotesApi && ['POST', 'PUT'].includes(event.method)) || isAuthWrite) {
    const contentType = getRequestHeader(event, 'content-type')?.split(';', 1)[0]
    if (contentType !== 'application/json') throw createError({ statusCode: 415, message: 'Content-Type must be application/json' })
    requireContentLength(event, isAuthWrite ? 4_096 : 1_100_000)
  }
  if (isAssetsApi && event.method === 'PUT') requireContentLength(event, 25_000_000)
}

export function requireContentLength(event: H3Event, maximum: number) {
  const header = getRequestHeader(event, 'content-length')
  validateContentLength(header, maximum)
}

export function validateContentLength(header: string | undefined, maximum: number) {
  const status = contentLengthStatus(header, maximum)
  if (status === 'invalid') throw createError({ statusCode: 411, message: 'A valid Content-Length header is required' })
  if (status === 'too-large') throw createError({ statusCode: 413, message: 'Request body is too large' })
}

async function authenticateAccess(event: H3Event) {
  const config = useRuntimeConfig(event)
  const teamDomain = String(config.accessTeamDomain || '')
  const audience = String(config.accessAudience || '')
  if (!teamDomain || !audience || (!config.allowedEmail && !config.allowedServicePrincipal)) {
    throw createError({ statusCode: 503, message: 'Access authentication is not configured' })
  }

  const assertion = getRequestHeader(event, 'cf-access-jwt-assertion')
  if (!assertion) throw createError({ statusCode: 401, message: 'Cloudflare Access authentication required' })
  let payload
  try {
    const issuer = `https://${teamDomain}`
    const verified = await jwtVerify(assertion, createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)), { issuer, audience })
    payload = verified.payload
  } catch {
    throw createError({ statusCode: 401, message: 'Invalid Cloudflare Access identity' })
  }

  const identity = resolveAccessIdentity(payload, String(config.allowedEmail || ''), String(config.allowedServicePrincipal || ''))
  if (!identity) throw createError({ statusCode: 403, message: 'Access denied' })
  event.context.vaultPrincipal = identity.principal
  event.context.vaultEmail = identity.email
}
