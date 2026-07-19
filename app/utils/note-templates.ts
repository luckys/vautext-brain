import type { Translator } from './localization'

export interface NoteTemplate {
  id: string
  label: string
  description: string
  icon: string
  tags: string[]
  content: string
}

export const createNoteTemplates = (translate: Translator): readonly NoteTemplate[] => [
  {
    id: 'meeting',
    label: translate('templates.meetingLabel'),
    description: translate('templates.meetingDescription'),
    icon: 'i-lucide-users',
    tags: ['meeting'],
    content: translate('templates.meetingContent')
  },
  {
    id: 'project-brief',
    label: translate('templates.projectLabel'),
    description: translate('templates.projectDescription'),
    icon: 'i-lucide-briefcase-business',
    tags: ['project'],
    content: translate('templates.projectContent')
  },
  {
    id: 'literature',
    label: translate('templates.literatureLabel'),
    description: translate('templates.literatureDescription'),
    icon: 'i-lucide-book-open-text',
    tags: ['reading'],
    content: translate('templates.literatureContent')
  }
]

export function getNoteTemplate(id: unknown, translate: Translator) {
  return typeof id === 'string' ? createNoteTemplates(translate).find(template => template.id === id) : undefined
}
