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
      { sql: 'INSERT INTO auth_schema_migration (version, applied_at) VALUES (?, ?)', args: [migration.version, now().toISOString()] }
    ], 'immediate')
  }
}
