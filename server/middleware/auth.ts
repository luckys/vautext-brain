import { createError, defineEventHandler, getRequestHeader, setResponseHeader, type H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { contentLengthStatus } from '../../shared/utils/auth-security'
import { githubAuth, requireSameOrigin } from '../utils/auth'
import { readOwnerSession } from '../utils/auth-session'

const PUBLIC = new Set(['/api/auth/config', '/api/auth/github/authorize', '/api/auth/github/callback'])
const REMOVED = new Set(['/api/auth/login', '/api/auth/register'])
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export default defineEventHandler(async (event) => {
  const path = event.path.split('?', 1)[0]!
  if (!path.startsWith('/api/')) return
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (REMOVED.has(path)) throw createError({ statusCode: 404, message: 'Not found' })
  enforceRequestShape(event, path)
  if (PUBLIC.has(path)) return
  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.unauthenticatedTestMode === true) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (import.meta.dev && config.localAuthBypass === true) {
    event.context.vaultPrincipal = 'owner'
    return
  }
  const auth = githubAuth(event)
  let session
  try {
    session = await readOwnerSession(event, auth.store, auth.ownerId, auth.appOrigin.startsWith('https:'))
  } catch {
    throw createError({ statusCode: 503, message: 'Authentication storage unavailable' })
  }
  requireValidSessionStatus(session ?? 'invalid')
  if (UNSAFE.has(event.method)) requireSameOrigin(event, auth.appOrigin)
  event.context.vaultPrincipal = 'owner'
  event.context.githubOwnerId = auth.ownerId
})

export function requireValidSessionStatus(status: 'valid' | 'invalid' | 'owner-unbound' | 'owner-mismatch') {
  if (status === 'owner-unbound' || status === 'owner-mismatch') throw createError({ statusCode: 503, message: 'Configured owner binding is unavailable' })
  if (status !== 'valid') throw createError({ statusCode: 401, message: 'Authentication required' })
}

export function enforceRequestShape(event: H3Event, path: string) {
  const isNotesApi = path === '/api/notes' || path.startsWith('/api/notes/')
  const isAssetsApi = path === '/api/assets' || path.startsWith('/api/assets/')
  if (isNotesApi && ['POST', 'PUT'].includes(event.method)) {
    const contentType = getRequestHeader(event, 'content-type')?.split(';', 1)[0]
    if (contentType !== 'application/json') throw createError({ statusCode: 415, message: 'Content-Type must be application/json' })
    requireContentLength(event, 1_100_000)
  }
  if (isAssetsApi && event.method === 'PUT') requireContentLength(event, 25_000_000)
}

export function requireContentLength(event: H3Event, maximum: number) {
  validateContentLength(getRequestHeader(event, 'content-length'), maximum)
}

export function validateContentLength(header: string | undefined, maximum: number) {
  const status = contentLengthStatus(header, maximum)
  if (status === 'invalid') throw createError({ statusCode: 411, message: 'A valid Content-Length header is required' })
  if (status === 'too-large') throw createError({ statusCode: 413, message: 'Request body is too large' })
}
