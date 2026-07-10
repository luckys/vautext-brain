import { defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { parseNoteId } from '../../domain/notes/note-validation'
import { handleNoteError, noteService, requiredEtag } from '../../utils/notes'
import { invalidateSearchDocuments } from '../../utils/search'

export default defineEventHandler(async (event) => {
  try {
    const trashed = await noteService(event).delete(parseNoteId(getRouterParam(event, 'noteId')), requiredEtag(event))
    invalidateSearchDocuments()
    setResponseHeader(event, 'etag', `"${trashed.etag}"`)
    return trashed
  } catch (error) {
    handleNoteError(error)
  }
})
