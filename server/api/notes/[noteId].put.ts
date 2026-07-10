import { defineEventHandler, getRouterParam, readBody, setResponseHeader } from 'h3'
import { parseNoteId, parseNoteInput } from '../../domain/notes/note-validation'
import { handleNoteError, noteService, requiredEtag } from '../../utils/notes'
import { invalidateSearchDocuments } from '../../utils/search'

export default defineEventHandler(async (event) => {
  try {
    const note = await noteService(event).update(
      parseNoteId(getRouterParam(event, 'noteId')),
      parseNoteInput(await readBody(event)),
      requiredEtag(event)
    )
    invalidateSearchDocuments()
    setResponseHeader(event, 'etag', `"${note.etag}"`)
    return note
  } catch (error) {
    handleNoteError(error)
  }
})
