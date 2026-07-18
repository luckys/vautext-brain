const encoder = new TextEncoder()
export const OAUTH_SECONDS = 600
export const SESSION_SECONDS = 12 * 60 * 60

export function canonicalOwnerId(value: unknown) {
  const text = String(value ?? '')
  if (!/^[1-9]\d*$/.test(text)) throw new Error('GitHub owner ID must be a canonical positive integer')
  const number = Number(text)
  if (!Number.isSafeInteger(number)) throw new Error('GitHub owner ID is outside the safe integer range')
  return text
}
export function canonicalAppOrigin(value: unknown, development = import.meta.dev) {
  const raw = String(value ?? '')
  const url = new URL(raw)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || (url.protocol !== 'https:' && !(development && loopback && url.protocol === 'http:'))) throw new Error('App origin must be a canonical HTTPS origin')
  if (raw !== url.origin) throw new Error('App origin must not contain a trailing slash')
  return url.origin
}
export function safeReturnPath(value: unknown) {
  const path = typeof value === 'string' ? value : '/'
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return '/'
  if ([...path].some(character => character.charCodeAt(0) <= 31 || character.charCodeAt(0) === 127)) return '/'
  if (/%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) return '/'
  return path
}
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return base64url(bytes)
}

export function isRandomToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value)
}
export async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
export async function pkceChallenge(verifier: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))))
}
function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function validateGitHubIdentity(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid GitHub identity')
  const body = value as Record<string, unknown>
  if (typeof body.login !== 'string' || !body.login || body.login.length > 255) throw new Error('Invalid GitHub login')
  return { id: canonicalOwnerId(body.id), login: body.login }
}
