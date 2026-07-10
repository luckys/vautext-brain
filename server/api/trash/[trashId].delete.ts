import { defineEventHandler, getRouterParam, sendNoContent } from 'h3'
import { parseNoteId } from '../../domain/notes/note-validation'
import { handleNoteError, noteService, requiredEtag, requireVaultOwner } from '../../utils/notes'

export default defineEventHandler(async (event) => {
  try {
    requireVaultOwner(event)
    await noteService(event).purge(parseNoteId(getRouterParam(event, 'trashId')), requiredEtag(event))
    return sendNoContent(event)
  } catch (error) {
    handleNoteError(error)
  }
})
