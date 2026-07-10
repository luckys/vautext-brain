import { defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { parseNoteId } from '../../../domain/notes/note-validation'
import { handleNoteError, noteService, requiredEtag } from '../../../utils/notes'
import { invalidateSearchDocuments } from '../../../utils/search'

export default defineEventHandler(async (event) => {
  try {
    const note = await noteService(event).restore(parseNoteId(getRouterParam(event, 'trashId')), requiredEtag(event))
    invalidateSearchDocuments()
    setResponseHeader(event, 'etag', `"${note.etag}"`)
    return note
  } catch (error) {
    handleNoteError(error)
  }
})
