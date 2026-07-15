import { defineEventHandler, sendNoContent } from 'h3'
import { requireAuthMode, requireSameOrigin } from '../../utils/auth'
import { clearOwnerSession } from '../../utils/auth-session'

export default defineEventHandler((event) => {
  if (requireAuthMode(event) === 'turso') requireSameOrigin(event)
  clearOwnerSession(event)
  return sendNoContent(event)
})
