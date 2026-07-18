import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchGitHubIdentity } from '../server/utils/github-provider'

const json = (body: unknown, status = 200, contentType = 'application/json') => new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } })

describe('GitHub provider', () => {
  afterEach(() => vi.useRealTimers())
  it('exchanges at fixed endpoints and validates the stable identity', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ access_token: 'secret-token' })).mockResolvedValueOnce(json({ id: 123, login: 'owner' })).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(fetchGitHubIdentity({ code: 'code', verifier: 'verifier', clientId: 'id', clientSecret: 'secret', callbackUri: 'https://vault.example/api/auth/github/callback' }, fetcher)).resolves.toEqual({ id: '123', login: 'owner' })
    expect(fetcher.mock.calls.map(call => call[0])).toEqual(['https://github.com/login/oauth/access_token', 'https://api.github.com/user', 'https://api.github.com/applications/id/token'])
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' })
    expect(fetcher.mock.calls[1]?.[1]?.headers).toMatchObject({ authorization: 'Bearer secret-token' })
  })
  it.each([
    [json({}, 500), 'status'],
    [json({ access_token: 'token' }, 200, 'text/html'), 'content type'],
    [json({}), 'missing token']
  ])('rejects invalid token responses: %s', async (response) => {
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/api/auth/github/callback' }, vi.fn().mockResolvedValue(response))).rejects.toThrow()
  })
  it('rejects malformed provider user data', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ access_token: 'token' })).mockResolvedValueOnce(json({ id: '01', login: 'owner' })).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/api/auth/github/callback' }, fetcher)).rejects.toThrow()
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  it('fails authentication when the temporary token cannot be revoked', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ access_token: 'token' })).mockResolvedValueOnce(json({ id: 1, login: 'owner' })).mockResolvedValueOnce(json({}, 500))
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/api/auth/github/callback' }, fetcher)).rejects.toThrow('revocation')
    expect(fetcher.mock.calls[2]?.[1]).toMatchObject({ method: 'DELETE', redirect: 'manual', body: JSON.stringify({ access_token: 'token' }) })
  })
  it('rejects redirects without following them', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: 'https://evil.example' } }))
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/callback' }, fetcher)).rejects.toThrow('redirect')
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' })
  })
  it('rejects an oversized declared body before reading it', async () => {
    const body = new ReadableStream({})
    const response = new Response(body, { headers: { 'content-type': 'application/json', 'content-length': '64001' } })
    const fetcher = vi.fn().mockResolvedValue(response)
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/callback' }, fetcher)).rejects.toThrow('too large')
    expect(response.body?.locked).toBe(false)
  })
  it('streams chunked bodies with a hard byte ceiling and cancels on overflow', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(40_000))
        controller.enqueue(new Uint8Array(24_001))
      },
      cancel() { cancelled = true }
    })
    const fetcher = vi.fn().mockResolvedValue(new Response(body, { headers: { 'content-type': 'application/json' } }))
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/callback' }, fetcher)).rejects.toThrow('too large')
    expect(cancelled).toBe(true)
  })
  it.each([
    [new Uint8Array([0xC3, 0x28]), 'UTF-8'],
    [new TextEncoder().encode('{broken'), 'JSON']
  ])('rejects malformed bounded response bodies', async (bytes, message) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(bytes, { headers: { 'content-type': 'application/json' } }))
    await expect(fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/callback' }, fetcher)).rejects.toThrow(message)
  })
  it('keeps the timeout active while the body stream is pending', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => new Response(new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')))
      }
    }), { headers: { 'content-type': 'application/json' } }))
    const pending = fetchGitHubIdentity({ code: 'c', verifier: 'v', clientId: 'i', clientSecret: 's', callbackUri: 'https://vault.example/callback' }, fetcher)
    const rejection = expect(pending).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(8_001)
    await rejection
    expect(fetcher.mock.calls[0]?.[1]?.signal).toMatchObject({ aborted: true })
  })
})
