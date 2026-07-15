import { connect } from '@tursodatabase/serverless'
import { migrateAuth } from '../server/infrastructure/auth-migrations'

const url = process.env.NUXT_TURSO_DATABASE_URL
const authToken = process.env.NUXT_TURSO_AUTH_TOKEN
if (!url || !authToken) throw new Error('NUXT_TURSO_DATABASE_URL and NUXT_TURSO_AUTH_TOKEN are required')

const client = connect({ url, authToken })
try {
  await migrateAuth(client)
  console.info('Auth database is up to date.')
} finally {
  await client.close()
}
