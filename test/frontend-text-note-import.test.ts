import { describe, expect, it } from 'vitest'
import { importNotePath, textImportFiles, toImportedNote } from '../app/utils/text-note-import'

describe('text note import', () => {
  it('converts supported text extensions to canonical Markdown paths', () => {
    expect(importNotePath('Research/Idea.TXT')).toBe('Research/Idea.md')
    expect(importNotePath('notes/draft.markdown')).toBe('notes/draft.md')
    expect(importNotePath('../secret.txt')).toBeUndefined()
    expect(importNotePath('notes//draft.txt')).toBeUndefined()
    expect(importNotePath('C:\\vault\\draft.txt')).toBeUndefined()
    expect(importNotePath('image.png')).toBeUndefined()
  })

  it('enforces the note path length boundary', () => {
    expect(importNotePath(`${'a'.repeat(497)}.txt`)).toHaveLength(500)
    expect(importNotePath(`${'a'.repeat(498)}.txt`)).toBeUndefined()
  })

  it('removes a selected folder root while preserving its internal tree', () => {
    const files = [
      { name: 'first.md', relativePath: 'My Vault/first.md' },
      { name: 'second.txt', relativePath: 'My Vault/topics/second.txt' },
      { name: 'image.png', relativePath: 'My Vault/image.png' }
    ]

    expect(textImportFiles(files, true).map(item => item.path)).toEqual([
      'first.md',
      'topics/second.md'
    ])
  })

  it('derives title and tags while preserving source text', () => {
    const source = '---\ntitle: "Imported note"\ntags:\n  - idea\n  - "#writing"\n---\n# Ignored\nBody\n'

    expect(toImportedNote('inbox/imported.md', source)).toEqual({
      title: 'Imported note',
      path: 'inbox/imported.md',
      tags: ['idea', 'writing'],
      content: source
    })
  })
})
