import { defineEventHandler } from 'h3'
import type { AuthSessionResponse } from '../../../shared/contracts/auth'
import { requireAuthMode } from '../../utils/auth'

export default defineEventHandler((event): AuthSessionResponse => ({
  authenticated: true,
  mode: requireAuthMode(event),
  principal: event.context.vaultPrincipal,
  email: event.context.vaultEmail
}))
