export interface PasswordDigest {
  algorithm: 'PBKDF2'
  digest: 'SHA-256'
  iterations: number
  keyLength: number
  salt: string
  hash: string
}

export interface OwnerRecord {
  email: string
  password: PasswordDigest
  createdAt: string
}

export interface OwnerRepository {
  findOwner(): Promise<OwnerRecord | null>
  createInitialOwner(owner: OwnerRecord): Promise<boolean>
}
