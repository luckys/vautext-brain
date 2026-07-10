import { defineEventHandler, getRouterParam, sendNoContent } from 'h3'
import { parseNoteId } from '../../domain/notes/note-validation'
import { handleNoteError, noteService, requiredEtag } from '../../utils/notes'
import { invalidateSearchDocuments } from '../../utils/search'

export default defineEventHandler(async (event) => {
  try {
    await noteService(event).delete(parseNoteId(getRouterParam(event, 'noteId')), requiredEtag(event))
    invalidateSearchDocuments()
    return sendNoContent(event)
  } catch (error) {
    handleNoteError(error)
  }
})
