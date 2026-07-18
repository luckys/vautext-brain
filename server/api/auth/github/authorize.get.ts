import { createError, defineEventHandler, getQuery, sendRedirect, setCookie, setResponseHeader } from 'h3'
import { githubAuth, requestIpHash, requireOwnerProvisioning } from '../../../utils/auth'
import { OAUTH_SECONDS, pkceChallenge, randomToken, safeReturnPath, sha256 } from '../../../utils/github-security'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const now = Math.floor(Date.now() / 1000)
  const ipHash = await requestIpHash(event)
  try {
    const throttle = githubAuth(event)
    if (!await throttle.store.reserve(ipHash, now)) throw createError({ statusCode: 429, message: 'Too many authorization attempts' })
    const auth = await requireOwnerProvisioning(event, true)
    await auth.store.cleanup(now)
    const transaction = randomToken()
    const state = randomToken()
    const verifier = randomToken()
    await auth.store.createTransaction({ transactionHash: await sha256(transaction), stateHash: await sha256(state), verifier, returnPath: safeReturnPath(getQuery(event).returnTo), ipHash, createdAt: now, expiresAt: now + OAUTH_SECONDS })
    const secure = auth.appOrigin.startsWith('https:')
    setCookie(event, secure ? '__Host-vautext_oauth' : 'vautext_oauth', transaction, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: OAUTH_SECONDS })
    const url = new URL('https://github.com/login/oauth/authorize')
    url.searchParams.set('client_id', auth.clientId)
    url.searchParams.set('redirect_uri', `${auth.appOrigin}/api/auth/github/callback`)
    url.searchParams.set('state', state)
    url.searchParams.set('code_challenge', await pkceChallenge(verifier))
    url.searchParams.set('code_challenge_method', 'S256')
    return sendRedirect(event, url.toString(), 302)
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode) throw error
    throw createError({ statusCode: 503, message: 'Authentication storage unavailable' })
  }
})
