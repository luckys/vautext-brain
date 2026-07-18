import { validateGitHubIdentity } from './github-security'

const TOKEN_URL = 'https://github.com/login/oauth/access_token'
const USER_URL = 'https://api.github.com/user'
const MAXIMUM_BODY_BYTES = 64_000
const REQUEST_TIMEOUT_MS = 8_000

async function boundedJsonFetch(url: string, init: RequestInit, fetcher: typeof fetch) {
  return timedFetch(url, init, fetcher, async (response, controller) => {
    requireSuccessfulNonRedirect(response)
    if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('GitHub returned an unexpected response')
    const declaredLength = response.headers.get('content-length')
    if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAXIMUM_BODY_BYTES)) {
      controller.abort()
      throw new Error('GitHub response is too large')
    }
    const bytes = await readBoundedBody(response, controller)
    let text
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      throw new Error('GitHub returned invalid UTF-8')
    }
    try {
      return JSON.parse(text) as unknown
    } catch {
      throw new Error('GitHub returned invalid JSON')
    }
  })
}

async function readBoundedBody(response: Response, controller: AbortController) {
  if (!response.body) return new Uint8Array()
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > MAXIMUM_BODY_BYTES) {
        controller.abort()
        await reader.cancel('Body exceeds limit').catch(() => {})
        throw new Error('GitHub response is too large')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const body = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

async function timedFetch<T>(url: string, init: RequestInit, fetcher: typeof fetch, consume: (response: Response, controller: AbortController) => Promise<T>) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetcher(url, { ...init, redirect: 'manual', signal: controller.signal })
    return await consume(response, controller)
  } finally {
    clearTimeout(timeout)
  }
}

function requireSuccessfulNonRedirect(response: Response) {
  if (response.status >= 300 && response.status < 400) throw new Error('GitHub redirect was rejected')
  if (!response.ok) throw new Error('GitHub rejected authentication')
}

async function revokeToken(input: { accessToken: string, clientId: string, clientSecret: string }, fetcher: typeof fetch) {
  await timedFetch(`https://api.github.com/applications/${encodeURIComponent(input.clientId)}/token`, {
    method: 'DELETE',
    headers: { 'accept': 'application/vnd.github+json', 'authorization': `Basic ${btoa(`${input.clientId}:${input.clientSecret}`)}`, 'content-type': 'application/json', 'user-agent': 'vautext-brain' },
    body: JSON.stringify({ access_token: input.accessToken })
  }, fetcher, async (response) => {
    if (response.status >= 300 && response.status < 400) throw new Error('GitHub token revocation redirected')
    if (response.status !== 204) throw new Error('GitHub token revocation failed')
  })
}

export async function fetchGitHubIdentity(input: { code: string, verifier: string, clientId: string, clientSecret: string, callbackUri: string }, fetcher = fetch) {
  const tokenBody = await boundedJsonFetch(TOKEN_URL, {
    method: 'POST', headers: { 'accept': 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: input.clientId, client_secret: input.clientSecret, code: input.code, redirect_uri: input.callbackUri, code_verifier: input.verifier })
  }, fetcher) as Record<string, unknown>
  if (typeof tokenBody.access_token !== 'string' || !tokenBody.access_token) throw new Error('GitHub token is missing')

  let identity
  let identityError: unknown
  try {
    const userBody = await boundedJsonFetch(USER_URL, { headers: { 'accept': 'application/vnd.github+json', 'authorization': `Bearer ${tokenBody.access_token}`, 'user-agent': 'vautext-brain' } }, fetcher)
    identity = validateGitHubIdentity(userBody)
  } catch (error) {
    identityError = error
  }
  await revokeToken({ accessToken: tokenBody.access_token, clientId: input.clientId, clientSecret: input.clientSecret }, fetcher)
  if (identityError) throw identityError
  if (!identity) throw new Error('GitHub identity is missing')
  return identity
}
