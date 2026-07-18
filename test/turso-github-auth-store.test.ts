import type { Connection } from '@tursodatabase/serverless'
import { describe, expect, it, vi } from 'vitest'
import { TursoGitHubAuthStore } from '../server/infrastructure/turso-github-auth-store'

describe('TursoGitHubAuthStore', () => {
  it('claims state atomically so expiry, mismatch, replay and concurrent replay return null', async () => {
    const execute = vi.fn().mockResolvedValue({ rows: [] })
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(Promise.all([store.consumeTransaction('t', 's', 10), store.consumeTransaction('t', 's', 10)])).resolves.toEqual([null, null])
    expect(execute.mock.calls[0]?.[0]).toContain('consumed_at IS NULL AND expires_at >= ?')
    expect(execute.mock.calls[0]?.[0]).toContain('RETURNING')
  })
  it('does not bind a wrong configured owner', async () => {
    const execute = vi.fn()
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(store.bindOwner({ id: '2', login: 'wrong' }, '1', 10)).resolves.toBe(false)
    expect(execute).not.toHaveBeenCalled()
  })
  it('revokes a hashed session and reports whether it changed a row', async () => {
    const execute = vi.fn().mockResolvedValue({ rows: [{ token_hash: 'hash' }] })
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(store.revokeSession('hash', 10)).resolves.toBe(true)
    expect(execute.mock.calls[0]?.[0]).toContain('revoked_at IS NULL')
  })
  it('distinguishes missing and mismatched singleton owner bindings', async () => {
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ table_count: 4 }] }).mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ table_count: 4 }] }).mockResolvedValueOnce({ rows: [{ github_user_id: '2' }] })
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(store.provisioningStatus('1')).resolves.toBe('unbound')
    await expect(store.provisioningStatus('1')).resolves.toBe('mismatch')
  })
  it('reports an incomplete v2 schema without querying an owner row', async () => {
    const execute = vi.fn().mockResolvedValueOnce({ rows: [{ table_count: 3 }] })
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(store.provisioningStatus('1')).resolves.toBe('schema-missing')
    expect(execute).toHaveBeenCalledOnce()
  })
  it('joins every session to the singleton owner and fails closed on binding problems', async () => {
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ session_owner_id: '1', bound_owner_id: null }] })
      .mockResolvedValueOnce({ rows: [{ session_owner_id: '1', bound_owner_id: '2' }] })
      .mockResolvedValueOnce({ rows: [{ session_owner_id: '1', bound_owner_id: '1' }] })
    const store = new TursoGitHubAuthStore({ execute } as unknown as Connection)
    await expect(store.findSession('hash', '1', 10)).resolves.toBe('owner-unbound')
    await expect(store.findSession('hash', '1', 10)).resolves.toBe('owner-mismatch')
    await expect(store.findSession('hash', '1', 10)).resolves.toBe('valid')
    expect(execute.mock.calls[0]?.[0]).toContain('LEFT JOIN auth_github_owner')
  })
})
