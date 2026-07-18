import { defineEventHandler } from 'h3'
import type { AuthConfigResponse } from '../../../shared/contracts/auth'
import { githubAuth } from '../../utils/auth'
import { useRuntimeConfig } from 'nitropack/runtime'

export default defineEventHandler(async (event): Promise<AuthConfigResponse> => {
  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.unauthenticatedTestMode === true) return { mode: 'github', authorizeUrl: '/api/auth/github/authorize' }
  githubAuth(event)
  return { mode: 'github', authorizeUrl: '/api/auth/github/authorize' }
})
