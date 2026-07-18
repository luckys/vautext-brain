import { createError, defineEventHandler, deleteCookie, getCookie, getQuery, sendRedirect, setResponseHeader } from 'h3'
import { githubAuth, requestIpHash } from '../../../utils/auth'
import { issueOwnerSession } from '../../../utils/auth-session'
import { canonicalOwnerId, isRandomToken, sha256 } from '../../../utils/github-security'
import { fetchGitHubIdentity } from '../../../utils/github-provider'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    const auth = githubAuth(event)
    const query = getQuery(event)
    const secure = auth.appOrigin.startsWith('https:')
    const transaction = getCookie(event, secure ? '__Host-vautext_oauth' : 'vautext_oauth')
    if (Object.values(query).some(Array.isArray)) throw createError({ statusCode: 400, message: 'Invalid OAuth callback' })
    const state = typeof query.state === 'string' ? query.state : ''
    const code = typeof query.code === 'string' ? query.code : ''
    if (!transaction || !state) return callbackFailure(event, 'invalid_transaction')
    if (!isRandomToken(transaction) || !isRandomToken(state) || (code && !isAuthorizationCode(code))) {
      return callbackFailure(event, 'invalid_transaction')
    }
    const now = Math.floor(Date.now() / 1000)
    try {
      if (!await auth.store.reserve(await requestIpHash(event), now)) return callbackFailure(event, 'provider_error')
    } catch {
      throw createError({ statusCode: 503, message: 'Authentication storage unavailable' })
    }
    let claimed
    try {
      claimed = await auth.store.consumeTransaction(await sha256(transaction), await sha256(state), now)
    } catch {
      throw createError({ statusCode: 503, message: 'Authentication storage unavailable' })
    }
    if (!claimed) return callbackFailure(event, 'invalid_transaction')
    if (!code) {
      if (query.error === 'access_denied') return callbackFailure(event, 'cancelled')
      if (typeof query.error === 'string') return callbackFailure(event, 'provider_error')
      return callbackFailure(event, 'invalid_transaction')
    }
    let identity
    try {
      identity = await fetchGitHubIdentity({ code, verifier: claimed.verifier, clientId: auth.clientId, clientSecret: auth.clientSecret, callbackUri: `${auth.appOrigin}/api/auth/github/callback` })
    } catch {
      return callbackFailure(event, 'provider_error')
    }
    if (canonicalOwnerId(identity.id) !== auth.ownerId) return callbackFailure(event, 'wrong_owner')
    try {
      if (!await auth.store.bindOwner(identity, auth.ownerId, now)) throw createError({ statusCode: 503, message: 'Configured owner does not match stored owner' })
      await issueOwnerSession(event, auth.store, auth.ownerId, auth.appOrigin.startsWith('https:'), now)
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode) throw error
      throw createError({ statusCode: 503, message: 'Authentication storage unavailable' })
    }
    return sendRedirect(event, claimed.returnPath, 302)
  } finally {
    deleteCookie(event, '__Host-vautext_oauth', { httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
    deleteCookie(event, 'vautext_oauth', { httpOnly: true, secure: false, sameSite: 'lax', path: '/' })
  }
})

function callbackFailure(event: Parameters<typeof sendRedirect>[0], code: 'cancelled' | 'invalid_transaction' | 'wrong_owner' | 'provider_error') {
  return sendRedirect(event, `/login?error=${code}`, 302)
}

function isAuthorizationCode(value: string) {
  return value.length <= 256 && /^[A-Za-z0-9_-]+$/.test(value)
}
