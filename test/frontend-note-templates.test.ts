import { describe, expect, it } from 'vitest'
import { getNoteTemplate, noteTemplates } from '../app/utils/note-templates'

describe('note templates', () => {
  it('provides unique templates and safely rejects unknown identifiers', () => {
    expect(new Set(noteTemplates.map(template => template.id)).size).toBe(noteTemplates.length)
    expect(getNoteTemplate('meeting')).toMatchObject({ label: 'Meeting note', tags: ['meeting'] })
    expect(getNoteTemplate('../meeting')).toBeUndefined()
    expect(getNoteTemplate(['meeting'])).toBeUndefined()
  })
})
