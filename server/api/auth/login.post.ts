import { createError, defineEventHandler, readBody } from 'h3'
import type { AuthSessionResponse } from '../../../shared/contracts/auth'
import { InvalidCredentialsError } from '../../domain/auth/owner-auth-service'
import { parseLogin } from '../../domain/auth/auth-validation'
import { loginThrottleIdentities } from '../../../shared/utils/auth-security'
import { requireAuthMode, requireSameOrigin, requireSecureAuthTransport, reserveAuthAttempts } from '../../utils/auth'
import { setOwnerSession } from '../../utils/auth-session'

export default defineEventHandler(async (event): Promise<AuthSessionResponse> => {
  requireSameOrigin(event)
  if (requireAuthMode(event) !== 'turso') throw createError({ statusCode: 409, message: 'Use Cloudflare Access to sign in' })
  requireSecureAuthTransport(event)
  const input = parseLogin(await readBody(event))
  const auth = await reserveAuthAttempts(event, loginThrottleIdentities(input.email))
  try {
    const owner = await auth.service.authenticateOwner(input.email, input.password)
    await Promise.all(auth.fingerprints.map(fingerprint => auth.throttle.clear(fingerprint)))
    await auth.throttle.cleanup(auth.now)
    await setOwnerSession(event, auth.sessionSecret, owner.email)
    return { authenticated: true, mode: 'turso', principal: 'owner', email: owner.email }
  } catch (error) {
    if (!(error instanceof InvalidCredentialsError)) throw error
    throw createError({ statusCode: 401, message: 'Invalid email or password' })
  }
})
