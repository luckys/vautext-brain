import { defineEventHandler } from 'h3'
import type { AuthSessionResponse } from '../../../shared/contracts/auth'

export default defineEventHandler((event): AuthSessionResponse => ({
  authenticated: true,
  mode: 'github',
  principal: event.context.vaultPrincipal,
  githubOwnerId: event.context.githubOwnerId
}))
