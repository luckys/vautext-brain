export interface NoteTemplate {
  id: string
  label: string
  description: string
  icon: string
  tags: string[]
  content: string
}

export const noteTemplates: readonly NoteTemplate[] = [
  {
    id: 'meeting',
    label: 'Meeting note',
    description: 'Attendees, agenda, notes, and action items',
    icon: 'i-lucide-users',
    tags: ['meeting'],
    content: '## Attendees\n\n- \n\n## Agenda\n\n- \n\n## Notes\n\n\n## Action items\n\n- [ ] '
  },
  {
    id: 'project-brief',
    label: 'Project brief',
    description: 'Outcome, context, scope, and next steps',
    icon: 'i-lucide-briefcase-business',
    tags: ['project'],
    content: '## Outcome\n\n\n## Context\n\n\n## Scope\n\n### In scope\n\n- \n\n### Out of scope\n\n- \n\n## Next steps\n\n- [ ] '
  },
  {
    id: 'literature',
    label: 'Literature note',
    description: 'Source, summary, ideas, and quotations',
    icon: 'i-lucide-book-open-text',
    tags: ['reading'],
    content: '## Source\n\n\n## Summary\n\n\n## Key ideas\n\n- \n\n## Quotations\n\n> \n\n## Connections\n\n- [[]]'
  }
]

export function getNoteTemplate(id: unknown) {
  return typeof id === 'string' ? noteTemplates.find(template => template.id === id) : undefined
}
