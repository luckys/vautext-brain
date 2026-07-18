import { deleteCookie, getCookie, setCookie, type H3Event } from 'h3'
import type { GitHubAuthStore } from '../domain/auth/github-auth'
import { isRandomToken, randomToken, SESSION_SECONDS, sha256 } from './github-security'

function cookie(secure: boolean) {
  return { name: secure ? '__Host-vautext_session' : 'vautext_session', options: { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: SESSION_SECONDS } }
}

export async function issueOwnerSession(event: H3Event, store: GitHubAuthStore, ownerId: string, secure = true, now = Math.floor(Date.now() / 1000)) {
  const token = randomToken()
  await store.createSession(await sha256(token), ownerId, now, now + SESSION_SECONDS)
  const target = cookie(secure)
  setCookie(event, target.name, token, target.options)
}
export async function readOwnerSession(event: H3Event, store: GitHubAuthStore, configuredOwnerId: string, secure = true, now = Math.floor(Date.now() / 1000)) {
  const token = getCookie(event, cookie(secure).name)
  if (!token) return null
  if (!isRandomToken(token)) return 'invalid'
  return store.findSession(await sha256(token), configuredOwnerId, now)
}
export async function revokeOwnerSession(event: H3Event, store: GitHubAuthStore, secure = true, now = Math.floor(Date.now() / 1000)) {
  try {
    const token = getCookie(event, cookie(secure).name)
    if (token) await store.revokeSession(await sha256(token), now)
  } finally {
    clearOwnerSession(event, secure)
  }
}
export function clearOwnerSession(event: H3Event, secure = true) {
  const target = cookie(secure)
  deleteCookie(event, target.name, target.options)
}
