import { createError, defineEventHandler, readBody, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import type { AuthSessionResponse } from '../../../shared/contracts/auth'
import { InvalidRegistrationError } from '../../domain/auth/credentials'
import { InvalidBootstrapSecretError, RegistrationClosedError } from '../../domain/auth/owner-auth-service'
import { parseRegistration } from '../../domain/auth/auth-validation'
import { registrationThrottleIdentities } from '../../../shared/utils/auth-security'
import { requireAuthMode, requireBootstrapSecret, requireSameOrigin, requireSecureAuthTransport, reserveAuthAttempts, tursoAuth } from '../../utils/auth'
import { setOwnerSession } from '../../utils/auth-session'

export default defineEventHandler(async (event): Promise<AuthSessionResponse> => {
  requireSameOrigin(event)
  if (requireAuthMode(event) !== 'turso') throw createError({ statusCode: 409, message: 'Registration is managed by Cloudflare Access' })
  requireSecureAuthTransport(event)
  const input = parseRegistration(await readBody(event))
  const runtime = tursoAuth(event)
  if (!await runtime.service.registrationOpen()) throw createError({ statusCode: 409, message: 'Initial registration is closed' })
  if (!runtime.bootstrapConfigured) throw createError({ statusCode: 503, message: 'Registration bootstrap is not configured' })
  requireBootstrapSecret(useRuntimeConfig(event).authBootstrapSecret)

  const auth = await reserveAuthAttempts(event, registrationThrottleIdentities())
  try {
    const owner = await auth.service.registerInitialOwner(input)
    await Promise.all(auth.fingerprints.map(fingerprint => auth.throttle.clear(fingerprint)))
    await setOwnerSession(event, auth.sessionSecret, owner.email)
    setResponseStatus(event, 201)
    return { authenticated: true, mode: 'turso', principal: 'owner', email: owner.email }
  } catch (error) {
    if (error instanceof RegistrationClosedError) throw createError({ statusCode: 409, message: error.message })
    if (error instanceof InvalidRegistrationError) throw createError({ statusCode: 400, message: error.message })
    if (error instanceof InvalidBootstrapSecretError) {
      throw createError({ statusCode: 403, message: 'Registration could not be completed' })
    }
    throw error
  }
})
