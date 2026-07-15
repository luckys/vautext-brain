import type { OwnerRecord, OwnerRepository, PasswordDigest } from './owner-repository'
import type { PasswordHasher } from './password'
import { normalizeLoginCredentials, normalizeRegistrationEmail, validateRegistrationPassword } from './credentials'

const encoder = new TextEncoder()
const DUMMY_PASSWORD: PasswordDigest = {
  algorithm: 'PBKDF2',
  digest: 'SHA-256',
  iterations: 1,
  keyLength: 16,
  salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
  hash: 'AAAAAAAAAAAAAAAAAAAAAA=='
}

export class RegistrationClosedError extends Error {}
export class InvalidBootstrapSecretError extends Error {}
export class InvalidCredentialsError extends Error {}

export interface RegisterInitialOwnerInput {
  email: string
  password: string
  bootstrapSecret: string
}

export class OwnerAuthService {
  constructor(
    private readonly owners: OwnerRepository,
    private readonly passwords: PasswordHasher,
    private readonly expectedBootstrapSecret: string | undefined,
    private readonly now: () => Date = () => new Date()
  ) {}

  async registrationOpen() {
    return !await this.owners.findOwner()
  }

  async registerInitialOwner(input: RegisterInitialOwnerInput): Promise<OwnerRecord> {
    if (await this.owners.findOwner()) throw new RegistrationClosedError('Initial registration is closed')
    if (!this.expectedBootstrapSecret || !equalText(input.bootstrapSecret, this.expectedBootstrapSecret)) {
      throw new InvalidBootstrapSecretError('Invalid bootstrap secret')
    }

    const email = normalizeRegistrationEmail(input.email)
    const password = validateRegistrationPassword(input.password)

    const owner: OwnerRecord = {
      email,
      password: await this.passwords.hash(password),
      createdAt: this.now().toISOString()
    }
    if (!await this.owners.createInitialOwner(owner)) throw new RegistrationClosedError('Initial registration is closed')
    return owner
  }

  async authenticateOwner(email: string, password: string): Promise<OwnerRecord> {
    const owner = await this.owners.findOwner()
    const credentials = normalizeLoginCredentials(email, password)
    const valid = await this.passwords.verify(credentials?.password ?? 'invalid-password', owner?.password ?? DUMMY_PASSWORD)
    if (!owner || !credentials || owner.email !== credentials.email || !valid) throw new InvalidCredentialsError('Invalid email or password')
    return owner
  }
}

function equalText(left: string, right: string) {
  const leftBytes = encoder.encode(left)
  const rightBytes = encoder.encode(right)
  let difference = leftBytes.length ^ rightBytes.length
  const length = Math.max(leftBytes.length, rightBytes.length)
  for (let index = 0; index < length; index++) difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0)
  return difference === 0
}
