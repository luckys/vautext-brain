import { describe, expect, it, vi } from 'vitest'
import type { GitHubAuthStore } from '../server/domain/auth/github-auth'
import { readOwnerSession } from '../server/utils/auth-session'

describe('owner session', () => {
  it('rejects malformed cookie tokens without querying storage', async () => {
    const findSession = vi.fn()
    const store = { findSession } as unknown as GitHubAuthStore
    const event = { node: { req: { headers: { cookie: '__Host-vautext_session=attacker-controlled' } } } }

    await expect(readOwnerSession(event as never, store, '1', true)).resolves.toBe('invalid')
    expect(findSession).not.toHaveBeenCalled()
  })
})
