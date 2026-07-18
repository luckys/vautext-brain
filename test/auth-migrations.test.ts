import { describe, expect, it, vi } from 'vitest'
import type { Connection } from '@tursodatabase/serverless'
import { AUTH_MIGRATIONS, migrateAuth } from '../server/infrastructure/auth-migrations'

describe('auth migrations', () => {
  it('enforces a singleton owner and records an unapplied migration atomically', async () => {
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
    const batch = vi.fn().mockResolvedValue([])
    const client = { execute, batch } as unknown as Connection

    await migrateAuth(client, () => new Date('2026-07-15T00:00:00Z'))

    expect(AUTH_MIGRATIONS[0]?.statements[0]).toContain('CHECK (id = 1)')
    expect(AUTH_MIGRATIONS[1]?.statements[0]).toContain('github_user_id NOT GLOB \'*[^0-9]*\'')
    expect(AUTH_MIGRATIONS[1]?.statements[0]).toContain('github_user_id NOT LIKE \'0%\'')
    expect(batch).toHaveBeenCalledTimes(2)
    expect(batch.mock.calls[0]?.[1]).toBe('immediate')
    expect(batch.mock.calls[0]?.[0].at(-1)).toMatchObject({ args: [1, '2026-07-15T00:00:00.000Z'] })
  })

  it('is idempotent when the migration is already applied', async () => {
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ version: 1 }] })
      .mockResolvedValueOnce({ rows: [{ version: 2 }] })
    const batch = vi.fn()
    await migrateAuth({ execute, batch } as unknown as Connection)
    expect(batch).not.toHaveBeenCalled()
  })
})
