import { connect } from '@tursodatabase/serverless'
import { createError, getRequestHeader, type H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { TursoGitHubAuthStore } from '../infrastructure/turso-github-auth-store'
import { canonicalAppOrigin, canonicalOwnerId, sha256 } from './github-security'

export function githubAuth(event: H3Event) {
  const config = useRuntimeConfig(event)
  try {
    const appOrigin = canonicalAppOrigin(config.appOrigin)
    const clientId = String(config.githubClientId || '')
    const clientSecret = String(config.githubClientSecret || '')
    const ownerId = canonicalOwnerId(config.githubOwnerId)
    const url = String(config.tursoDatabaseUrl || '')
    const authToken = String(config.tursoAuthToken || '')
    if (!clientId || !clientSecret || !url || !authToken) throw new Error()
    return { appOrigin, clientId, clientSecret, ownerId, store: new TursoGitHubAuthStore(connect({ url, authToken })) }
  } catch {
    throw createError({ statusCode: 503, message: 'GitHub authentication is not configured' })
  }
}
export function requireSameOrigin(event: H3Event, expected: string) {
  if (getRequestHeader(event, 'origin') !== expected) throw createError({ statusCode: 403, message: 'Cross-origin request denied' })
}
export async function requestIpHash(event: H3Event) {
  const address = getRequestHeader(event, 'cf-connecting-ip') || getRequestHeader(event, 'x-forwarded-for')?.split(',', 1)[0]?.trim() || 'unknown'
  return sha256(address)
}

export async function requireOwnerProvisioning(event: H3Event, allowUnbound: boolean) {
  const auth = githubAuth(event)
  try {
    const status = await auth.store.provisioningStatus(auth.ownerId)
    if (status === 'schema-missing') throw createError({ statusCode: 503, message: 'Authentication schema is unavailable' })
    if (status === 'mismatch' || (!allowUnbound && status === 'unbound')) throw createError({ statusCode: 503, message: 'Configured owner does not match stored owner' })
    return auth
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode) throw error
    throw createError({ statusCode: 503, message: 'Authentication schema is unavailable' })
  }
}
