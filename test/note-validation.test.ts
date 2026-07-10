import { describe, expect, it } from 'vitest'
import { parseNoteId, parseNoteInput } from '../server/domain/notes/note-validation'

describe('note validation', () => {
  it('trims titles while preserving Markdown exactly', () => {
    expect(parseNoteInput({ title: '  Title  ', path: '  ideas/title.md  ', tags: [' idea '], content: '  # source\n' })).toEqual({
      title: 'Title',
      path: 'ideas/title.md',
      tags: ['idea'],
      content: '  # source\n'
    })
  })

  it('rejects unknown properties and non-UUID identifiers', () => {
    expect(() => parseNoteInput({ title: 'Title', path: 'title.md', tags: [], content: '', owner: 'other' })).toThrow()
    expect(() => parseNoteId('../secret')).toThrow()
    expect(() => parseNoteId('550e8400-e29b-41d4-a716-446655440000')).toThrow('UUID v7')
  })

  it('rejects metadata that cannot fit safely in R2 custom metadata', () => {
    expect(() => parseNoteInput({ title: 'Title', path: `${'x'.repeat(497)}.md`, tags: Array.from({ length: 50 }, () => '界'.repeat(50)), content: '' })).toThrow('metadata is too large')
  })

  it.each([
    '/absolute.md',
    '../secret.md',
    'notes/../secret.md',
    'notes\\secret.md',
    'notes//secret.md',
    'notes/secret.txt',
    'C:/secret.md',
    'notes/\u0000secret.md'
  ])('rejects non-canonical vault path %s', (path) => {
    expect(() => parseNoteInput({ title: 'Title', path, tags: [], content: '' })).toThrow()
  })
})
