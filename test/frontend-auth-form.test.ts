import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { loginAuthFormSchema, registrationAuthFormSchema } from '../app/utils/auth-form'
import { safeAuthRedirect } from '../app/utils/auth-redirect'

describe('auth forms', () => {
  it('accepts a login state containing only active fields', () => {
    expect(v.parse(loginAuthFormSchema, { email: ' owner@example.com ', password: 'a secure password' })).toEqual({ email: 'owner@example.com', password: 'a secure password' })
  })

  it('attaches password mismatch to confirmation', () => {
    const result = v.safeParse(registrationAuthFormSchema, {
      email: 'owner@example.com',
      password: 'a secure password',
      passwordConfirmation: 'another password',
      bootstrapSecret: 'setup'
    })
    expect(result.success).toBe(false)
    expect(result.issues?.[0]?.path?.[0]?.key).toBe('passwordConfirmation')
  })

  it('allows only canonical same-origin redirect paths', () => {
    expect(safeAuthRedirect('/notes/123?mode=edit#top')).toBe('/notes/123?mode=edit#top')
    expect(safeAuthRedirect('//evil.example')).toBe('/')
    expect(safeAuthRedirect('/\\evil.example')).toBe('/')
    expect(safeAuthRedirect('https://evil.example')).toBe('/')
  })
})
