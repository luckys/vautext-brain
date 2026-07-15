import { describe, expect, it } from 'vitest'
import { parseLogin, parseRegistration } from '../server/domain/auth/auth-validation'

describe('auth request validation', () => {
  it('parses strict login and matching registration payloads', () => {
    expect(parseLogin({ email: ' owner@example.com ', password: 'a secure password' })).toEqual({ email: 'owner@example.com', password: 'a secure password' })
    expect(parseRegistration({ email: 'owner@example.com', password: 'a secure password', passwordConfirmation: 'a secure password', bootstrapSecret: 'setup' })).toMatchObject({ email: 'owner@example.com' })
  })

  it('rejects unknown fields and mismatched confirmation', () => {
    expect(() => parseLogin({ email: 'owner@example.com', password: 'a secure password', role: 'admin' })).toThrow()
    expect(() => parseRegistration({ email: 'owner@example.com', password: 'a secure password', passwordConfirmation: 'different password', bootstrapSecret: 'setup' })).toThrow('Passwords do not match')
  })
})
