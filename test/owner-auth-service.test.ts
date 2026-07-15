import { describe, expect, it, vi } from 'vitest'
import type { OwnerRecord, OwnerRepository } from '../server/domain/auth/owner-repository'
import type { PasswordHasher } from '../server/domain/auth/password'
import { InvalidBootstrapSecretError, InvalidCredentialsError, OwnerAuthService, RegistrationClosedError } from '../server/domain/auth/owner-auth-service'
import { InvalidRegistrationError } from '../server/domain/auth/credentials'

class FakeOwnerRepository implements OwnerRepository {
  owner: OwnerRecord | null = null
  allowCreate = true
  async findOwner() { return this.owner }
  async createInitialOwner(owner: OwnerRecord) {
    if (!this.allowCreate || this.owner) return false
    this.owner = owner
    return true
  }
}

function fakeHasher(): PasswordHasher {
  return {
    hash: vi.fn(async password => ({ algorithm: 'PBKDF2', digest: 'SHA-256', iterations: 1, keyLength: 16, salt: 'salt', hash: `hash:${password}` })),
    verify: vi.fn(async (password, digest) => digest.hash === `hash:${password}`)
  }
}

describe('OwnerAuthService', () => {
  it('requires the bootstrap secret before hashing and registers one normalized owner', async () => {
    const repository = new FakeOwnerRepository()
    const hasher = fakeHasher()
    const service = new OwnerAuthService(repository, hasher, 'bootstrap-secret', () => new Date('2026-07-15T00:00:00Z'))

    await expect(service.registerInitialOwner({ email: 'Owner@Example.COM', password: 'long enough password', bootstrapSecret: 'wrong' })).rejects.toBeInstanceOf(InvalidBootstrapSecretError)
    expect(hasher.hash).not.toHaveBeenCalled()

    const owner = await service.registerInitialOwner({ email: 'Owner@Example.COM', password: 'long enough password', bootstrapSecret: 'bootstrap-secret' })
    expect(owner).toMatchObject({ email: 'owner@example.com', createdAt: '2026-07-15T00:00:00.000Z' })
    await expect(service.registrationOpen()).resolves.toBe(false)
  })

  it('closes registration atomically when another request wins', async () => {
    const repository = new FakeOwnerRepository()
    repository.allowCreate = false
    const service = new OwnerAuthService(repository, fakeHasher(), 'bootstrap-secret')

    await expect(service.registerInitialOwner({ email: 'owner@example.com', password: 'long enough password', bootstrapSecret: 'bootstrap-secret' })).rejects.toBeInstanceOf(RegistrationClosedError)
  })

  it('rejects malformed emails and passwords outside the UTF-8 byte bounds before hashing', async () => {
    const repository = new FakeOwnerRepository()
    const hasher = fakeHasher()
    const service = new OwnerAuthService(repository, hasher, 'bootstrap-secret')

    await expect(service.registerInitialOwner({ email: 'not-an-email', password: 'long enough password', bootstrapSecret: 'bootstrap-secret' })).rejects.toBeInstanceOf(InvalidRegistrationError)
    await expect(service.registerInitialOwner({ email: 'owner@example.com', password: 'short', bootstrapSecret: 'bootstrap-secret' })).rejects.toBeInstanceOf(InvalidRegistrationError)
    await expect(service.registerInitialOwner({ email: 'owner@example.com', password: '界'.repeat(43), bootstrapSecret: 'bootstrap-secret' })).rejects.toBeInstanceOf(InvalidRegistrationError)
    expect(hasher.hash).not.toHaveBeenCalled()
  })

  it('authenticates only the configured owner with a generic failure', async () => {
    const repository = new FakeOwnerRepository()
    const service = new OwnerAuthService(repository, fakeHasher(), 'bootstrap-secret')
    await service.registerInitialOwner({ email: 'owner@example.com', password: 'correct password', bootstrapSecret: 'bootstrap-secret' })

    await expect(service.authenticateOwner('OWNER@example.com', 'correct password')).resolves.toMatchObject({ email: 'owner@example.com' })
    await expect(service.authenticateOwner('other@example.com', 'correct password')).rejects.toBeInstanceOf(InvalidCredentialsError)
    await expect(service.authenticateOwner('owner@example.com', 'wrong password')).rejects.toThrow('Invalid email or password')
    await expect(service.authenticateOwner('owner@example.com', 'x'.repeat(129))).rejects.toThrow('Invalid email or password')
  })
})
