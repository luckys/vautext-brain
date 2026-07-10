import { createError, getRequestHeader, type H3Event } from 'h3'
import type { R2Bucket } from '@cloudflare/workers-types'
import * as v from 'valibot'
import { NoteConflictError, NoteNotFoundError, NoteService } from '../domain/notes/note-service'
import { R2NoteRepository } from '../infrastructure/r2-note-repository'

interface CloudflareContext { env?: { NOTES_BUCKET?: R2Bucket } }

export function noteService(event: H3Event) {
  const bucket = (event.context.cloudflare as CloudflareContext | undefined)?.env?.NOTES_BUCKET
  if (!bucket) throw createError({ statusCode: 503, message: 'Note storage is unavailable' })
  return new NoteService(new R2NoteRepository(bucket))
}

export function requiredEtag(event: H3Event) {
  const value = getRequestHeader(event, 'if-match')?.trim()
  if (!value) throw createError({ statusCode: 428, message: 'If-Match header is required' })
  if (value === '*') throw createError({ statusCode: 400, message: 'A specific note ETag is required' })
  return value.replace(/^W\//, '').replace(/^"|"$/g, '')
}

export function requireVaultOwner(event: H3Event) {
  if (event.context.vaultPrincipal !== 'owner') throw createError({ statusCode: 403, message: 'Only the vault owner can permanently delete notes' })
}

export function handleNoteError(error: unknown): never {
  if (error instanceof NoteNotFoundError) throw createError({ statusCode: 404, message: error.message })
  if (error instanceof NoteConflictError) throw createError({ statusCode: 409, message: error.message })
  if (v.isValiError(error)) throw createError({ statusCode: 400, message: 'Invalid note input' })
  throw error
}
