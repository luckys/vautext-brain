import * as v from 'valibot'

const email = v.pipe(v.string(), v.trim(), v.minLength(3), v.maxLength(254))
const password = v.pipe(v.string(), v.minLength(1), v.maxLength(128))

export const loginSchema = v.strictObject({ email, password })
export const registerSchema = v.pipe(
  v.strictObject({
    email,
    password,
    passwordConfirmation: password,
    bootstrapSecret: v.pipe(v.string(), v.minLength(1), v.maxLength(512))
  }),
  v.check(input => input.password === input.passwordConfirmation, 'Passwords do not match')
)

export function parseLogin(input: unknown) {
  return v.parse(loginSchema, input)
}

export function parseRegistration(input: unknown) {
  return v.parse(registerSchema, input)
}
