export type AuthMode = 'access' | 'turso'

export interface AuthConfigResponse {
  mode: AuthMode
  registrationOpen: boolean
}

export interface AuthSessionResponse {
  authenticated: true
  mode: AuthMode
  principal: 'owner' | 'agent'
  email?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest extends LoginRequest {
  passwordConfirmation: string
  bootstrapSecret: string
}
