import type { PasswordDigest } from './owner-repository'

const encoder = new TextEncoder()
const DEFAULT_ITERATIONS = 600_000
const DEFAULT_KEY_LENGTH = 32
const MAX_ITERATIONS = 1_000_000
const MAX_KEY_LENGTH = 64
const SALT_LENGTH = 16

export interface PasswordHasher {
  hash(password: string): Promise<PasswordDigest>
  verify(password: string, digest: PasswordDigest): Promise<boolean>
}

export interface PasswordHasherOptions {
  iterations?: number
  keyLength?: number
}

function encodeBase64(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function decodeBase64(value: string) {
  const binary = atob(value)
  return Uint8Array.from(binary, character => character.charCodeAt(0))
}

async function derive(password: string, salt: Uint8Array, iterations: number, keyLength: number) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, keyLength * 8)
  return new Uint8Array(bits)
}

function equalBytes(left: Uint8Array, right: Uint8Array) {
  let difference = left.length ^ right.length
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index++) difference |= (left[index] ?? 0) ^ (right[index] ?? 0)
  return difference === 0
}

export function createPasswordHasher(options: PasswordHasherOptions = {}): PasswordHasher {
  const iterations = options.iterations ?? DEFAULT_ITERATIONS
  const keyLength = options.keyLength ?? DEFAULT_KEY_LENGTH
  if (!Number.isSafeInteger(iterations) || iterations < 1) throw new Error('Password iterations must be a positive integer')
  if (!Number.isSafeInteger(keyLength) || keyLength < 16) throw new Error('Password key length must be at least 16 bytes')

  return {
    async hash(password) {
      const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH))
      const hash = await derive(password, salt, iterations, keyLength)
      return { algorithm: 'PBKDF2', digest: 'SHA-256', iterations, keyLength, salt: encodeBase64(salt), hash: encodeBase64(hash) }
    },
    async verify(password, stored) {
      if (stored.algorithm !== 'PBKDF2' || stored.digest !== 'SHA-256') return false
      if (!Number.isSafeInteger(stored.iterations) || stored.iterations < 1 || stored.iterations > MAX_ITERATIONS) return false
      if (!Number.isSafeInteger(stored.keyLength) || stored.keyLength < 16 || stored.keyLength > MAX_KEY_LENGTH) return false
      try {
        const salt = decodeBase64(stored.salt)
        const expected = decodeBase64(stored.hash)
        if (salt.byteLength !== SALT_LENGTH || expected.byteLength !== stored.keyLength) return false
        const actual = await derive(password, salt, stored.iterations, stored.keyLength)
        return equalBytes(actual, expected)
      } catch {
        return false
      }
    }
  }
}
