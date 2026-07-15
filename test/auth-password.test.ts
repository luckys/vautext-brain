import { describe, expect, it } from 'vitest'
import { createPasswordHasher } from '../server/domain/auth/password'

describe('password hashing', () => {
  it('hashes with unique salts and verifies without storing plaintext', async () => {
    const hasher = createPasswordHasher({ iterations: 10, keyLength: 16 })
    const first = await hasher.hash('correct horse battery staple')
    const second = await hasher.hash('correct horse battery staple')

    expect(first.hash).not.toBe(second.hash)
    expect(first.salt).not.toBe(second.salt)
    await expect(hasher.verify('correct horse battery staple', first)).resolves.toBe(true)
    await expect(hasher.verify('wrong password', first)).resolves.toBe(false)
  })

  it('rejects unsupported or malformed stored parameters', async () => {
    const hasher = createPasswordHasher({ iterations: 10, keyLength: 16 })
    const digest = await hasher.hash('a secure password')

    await expect(hasher.verify('a secure password', { ...digest, iterations: 0 })).resolves.toBe(false)
    await expect(hasher.verify('a secure password', { ...digest, iterations: 1_000_001 })).resolves.toBe(false)
    await expect(hasher.verify('a secure password', { ...digest, keyLength: 65 })).resolves.toBe(false)
    await expect(hasher.verify('a secure password', { ...digest, salt: 'AA==' })).resolves.toBe(false)
    await expect(hasher.verify('a secure password', { ...digest, hash: 'AA==' })).resolves.toBe(false)
    await expect(hasher.verify('a secure password', { ...digest, salt: 'not base64!' })).resolves.toBe(false)
  })
})
