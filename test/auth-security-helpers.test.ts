import { describe, expect, it } from 'vitest'
import { contentLengthStatus, isSameOrigin, loginThrottleIdentities, parseAuthMode, registrationThrottleIdentities, resolveAccessIdentity } from '../shared/utils/auth-security'

describe('auth security decisions', () => {
  it('fails closed for unknown modes', () => {
    expect(parseAuthMode('access')).toBe('access')
    expect(parseAuthMode('turso')).toBe('turso')
    expect(() => parseAuthMode('none')).toThrow('Authentication mode is invalid')
  })

  it('accepts only exact same origins', () => {
    expect(isSameOrigin('https://vault.example.com', new URL('https://vault.example.com/api/notes'))).toBe(true)
    expect(isSameOrigin('https://evil.example.com', new URL('https://vault.example.com/api/notes'))).toBe(false)
    expect(isSameOrigin('not a url', new URL('https://vault.example.com/api/notes'))).toBe(false)
  })

  it('distinguishes allowed Access owners and service principals', () => {
    expect(resolveAccessIdentity({ email: 'OWNER@example.com' }, 'owner@example.com', '')).toEqual({ principal: 'owner', email: 'owner@example.com' })
    expect(resolveAccessIdentity({ common_name: 'agent-token' }, '', 'agent-token')).toEqual({ principal: 'agent', email: undefined })
    expect(resolveAccessIdentity({ email: 'other@example.com' }, 'owner@example.com', 'agent-token')).toBeNull()
  })

  it('uses a fixed registration limit and a per-IP login limit regardless of submitted email', () => {
    expect(registrationThrottleIdentities()).toEqual(['register'])
    expect(loginThrottleIdentities('first@example.com')[0]).toBe('login')
    expect(loginThrottleIdentities('second@example.com')[0]).toBe('login')
  })

  it('rejects missing, malformed, and oversized request lengths', () => {
    expect(contentLengthStatus(undefined, 100)).toBe('invalid')
    expect(contentLengthStatus('invalid', 100)).toBe('invalid')
    expect(contentLengthStatus('101', 100)).toBe('too-large')
    expect(contentLengthStatus('100', 100)).toBe('valid')
  })
})
