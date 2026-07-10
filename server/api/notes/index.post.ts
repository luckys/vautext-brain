import { defineEventHandler, readBody, setResponseHeader, setResponseStatus } from 'h3'
import { parseNoteInput } from '../../domain/notes/note-validation'
import { handleNoteError, noteService } from '../../utils/notes'
import { invalidateSearchDocuments } from '../../utils/search'

export default defineEventHandler(async (event) => {
  try {
    const note = await noteService(event).create(parseNoteInput(await readBody(event)))
    invalidateSearchDocuments()
    setResponseStatus(event, 201)
    setResponseHeader(event, 'etag', `"${note.etag}"`)
    return note
  } catch (error) {
    handleNoteError(error)
  }
})
