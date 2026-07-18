import type { BatchStatement, Connection } from '@tursodatabase/serverless'

export const AUTH_MIGRATIONS: ReadonlyArray<{ version: number, statements: BatchStatement[] }> = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS auth_owner (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        email TEXT NOT NULL UNIQUE CHECK (email = lower(email) AND email = trim(email) AND length(email) <= 254),
        password_algorithm TEXT NOT NULL CHECK (password_algorithm = 'PBKDF2'),
        password_digest TEXT NOT NULL CHECK (password_digest = 'SHA-256'),
        password_iterations INTEGER NOT NULL CHECK (password_iterations > 0),
        password_key_length INTEGER NOT NULL CHECK (password_key_length >= 16),
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS auth_attempt (
        fingerprint TEXT PRIMARY KEY,
        failures INTEGER NOT NULL CHECK (failures >= 0),
        window_started INTEGER NOT NULL,
        blocked_until INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`
    ]
  },
  {
    version: 2,
    statements: [
      `CREATE TABLE IF NOT EXISTS auth_github_owner (
        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
        github_user_id TEXT NOT NULL UNIQUE CHECK (length(github_user_id) > 0 AND github_user_id NOT LIKE '0%' AND github_user_id NOT GLOB '*[^0-9]*'),
        login TEXT NOT NULL CHECK (length(login) BETWEEN 1 AND 255),
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS auth_oauth_transaction (
        transaction_hash TEXT PRIMARY KEY CHECK (length(transaction_hash) = 64),
        state_hash TEXT NOT NULL UNIQUE CHECK (length(state_hash) = 64),
        pkce_verifier TEXT NOT NULL,
        return_path TEXT NOT NULL,
        ip_hash TEXT NOT NULL CHECK (length(ip_hash) = 64),
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
        consumed_at INTEGER
      )`,
      'CREATE INDEX IF NOT EXISTS auth_oauth_transaction_expiry ON auth_oauth_transaction(expires_at)',
      `CREATE TABLE IF NOT EXISTS auth_github_session (
        token_hash TEXT PRIMARY KEY CHECK (length(token_hash) = 64),
        github_user_id TEXT NOT NULL CHECK (length(github_user_id) > 0 AND github_user_id NOT LIKE '0%' AND github_user_id NOT GLOB '*[^0-9]*'),
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
        revoked_at INTEGER
      )`,
      'CREATE INDEX IF NOT EXISTS auth_github_session_expiry ON auth_github_session(expires_at)',
      `CREATE TABLE IF NOT EXISTS auth_oauth_throttle (
        ip_hash TEXT PRIMARY KEY CHECK (length(ip_hash) = 64),
        attempts INTEGER NOT NULL,
        window_started INTEGER NOT NULL,
        blocked_until INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`
    ]
  }
]

export async function migrateAuth(client: Connection, now = () => new Date()) {
  await client.execute(`CREATE TABLE IF NOT EXISTS auth_schema_migration (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`)

  for (const migration of AUTH_MIGRATIONS) {
    const applied = await client.execute('SELECT version FROM auth_schema_migration WHERE version = ?', [migration.version])
    if (applied.rows.length) continue
    await client.batch([
      ...migration.statements,
      { sql: 'INSERT OR IGNORE INTO auth_schema_migration (version, applied_at) VALUES (?, ?)', args: [migration.version, now().toISOString()] }
    ], 'immediate')
  }
}
