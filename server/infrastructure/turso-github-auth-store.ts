import type { Connection } from '@tursodatabase/serverless'
import type { GitHubAuthStore, GitHubIdentity, OAuthTransaction } from '../domain/auth/github-auth'

export class TursoGitHubAuthStore implements GitHubAuthStore {
  constructor(private readonly client: Connection) {}

  async createTransaction(value: OAuthTransaction) {
    await this.client.execute(`INSERT INTO auth_oauth_transaction
      (transaction_hash,state_hash,pkce_verifier,return_path,ip_hash,created_at,expires_at)
      VALUES (?,?,?,?,?,?,?)`, [value.transactionHash, value.stateHash, value.verifier, value.returnPath, value.ipHash, value.createdAt, value.expiresAt])
  }

  async consumeTransaction(transactionHash: string, stateHash: string, now: number) {
    const result = await this.client.execute(`UPDATE auth_oauth_transaction SET consumed_at = ?
      WHERE transaction_hash = ? AND state_hash = ? AND consumed_at IS NULL AND expires_at >= ?
      RETURNING transaction_hash,state_hash,pkce_verifier,return_path,ip_hash,created_at,expires_at`,
    [now, transactionHash, stateHash, now])
    const row = result.rows[0]
    return row
      ? {
          transactionHash: String(row.transaction_hash), stateHash: String(row.state_hash), verifier: String(row.pkce_verifier),
          returnPath: String(row.return_path), ipHash: String(row.ip_hash), createdAt: Number(row.created_at), expiresAt: Number(row.expires_at)
        }
      : null
  }

  async reserve(ipHash: string, now: number) {
    const result = await this.client.execute(`INSERT INTO auth_oauth_throttle (ip_hash,attempts,window_started,blocked_until,updated_at)
      VALUES (?,1,?,0,?) ON CONFLICT(ip_hash) DO UPDATE SET
      attempts = CASE WHEN ?-window_started >= 900 THEN 1 ELSE attempts+1 END,
      window_started = CASE WHEN ?-window_started >= 900 THEN ? ELSE window_started END,
      blocked_until = CASE WHEN ?-window_started < 900 AND attempts >= 9 THEN ?+900 ELSE 0 END,
      updated_at = ? WHERE auth_oauth_throttle.blocked_until <= ?
      RETURNING attempts,blocked_until`, [ipHash, now, now, now, now, now, now, now, now, now])
    const row = result.rows[0]
    return Boolean(row) && Number(row.blocked_until) <= now && Number(row.attempts) <= 10
  }

  async bindOwner(identity: GitHubIdentity, configuredOwnerId: string, now: number) {
    if (identity.id !== configuredOwnerId) return false
    await this.client.execute(`INSERT INTO auth_github_owner(singleton,github_user_id,login,created_at) VALUES(1,?,?,?)
      ON CONFLICT(singleton) DO UPDATE SET login=excluded.login WHERE auth_github_owner.github_user_id=excluded.github_user_id`, [identity.id, identity.login, now])
    const owner = await this.client.execute('SELECT github_user_id FROM auth_github_owner WHERE singleton=1')
    return String(owner.rows[0]?.github_user_id || '') === configuredOwnerId
  }

  async createSession(tokenHash: string, ownerId: string, now: number, expiresAt: number) {
    await this.client.execute('INSERT INTO auth_github_session(token_hash,github_user_id,created_at,expires_at) VALUES(?,?,?,?)', [tokenHash, ownerId, now, expiresAt])
  }

  async provisioningStatus(configuredOwnerId: string) {
    const schema = await this.client.execute(`SELECT count(*) AS table_count FROM sqlite_master
      WHERE type='table' AND name IN ('auth_github_owner','auth_oauth_transaction','auth_github_session','auth_oauth_throttle')`)
    if (Number(schema.rows[0]?.table_count) !== 4) return 'schema-missing'
    const result = await this.client.execute('SELECT github_user_id FROM auth_github_owner WHERE singleton=1')
    if (!result.rows[0]) return 'unbound'
    return String(result.rows[0].github_user_id) === configuredOwnerId ? 'ready' : 'mismatch'
  }

  async findSession(tokenHash: string, configuredOwnerId: string, now: number) {
    const result = await this.client.execute(`SELECT s.github_user_id AS session_owner_id, o.github_user_id AS bound_owner_id
      FROM auth_github_session s LEFT JOIN auth_github_owner o ON o.singleton=1
      WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?`, [tokenHash, now])
    const row = result.rows[0]
    if (!row) return 'invalid'
    if (!row.bound_owner_id) return 'owner-unbound'
    if (String(row.bound_owner_id) !== configuredOwnerId || String(row.session_owner_id) !== configuredOwnerId) return 'owner-mismatch'
    return 'valid'
  }

  async revokeSession(tokenHash: string, now: number) {
    const result = await this.client.execute('UPDATE auth_github_session SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL RETURNING token_hash', [now, tokenHash])
    return result.rows.length === 1
  }

  async cleanup(now: number) {
    await this.client.batch([
      { sql: 'DELETE FROM auth_oauth_transaction WHERE expires_at < ?', args: [now] },
      { sql: 'DELETE FROM auth_github_session WHERE expires_at < ? OR revoked_at IS NOT NULL', args: [now] },
      { sql: 'DELETE FROM auth_oauth_throttle WHERE updated_at < ?', args: [now - 86400] }
    ], 'immediate')
  }
}
