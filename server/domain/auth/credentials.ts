const encoder = new TextEncoder()
const MAX_EMAIL_BYTES = 254
const MIN_PASSWORD_BYTES = 12
const MAX_PASSWORD_BYTES = 128
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class InvalidRegistrationError extends Error {}

export function normalizeRegistrationEmail(value: string) {
  const email = value.trim().toLowerCase()
  if (!EMAIL_PATTERN.test(email) || encoder.encode(email).byteLength > MAX_EMAIL_BYTES) {
    throw new InvalidRegistrationError('Enter a valid email address')
  }
  return email
}

export function validateRegistrationPassword(value: string) {
  const length = encoder.encode(value).byteLength
  if (length < MIN_PASSWORD_BYTES || length > MAX_PASSWORD_BYTES) {
    throw new InvalidRegistrationError('Password must be between 12 and 128 bytes')
  }
  return value
}

export function normalizeLoginCredentials(emailValue: string, passwordValue: string) {
  try {
    return {
      email: normalizeRegistrationEmail(emailValue),
      password: validateRegistrationPassword(passwordValue)
    }
  } catch {
    return null
  }
}
