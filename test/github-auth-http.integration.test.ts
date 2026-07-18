import { createApp, createError, createRouter, eventHandler, getRequestHeader, toWebHandler } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import authorizeHandler from '../server/api/auth/github/authorize.get'
import callbackHandler from '../server/api/auth/github/callback.get'
import configHandler from '../server/api/auth/config.get'
import logoutHandler from '../server/api/auth/logout.post'
import sessionHandler from '../server/api/auth/session.get'
import authMiddleware from '../server/middleware/auth'
import { sha256 } from '../server/utils/github-security'

interface FakeTransaction {
  transactionHash: string
  stateHash: string
  verifier: string
  returnPath: string
  ipHash: string
  createdAt: number
  expiresAt: number
  consumed: boolean
}

type FakeStore = ReturnType<typeof fakeStore>
interface RuntimeAuth { appOrigin: string, clientId: string, clientSecret: string, ownerId: string, store: FakeStore }

const mocks = vi.hoisted(() => ({ auth: null as unknown as RuntimeAuth, identity: { id: '1', login: 'owner' }, configurationError: null as null | Error, providerError: null as null | Error }))

vi.mock('../server/utils/auth', async () => {
  const actual = await vi.importActual<typeof import('../server/utils/auth')>('../server/utils/auth')
  return {
    ...actual,
    githubAuth: vi.fn(() => {
      if (mocks.configurationError) throw mocks.configurationError
      return mocks.auth
    }),
    requireOwnerProvisioning: vi.fn(async (_event, allowUnbound) => {
      if (mocks.configurationError) throw mocks.configurationError
      const status = await mocks.auth.store.provisioningStatus(mocks.auth.ownerId)
      if (status === 'schema-missing' || status === 'mismatch' || (!allowUnbound && status === 'unbound')) throw createError({ statusCode: 503 })
      return mocks.auth
    }),
    requestIpHash: vi.fn(async () => 'a'.repeat(64)),
    requireSameOrigin: vi.fn((event, expected) => {
      if (getRequestHeader(event, 'origin') !== expected) throw createError({ statusCode: 403 })
    })
  }
})
vi.mock('../server/utils/github-provider', () => ({ fetchGitHubIdentity: vi.fn(async () => {
  if (mocks.providerError) throw mocks.providerError
  return mocks.identity
}) }))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: vi.fn(() => ({ localAuthBypass: false })) }))

function fakeStore() {
  const transactions = new Map<string, FakeTransaction>()
  const sessions = new Map<string, { ownerId: string, revoked: boolean }>()
  let boundOwner: string | null = null
  return {
    schema: true,
    revokeFails: false,
    transactions,
    sessions,
    setBoundOwner(value: string | null) { boundOwner = value },
    async provisioningStatus(configured: string) {
      if (!this.schema) return 'schema-missing'
      if (!boundOwner) return 'unbound'
      return boundOwner === configured ? 'ready' : 'mismatch'
    },
    async reserve() { return true },
    async cleanup() {},
    async createTransaction(value: Omit<FakeTransaction, 'consumed'>) { transactions.set(value.transactionHash, { ...value, consumed: false }) },
    async consumeTransaction(transactionHash: string, stateHash: string, now: number) {
      const value = transactions.get(transactionHash)
      if (!value || value.consumed || value.stateHash !== stateHash || value.expiresAt < now) return null
      value.consumed = true
      return value
    },
    async bindOwner(identity: { id: string }, configured: string) {
      if (identity.id !== configured || (boundOwner && boundOwner !== configured)) return false
      boundOwner = configured
      return true
    },
    async createSession(hash: string, ownerId: string) { sessions.set(hash, { ownerId, revoked: false }) },
    async findSession(hash: string, configured: string) {
      const session = sessions.get(hash)
      if (!session || session.revoked) return 'invalid'
      if (!boundOwner) return 'owner-unbound'
      if (boundOwner !== configured || session.ownerId !== configured) return 'owner-mismatch'
      return 'valid'
    },
    async revokeSession(hash: string) {
      if (this.revokeFails) throw new Error('storage unavailable')
      const session = sessions.get(hash)
      if (!session || session.revoked) return false
      session.revoked = true
      return true
    }
  }
}

function application() {
  const app = createApp()
  app.use(authMiddleware)
  const router = createRouter()
    .get('/api/auth/config', configHandler)
    .get('/api/auth/github/authorize', authorizeHandler)
    .get('/api/auth/github/callback', callbackHandler)
    .get('/api/auth/session', sessionHandler)
    .post('/api/auth/logout', logoutHandler)
    .post('/api/notes', eventHandler(() => ({ ok: true })))
  app.use(router)
  return toWebHandler(app)
}

function cookieValue(response: Response, name: string) {
  const match = response.headers.get('set-cookie')?.match(new RegExp(`${name}=([^;]+)`))
  return match?.[1]
}

async function begin(handler: ReturnType<typeof application>) {
  const response = await handler(new Request('https://vault.example/api/auth/github/authorize', { redirect: 'manual' }))
  const location = new URL(response.headers.get('location')!)
  return { response, state: location.searchParams.get('state')!, transaction: cookieValue(response, '__Host-vautext_oauth')! }
}

describe('production-like GitHub auth HTTP flow', () => {
  beforeEach(() => {
    mocks.auth = { appOrigin: 'https://vault.example', clientId: 'client', clientSecret: 'secret', ownerId: '1', store: fakeStore() }
    mocks.identity = { id: '1', login: 'owner' }
    mocks.configurationError = null
    mocks.providerError = null
  })

  it('authorizes, consumes callback once, authenticates a session, and revokes logout', async () => {
    const handler = application()
    const started = await begin(handler)
    expect(started.response.status).toBe(302)
    const callback = await handler(new Request(`https://vault.example/api/auth/github/callback?code=code&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(callback.status).toBe(302)
    expect(callback.headers.get('set-cookie')).toContain('__Host-vautext_oauth=;')
    const session = cookieValue(callback, '__Host-vautext_session')!
    expect((await handler(new Request('https://vault.example/api/auth/session', { headers: { cookie: `__Host-vautext_session=${session}` } }))).status).toBe(200)
    expect((await handler(new Request('https://vault.example/api/auth/logout', { method: 'POST', headers: { cookie: `__Host-vautext_session=${session}`, origin: 'https://evil.example' } }))).status).toBe(403)
    const logout = await handler(new Request('https://vault.example/api/auth/logout', { method: 'POST', headers: { cookie: `__Host-vautext_session=${session}`, origin: 'https://vault.example' } }))
    expect(logout.status).toBe(204)
    expect(logout.headers.get('set-cookie')).toContain('__Host-vautext_session=;')
    expect((await handler(new Request('https://vault.example/api/auth/session', { headers: { cookie: `__Host-vautext_session=${session}` } }))).status).toBe(401)
  })

  it('redirects expected callback failures without leaking details', async () => {
    const handler = application()
    let started = await begin(handler)
    let response = await handler(new Request('https://vault.example/api/auth/github/callback?code=c&state=wrong', { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=invalid_transaction')
    expect(response.headers.get('set-cookie')).toContain('__Host-vautext_oauth=;')
    started = await begin(handler)
    const record = mocks.auth.store.transactions.get(await sha256(started.transaction))
    record.expiresAt = 0
    response = await handler(new Request(`https://vault.example/api/auth/github/callback?code=c&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=invalid_transaction')
    started = await begin(handler)
    const callbackUrl = `https://vault.example/api/auth/github/callback?code=c&state=${started.state}`
    expect((await handler(new Request(callbackUrl, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` } }))).status).toBe(302)
    response = await handler(new Request(callbackUrl, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=invalid_transaction')
    mocks.identity = { id: '2', login: 'wrong' }
    started = await begin(handler)
    response = await handler(new Request(`https://vault.example/api/auth/github/callback?code=c&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=wrong_owner')
    started = await begin(handler)
    response = await handler(new Request(`https://vault.example/api/auth/github/callback?error=access_denied&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=cancelled')
    mocks.providerError = new Error('sensitive provider response')
    started = await begin(handler)
    response = await handler(new Request(`https://vault.example/api/auth/github/callback?code=c&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.headers.get('location')).toBe('/login?error=provider_error')
    expect(await response.text()).not.toContain('sensitive')
    mocks.auth.store.setBoundOwner('2')
    expect((await handler(new Request('https://vault.example/api/auth/github/authorize'))).status).toBe(503)
  })

  it('fails closed for malformed callback query values', async () => {
    const handler = application()
    const started = await begin(handler)
    const response = await handler(new Request(`https://vault.example/api/auth/github/callback?code=one&code=two&state=${started.state}`, { headers: { cookie: `__Host-vautext_oauth=${started.transaction}` }, redirect: 'manual' }))
    expect(response.status).toBe(400)
    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('set-cookie')).toContain('__Host-vautext_oauth=;')
  })

  it('fails closed for missing configuration/schema and keeps removed credential APIs at 404', async () => {
    const handler = application()
    mocks.configurationError = createError({ statusCode: 503 })
    expect((await handler(new Request('https://vault.example/api/auth/config'))).status).toBe(503)
    mocks.configurationError = null
    mocks.auth.store.schema = false
    expect((await handler(new Request('https://vault.example/api/auth/github/authorize'))).status).toBe(503)
    for (const path of ['login', 'register']) expect((await handler(new Request(`https://vault.example/api/auth/${path}`, { method: 'POST' }))).status).toBe(404)
  })

  it('returns 503 rather than 401 when a presented session has no valid singleton binding', async () => {
    const handler = application()
    const token = 'a'.repeat(43)
    mocks.auth.store.sessions.set(await sha256(token), { ownerId: '1', revoked: false })
    expect((await handler(new Request('https://vault.example/api/auth/session', { headers: { cookie: `__Host-vautext_session=${token}` } }))).status).toBe(503)
    mocks.auth.store.setBoundOwner('2')
    expect((await handler(new Request('https://vault.example/api/auth/session', { headers: { cookie: `__Host-vautext_session=${token}` } }))).status).toBe(503)
  })

  it('clears the browser session cookie even when revocation fails', async () => {
    const handler = application()
    mocks.auth.store.setBoundOwner('1')
    const token = 'b'.repeat(43)
    mocks.auth.store.sessions.set(await sha256(token), { ownerId: '1', revoked: false })
    mocks.auth.store.revokeFails = true
    const response = await handler(new Request('https://vault.example/api/auth/logout', { method: 'POST', headers: { cookie: `__Host-vautext_session=${token}`, origin: 'https://vault.example' } }))
    expect(response.status).toBe(500)
    expect(response.headers.get('set-cookie')).toContain('__Host-vautext_session=;')
  })

  it('enforces notes request shape before dispatch', async () => {
    const handler = application()
    expect((await handler(new Request('https://vault.example/api/notes', { method: 'POST' }))).status).toBe(415)
  })
})
