import { defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { parseNoteId } from '../../domain/notes/note-validation'
import { handleNoteError, noteService } from '../../utils/notes'

export default defineEventHandler(async (event) => {
  try {
    const note = await noteService(event).get(parseNoteId(getRouterParam(event, 'noteId')))
    setResponseHeader(event, 'etag', `"${note.etag}"`)
    return note
  } catch (error) {
    handleNoteError(error)
  }
})
