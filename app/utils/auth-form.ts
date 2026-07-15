import * as v from 'valibot'

const encoder = new TextEncoder()
const password = v.pipe(
  v.string(),
  v.check(value => encoder.encode(value).byteLength >= 12, 'Use at least 12 bytes'),
  v.check(value => encoder.encode(value).byteLength <= 128, 'Use at most 128 bytes')
)

export const loginAuthFormSchema = v.strictObject({
  email: v.pipe(v.string(), v.trim(), v.email('Enter a valid email')),
  password
})

export const registrationAuthFormSchema = v.pipe(
  v.strictObject({
    email: v.pipe(v.string(), v.trim(), v.email('Enter a valid email')),
    password,
    passwordConfirmation: password,
    bootstrapSecret: v.pipe(v.string(), v.minLength(1, 'Enter the deployment bootstrap secret'))
  }),
  v.forward(
    v.partialCheck(
      [['password'], ['passwordConfirmation']],
      input => input.password === input.passwordConfirmation,
      'Passwords do not match'
    ),
    ['passwordConfirmation']
  )
)
