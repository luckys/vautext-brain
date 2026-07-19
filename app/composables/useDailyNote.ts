import type { NotesError } from './useNotes'
import { dailyNoteDefinition } from '~/utils/daily-note'
import { dateLocale } from '~/utils/localization'

export function useDailyNote() {
  const { notes, clearError, fetchNotes, createNote } = useNotes()
  const { locale } = useI18nLocale()
  const opening = useState('vault-daily-note-opening', () => false)

  async function openDailyNote(date = new Date()) {
    if (opening.value) return
    opening.value = true
    const input = dailyNoteDefinition(date, dateLocale(locale.value ?? 'en'))
    try {
      const existing = notes.value.find(note => note.path === input.path)
      const note = existing ?? await createNote(input)
      await navigateTo(`/notes/${note.id}`)
      return note
    } catch (cause) {
      if ((cause as NotesError).conflict) {
        await fetchNotes()
        const existing = notes.value.find(note => note.path === input.path)
        if (existing) {
          clearError()
          await navigateTo(`/notes/${existing.id}`)
          return existing
        }
      }
      throw cause
    } finally {
      opening.value = false
    }
  }

  return { opening: readonly(opening), openDailyNote }
}
