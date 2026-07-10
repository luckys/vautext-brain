import { createError, defineEventHandler, getQuery } from 'h3'
import { searchNotes } from '../utils/search'

export default defineEventHandler(async (event) => {
  const query = String(getQuery(event).q ?? '').trim()
  if (query.length < 2) return []
  if (query.length > 100) throw createError({ statusCode: 400, message: 'Search query is too long' })
  return searchNotes(event, query)
})
