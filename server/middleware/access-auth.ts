import { createRemoteJWKSet, jwtVerify } from 'jose'
import { createError, defineEventHandler, getRequestHeader, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'

export default defineEventHandler(async (event) => {
  const path = event.path.split('?', 1)[0]!
  const isNotesApi = path === '/api/notes' || path.startsWith('/api/notes/')
  const isAssetsApi = path === '/api/assets' || path.startsWith('/api/assets/')
  if (!path.startsWith('/api/')) return

  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (isNotesApi && ['POST', 'PUT'].includes(event.method)) {
    const contentType = getRequestHeader(event, 'content-type')?.split(';', 1)[0]
    if (contentType !== 'application/json') throw createError({ statusCode: 415, message: 'Content-Type must be application/json' })
    const contentLength = Number(getRequestHeader(event, 'content-length'))
    if (Number.isFinite(contentLength) && contentLength > 1_100_000) {
      throw createError({ statusCode: 413, message: 'Request body is too large' })
    }
  }
  if (isAssetsApi && event.method === 'PUT') {
    const contentLengthHeader = getRequestHeader(event, 'content-length')
    const contentLength = Number(contentLengthHeader)
    if (!contentLengthHeader || !Number.isSafeInteger(contentLength) || contentLength < 0) {
      throw createError({ statusCode: 411, message: 'A valid Content-Length header is required' })
    }
    if (contentLength > 25_000_000) {
      throw createError({ statusCode: 413, message: 'Asset is too large' })
    }
  }

  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.localAuthBypass === true) {
    event.context.vaultPrincipal = 'owner'
    return
  }

  const teamDomain = String(config.accessTeamDomain)
  const audience = String(config.accessAudience)
  if (!teamDomain || !audience) throw createError({ statusCode: 503, message: 'Access authentication is not configured' })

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

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : ''
  const servicePrincipal = typeof payload.common_name === 'string' ? payload.common_name : ''
  const allowedHuman = Boolean(config.allowedEmail && email === String(config.allowedEmail).toLowerCase())
  const allowedAgent = Boolean(config.allowedServicePrincipal && servicePrincipal === String(config.allowedServicePrincipal))
  if (!allowedHuman && !allowedAgent) throw createError({ statusCode: 403, message: 'Access denied' })
  event.context.vaultPrincipal = allowedHuman ? 'owner' : 'agent'
})
