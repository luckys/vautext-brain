import { defineEventHandler } from 'h3'
import { noteService } from '../../utils/notes'

export default defineEventHandler(async event => noteService(event).listTrash())
