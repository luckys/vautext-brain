import * as v from 'valibot'
import { isCanonicalNotePath } from '../../../shared/utils/vault-path'

const title = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200))
const path = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(500), v.check(isCanonicalNotePath, 'A canonical relative Markdown path is required'))
const tags = v.pipe(v.array(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(50))), v.maxLength(50))
const content = v.pipe(v.string(), v.maxLength(1_000_000))

export const noteInputSchema = v.pipe(
  v.strictObject({ title, path, tags, content }),
  v.check(input => new TextEncoder().encode(JSON.stringify({ title: input.title, path: input.path, tags: input.tags })).byteLength <= 3_000, 'Note metadata is too large')
)
export const noteIdSchema = v.pipe(
  v.string(),
  v.uuid(),
  v.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, 'A UUID v7 identifier is required')
)

export function parseNoteInput(input: unknown) {
  return v.parse(noteInputSchema, input)
}

export function parseNoteId(input: unknown) {
  return v.parse(noteIdSchema, input)
}
