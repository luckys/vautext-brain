import type { Connection } from '@tursodatabase/serverless'
import type { AuthThrottle } from '../domain/auth/auth-throttle'

const WINDOW_SECONDS = 15 * 60
const RETENTION_SECONDS = 24 * 60 * 60

export class TursoAuthThrottle implements AuthThrottle {
  constructor(private readonly client: Connection) {}

  async reserve(fingerprint: string, now: number) {
    const cutoff = now - WINDOW_SECONDS
    const blockedUntil = now + WINDOW_SECONDS
    const result = await this.client.execute(
      `INSERT INTO auth_attempt (fingerprint, failures, window_started, blocked_until, updated_at)
       VALUES (?, 1, ?, 0, ?)
       ON CONFLICT (fingerprint) DO UPDATE SET
         failures = CASE
           WHEN auth_attempt.blocked_until > ? THEN auth_attempt.failures
           WHEN auth_attempt.window_started <= ? THEN 1
           ELSE auth_attempt.failures + 1
         END,
         window_started = CASE WHEN auth_attempt.blocked_until <= ? AND auth_attempt.window_started <= ? THEN excluded.window_started ELSE auth_attempt.window_started END,
         blocked_until = CASE
           WHEN auth_attempt.blocked_until > ? THEN auth_attempt.blocked_until
           WHEN auth_attempt.window_started <= ? THEN 0
           WHEN auth_attempt.failures >= 5 THEN ?
           ELSE auth_attempt.blocked_until
         END,
         updated_at = excluded.updated_at
       RETURNING blocked_until`,
      [fingerprint, now, now, now, cutoff, now, cutoff, now, cutoff, blockedUntil]
    )
    return Number(result.rows[0]?.blocked_until ?? 0) <= now
  }

  async clear(fingerprint: string) {
    await this.client.execute('DELETE FROM auth_attempt WHERE fingerprint = ?', [fingerprint])
  }

  async cleanup(now: number) {
    await this.client.execute('DELETE FROM auth_attempt WHERE updated_at < ?', [now - RETENTION_SECONDS])
  }
}
