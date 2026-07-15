import { createError, defineEventHandler } from 'h3'
import type { AuthConfigResponse } from '../../../shared/contracts/auth'
import { requireAuthMode, tursoAuth } from '../../utils/auth'

export default defineEventHandler(async (event): Promise<AuthConfigResponse> => {
  const mode = requireAuthMode(event)
  if (mode === 'access') return { mode, registrationOpen: false }
  try {
    return { mode, registrationOpen: !await tursoAuth(event).owners.findOwner() }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode) throw error
    throw createError({ statusCode: 503, message: 'Auth database is unavailable or not migrated' })
  }
})
