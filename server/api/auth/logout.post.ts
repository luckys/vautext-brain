import { defineEventHandler, sendNoContent } from 'h3'
import { githubAuth, requireSameOrigin } from '../../utils/auth'
import { revokeOwnerSession } from '../../utils/auth-session'

export default defineEventHandler(async (event) => {
  const auth = githubAuth(event)
  requireSameOrigin(event, auth.appOrigin)
  await revokeOwnerSession(event, auth.store, auth.appOrigin.startsWith('https:'))
  return sendNoContent(event)
})
