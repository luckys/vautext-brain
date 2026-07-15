import type { Connection } from '@tursodatabase/serverless'
import type { OwnerRecord, OwnerRepository } from '../domain/auth/owner-repository'

export class TursoOwnerRepository implements OwnerRepository {
  constructor(private readonly client: Connection) {}

  async findOwner(): Promise<OwnerRecord | null> {
    const result = await this.client.execute(`SELECT email, password_algorithm, password_digest, password_iterations,
      password_key_length, password_salt, password_hash, created_at FROM auth_owner WHERE id = 1`)
    const row = result.rows[0]
    return row ? toOwner(row) : null
  }

  async createInitialOwner(owner: OwnerRecord) {
    const result = await this.client.execute(
      `INSERT INTO auth_owner (id, email, password_algorithm, password_digest, password_iterations,
        password_key_length, password_salt, password_hash, created_at)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      [
        owner.email,
        owner.password.algorithm,
        owner.password.digest,
        owner.password.iterations,
        owner.password.keyLength,
        owner.password.salt,
        owner.password.hash,
        owner.createdAt
      ]
    )
    return result.rowsAffected === 1
  }
}

function toOwner(row: Record<string, unknown>): OwnerRecord {
  return {
    email: String(row.email),
    password: {
      algorithm: 'PBKDF2',
      digest: 'SHA-256',
      iterations: Number(row.password_iterations),
      keyLength: Number(row.password_key_length),
      salt: String(row.password_salt),
      hash: String(row.password_hash)
    },
    createdAt: String(row.created_at)
  }
}
