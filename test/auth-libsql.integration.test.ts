import { createClient, type Client, type InStatement } from '@libsql/client'
import type { BatchStatement, Connection } from '@tursodatabase/serverless'
import { rm } from 'node:fs/promises'
import { afterEach, describe, expect, it } from 'vitest'
import { AUTH_MIGRATIONS, migrateAuth } from '../server/infrastructure/auth-migrations'
import { TursoGitHubAuthStore } from '../server/infrastructure/turso-github-auth-store'

const clients: Client[] = []
const databaseFiles: string[] = []

function database(url = ':memory:') {
  const client = createClient({ url })
  clients.push(client)
  const connection = {
    execute: (sql: string, args?: unknown[]) => client.execute({ sql, args: args as InStatement['args'] }),
    batch: (statements: BatchStatement[]) => client.batch(statements.map(statement => typeof statement === 'string' ? statement : { sql: statement.sql, args: statement.args as InStatement['args'] }), 'write')
  }
  return { client, connection: connection as unknown as Connection }
}

afterEach(async () => {
  for (const client of clients.splice(0)) client.close()
  await Promise.all(databaseFiles.splice(0).map(path => rm(path, { force: true })))
})

async function tableNames(client: Client) {
  const result = await client.execute('SELECT name FROM sqlite_master WHERE type=\'table\' AND name LIKE \'auth_%\' ORDER BY name')
  return result.rows.map(row => String(row.name))
}

describe('auth migrations on executable libSQL', () => {
  it('installs v1 and v2 on a fresh database and is idempotent', async () => {
    const { client, connection } = database()
    await migrateAuth(connection)
    expect(await tableNames(client)).toEqual(expect.arrayContaining(['auth_owner', 'auth_github_owner', 'auth_oauth_transaction', 'auth_github_session']))
    await migrateAuth(connection)
    const versions = await client.execute('SELECT version FROM auth_schema_migration ORDER BY version')
    expect(versions.rows.map(row => Number(row.version))).toEqual([1, 2])
  })

  it('upgrades a seeded v1 database without changing its rollback tables', async () => {
    const { client, connection } = database()
    await client.execute('CREATE TABLE auth_schema_migration (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)')
    for (const statement of AUTH_MIGRATIONS[0]!.statements) await client.execute(statement as string)
    await client.execute('INSERT INTO auth_schema_migration VALUES (1, \'seeded\')')
    await client.execute('INSERT INTO auth_owner VALUES (1,\'owner@example.com\',\'PBKDF2\',\'SHA-256\',1,16,\'salt\',\'hash\',\'now\')')
    await migrateAuth(connection)
    expect((await client.execute('SELECT email FROM auth_owner')).rows[0]?.email).toBe('owner@example.com')
    expect((await client.execute('SELECT version FROM auth_schema_migration ORDER BY version')).rows.map(row => Number(row.version))).toEqual([1, 2])
  })

  it('allows concurrent migration attempts safely', async () => {
    const path = `/tmp/vautext-auth-${crypto.randomUUID()}.db`
    databaseFiles.push(path)
    const first = database(`file:${path}`)
    const second = database(`file:${path}`)
    await Promise.all([migrateAuth(first.connection), migrateAuth(second.connection), migrateAuth(first.connection)])
    const client = first.client
    expect((await client.execute('SELECT version, count(*) AS count FROM auth_schema_migration GROUP BY version')).rows).toHaveLength(2)
  })

  it('enforces canonical owner IDs and the singleton owner', async () => {
    const { client, connection } = database()
    await migrateAuth(connection)
    await expect(client.execute('INSERT INTO auth_github_owner VALUES (1,\'1\',\'owner\',1)')).resolves.toBeDefined()
    await expect(client.execute('INSERT INTO auth_github_owner VALUES (2,\'2\',\'other\',1)')).rejects.toThrow()
    await client.execute('DELETE FROM auth_github_owner')
    for (const invalid of ['01', 'abc', '1x', '-1', '']) {
      await expect(client.execute({ sql: 'INSERT INTO auth_github_owner VALUES (1,?,?,1)', args: [invalid, 'owner'] })).rejects.toThrow()
    }
  })

  it('atomically gives exactly one concurrent transaction claimant the row', async () => {
    const { connection } = database()
    await migrateAuth(connection)
    const store = new TursoGitHubAuthStore(connection)
    await store.createTransaction({ transactionHash: 'a'.repeat(64), stateHash: 'b'.repeat(64), verifier: 'verifier', returnPath: '/', ipHash: 'c'.repeat(64), createdAt: 1, expiresAt: 100 })
    const claims = await Promise.all(Array.from({ length: 8 }, () => store.consumeTransaction('a'.repeat(64), 'b'.repeat(64), 2)))
    expect(claims.filter(Boolean)).toHaveLength(1)
  })
})
