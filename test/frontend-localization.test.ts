import { describe, expect, it } from 'vitest'
import en from '../i18n/locales/en.json'
import es from '../i18n/locales/es.json'
import { createNoteSuggestionItems } from '../app/utils/note-editor-items'
import { createNoteTemplates } from '../app/utils/note-templates'

function keys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [prefix]
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
}

function translator(messages: Record<string, unknown>) {
  return (key: string) => key.split('.').reduce<unknown>((value, part) => (value as Record<string, unknown>)[part], messages) as string
}

describe('frontend localization', () => {
  it('keeps English and Spanish catalogs structurally aligned', () => {
    expect(keys(es).sort()).toEqual(keys(en).sort())
  })

  it('localizes generated editor and template content without translating canonical tags', () => {
    const translate = translator(es)
    expect(createNoteSuggestionItems(translate)[0]).toMatchObject({ label: 'Párrafo', description: 'Bloque de texto' })
    expect(createNoteTemplates(translate)[0]).toMatchObject({ label: 'Nota de reunión', tags: ['meeting'] })
    expect(createNoteTemplates(translate)[0]?.content).toContain('## Asistentes')
  })
})
