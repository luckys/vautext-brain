import { SignJWT, jwtVerify } from 'jose'
import { deleteCookie, getCookie, getRequestURL, setCookie, type H3Event } from 'h3'

const ISSUER = 'vautext-brain'
const AUDIENCE = 'vautext-brain'
const SUBJECT = 'owner'
const SESSION_SECONDS = 12 * 60 * 60

export interface OwnerSession {
  email: string
}

export function decodeAuthSecret(value: string) {
  try {
    const bytes = Uint8Array.from(atob(value), character => character.charCodeAt(0))
    if (bytes.byteLength < 32) throw new Error()
    return bytes
  } catch {
    throw new Error('Auth session secret must be base64 for at least 32 random bytes')
  }
}

export function sessionCookieOptions(secure: boolean, development = import.meta.dev) {
  if (!secure && !development) throw new Error('Turso authentication requires HTTPS')
  return {
    name: secure ? '__Host-vautext_session' : 'vautext_session',
    options: { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: SESSION_SECONDS }
  }
}

function cookieOptions(event: H3Event) {
  return sessionCookieOptions(getRequestURL(event).protocol === 'https:')
}

export async function createSessionToken(secret: string, email: string, now = Math.floor(Date.now() / 1000)) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(SUBJECT)
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_SECONDS)
    .sign(decodeAuthSecret(secret))
}

export async function verifySessionToken(secret: string, token: string, now?: number): Promise<OwnerSession> {
  const { payload } = await jwtVerify(token, decodeAuthSecret(secret), {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
    subject: SUBJECT,
    currentDate: now === undefined ? undefined : new Date(now * 1000)
  })
  if (typeof payload.email !== 'string' || !payload.email) throw new Error('Invalid session identity')
  return { email: payload.email }
}

export async function setOwnerSession(event: H3Event, secret: string, email: string) {
  const cookie = cookieOptions(event)
  setCookie(event, cookie.name, await createSessionToken(secret, email), cookie.options)
}

export async function readOwnerSession(event: H3Event, secret: string) {
  const cookie = cookieOptions(event)
  const token = getCookie(event, cookie.name)
  return token ? await verifySessionToken(secret, token) : null
}

export function clearOwnerSession(event: H3Event) {
  const cookie = cookieOptions(event)
  deleteCookie(event, cookie.name, cookie.options)
}
