export type AuthMode = 'github'

export interface AuthConfigResponse {
  mode: AuthMode
  authorizeUrl: string
}

export interface AuthSessionResponse {
  authenticated: true
  mode: AuthMode
  principal: 'owner'
  githubOwnerId?: string
}
