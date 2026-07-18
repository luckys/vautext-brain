export interface OAuthTransaction {
  transactionHash: string
  stateHash: string
  verifier: string
  returnPath: string
  ipHash: string
  createdAt: number
  expiresAt: number
}

export interface GitHubIdentity { id: string, login: string }

export interface GitHubAuthStore {
  createTransaction(value: OAuthTransaction): Promise<void>
  consumeTransaction(transactionHash: string, stateHash: string, now: number): Promise<OAuthTransaction | null>
  reserve(ipHash: string, now: number): Promise<boolean>
  bindOwner(identity: GitHubIdentity, configuredOwnerId: string, now: number): Promise<boolean>
  createSession(tokenHash: string, ownerId: string, now: number, expiresAt: number): Promise<void>
  provisioningStatus(configuredOwnerId: string): Promise<'schema-missing' | 'unbound' | 'ready' | 'mismatch'>
  findSession(tokenHash: string, configuredOwnerId: string, now: number): Promise<'valid' | 'invalid' | 'owner-unbound' | 'owner-mismatch'>
  revokeSession(tokenHash: string, now: number): Promise<boolean>
  cleanup(now: number): Promise<void>
}
