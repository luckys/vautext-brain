import { describe, expect, it } from 'vitest'
import { createNoteTemplates, getNoteTemplate } from '../app/utils/note-templates'

const messages: Record<string, string> = {
  'templates.meetingLabel': 'Meeting note',
  'templates.meetingDescription': 'Attendees',
  'templates.meetingContent': '## Attendees',
  'templates.projectLabel': 'Project brief',
  'templates.projectDescription': 'Outcome',
  'templates.projectContent': '## Outcome',
  'templates.literatureLabel': 'Literature note',
  'templates.literatureDescription': 'Source',
  'templates.literatureContent': '## Source'
}
const translate = (key: string) => messages[key] ?? key

describe('note templates', () => {
  it('provides unique templates and safely rejects unknown identifiers', () => {
    const templates = createNoteTemplates(translate)
    expect(new Set(templates.map(template => template.id)).size).toBe(templates.length)
    expect(getNoteTemplate('meeting', translate)).toMatchObject({ label: 'Meeting note', tags: ['meeting'] })
    expect(getNoteTemplate('../meeting', translate)).toBeUndefined()
    expect(getNoteTemplate(['meeting'], translate)).toBeUndefined()
  })
})
