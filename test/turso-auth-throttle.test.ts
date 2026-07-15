import { describe, expect, it, vi } from 'vitest'
import type { Connection } from '@tursodatabase/serverless'
import { TursoAuthThrottle } from '../server/infrastructure/turso-auth-throttle'

describe('TursoAuthThrottle', () => {
  it('atomically reserves an attempt and rejects a returned future block', async () => {
    const execute = vi.fn().mockResolvedValueOnce({ rows: [{ blocked_until: 2_000 }] })
    const throttle = new TursoAuthThrottle({ execute } as unknown as Connection)

    await expect(throttle.reserve('fingerprint', 1_000)).resolves.toBe(false)

    expect(execute.mock.calls[0]?.[0]).toContain('ON CONFLICT (fingerprint) DO UPDATE')
    expect(execute.mock.calls[0]?.[0]).toContain('RETURNING blocked_until')
    expect(execute.mock.calls[0]?.[1]).toEqual(['fingerprint', 1_000, 1_000, 1_000, 100, 1_000, 100, 1_000, 100, 1_900])
  })

  it('clears successful attempts and removes records older than 24 hours', async () => {
    const execute = vi.fn().mockResolvedValue({ rows: [] })
    const throttle = new TursoAuthThrottle({ execute } as unknown as Connection)
    await throttle.clear('fingerprint')
    await throttle.cleanup(100_000)
    expect(execute.mock.calls[0]).toEqual(['DELETE FROM auth_attempt WHERE fingerprint = ?', ['fingerprint']])
    expect(execute.mock.calls[1]).toEqual(['DELETE FROM auth_attempt WHERE updated_at < ?', [13_600]])
  })
})
