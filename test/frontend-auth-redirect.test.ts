import { describe, expect, it } from 'vitest'
import { githubAuthorizeUrl, safeAuthRedirect } from '../app/utils/auth-redirect'

describe('frontend auth redirects', () => {
  it('allows only canonical same-origin redirect paths', () => {
    expect(safeAuthRedirect('/notes/123?mode=edit#top')).toBe('/notes/123?mode=edit#top')
    expect(safeAuthRedirect('//evil.example')).toBe('/')
    expect(safeAuthRedirect('/\\evil.example')).toBe('/')
    expect(safeAuthRedirect('https://evil.example')).toBe('/')
  })

  it('builds an internal GitHub authorize URL with a safe return path', () => {
    expect(githubAuthorizeUrl('/api/auth/github/authorize', '/notes/123?mode=edit#top'))
      .toBe('/api/auth/github/authorize?returnTo=%2Fnotes%2F123%3Fmode%3Dedit%23top')
    expect(githubAuthorizeUrl('https://evil.example/authorize', 'https://evil.example'))
      .toBe('/api/auth/github/authorize?returnTo=%2F')
  })
})
