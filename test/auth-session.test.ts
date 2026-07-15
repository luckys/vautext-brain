import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import { createSessionToken, sessionCookieOptions, verifySessionToken } from '../server/utils/auth-session'

const secret = btoa('0123456789abcdef0123456789abcdef')
const otherSecret = btoa('abcdef0123456789abcdef0123456789')

describe('owner session tokens', () => {
  it('pins the owner identity and accepts a valid 12-hour token', async () => {
    const token = await createSessionToken(secret, 'owner@example.com', 1_000)
    await expect(verifySessionToken(secret, token, 1_001)).resolves.toEqual({ email: 'owner@example.com' })
  })

  it('rejects expired tokens, wrong keys, and wrong algorithms', async () => {
    const token = await createSessionToken(secret, 'owner@example.com', 1_000)
    await expect(verifySessionToken(secret, token, 1_000 + 12 * 60 * 60 + 1)).rejects.toThrow()
    await expect(verifySessionToken(otherSecret, token, 1_001)).rejects.toThrow()

    const unsecured = await new SignJWT({ email: 'owner@example.com' })
      .setProtectedHeader({ alg: 'HS384' })
      .setIssuer('vautext-brain')
      .setAudience('vautext-brain')
      .setSubject('owner')
      .setIssuedAt(1_000)
      .setExpirationTime(2_000)
      .sign(Uint8Array.from(atob(secret), character => character.charCodeAt(0)))
    await expect(verifySessionToken(secret, unsecured, 1_001)).rejects.toThrow()
  })

  it('requires a key with at least 32 decoded bytes', async () => {
    await expect(createSessionToken(btoa('too-short'), 'owner@example.com')).rejects.toThrow('at least 32 random bytes')
  })

  it('requires secure host-only cookies outside explicit development', () => {
    expect(sessionCookieOptions(true, false)).toMatchObject({ name: '__Host-vautext_session', options: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' } })
    expect(() => sessionCookieOptions(false, false)).toThrow('requires HTTPS')
    expect(sessionCookieOptions(false, true)).toMatchObject({ name: 'vautext_session', options: { secure: false } })
  })
})
