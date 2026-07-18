import { describe, expect, it } from 'vitest'
import { canonicalAppOrigin, canonicalOwnerId, pkceChallenge, randomToken, safeReturnPath, sha256, validateGitHubIdentity } from '../server/utils/github-security'

describe('GitHub auth security', () => {
  it('accepts only canonical safe positive owner IDs', () => {
    expect(canonicalOwnerId(123)).toBe('123')
    for (const value of ['', '0', '-1', '01', '1.0', '9007199254740992']) expect(() => canonicalOwnerId(value)).toThrow()
  })
  it('requires a bare canonical HTTPS production origin', () => {
    expect(canonicalAppOrigin('https://vault.example', false)).toBe('https://vault.example')
    for (const value of ['http://vault.example', 'https://vault.example/', 'https://user@vault.example', 'https://vault.example/path']) expect(() => canonicalAppOrigin(value, false)).toThrow()
    expect(canonicalAppOrigin('http://127.0.0.1:3000', true)).toBe('http://127.0.0.1:3000')
  })
  it('keeps redirects internal and validates provider identity', () => {
    expect(safeReturnPath('/notes?a=1')).toBe('/notes?a=1')
    expect(safeReturnPath('//evil.example')).toBe('/')
    expect(safeReturnPath('/%5cevil.example')).toBe('/')
    expect(safeReturnPath('/%2fevil.example')).toBe('/')
    expect(safeReturnPath('/notes\u0000evil')).toBe('/')
    expect(validateGitHubIdentity({ id: 42, login: 'owner' })).toEqual({ id: '42', login: 'owner' })
    expect(() => validateGitHubIdentity({ id: '42', login: '' })).toThrow()
  })
  it('creates 256-bit random material and S256 values', async () => {
    const token = randomToken()
    expect(token.length).toBeGreaterThanOrEqual(43)
    expect(await sha256(token)).toMatch(/^[a-f0-9]{64}$/)
    expect(await pkceChallenge(token)).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
})
