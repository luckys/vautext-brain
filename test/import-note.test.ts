import { describe, expect, it } from 'vitest'
import { safeVaultUrl, toNoteInput } from '../scripts/import-note'

describe('Obsidian note import', () => {
  it('keeps Markdown intact while deriving frontmatter metadata', () => {
    const source = '---\ntitle: Domain Events\ntags: [ddd, architecture]\n---\n# Ignored heading\nBody\n'

    expect(toNoteInput('ddd\\domain-events.md', source)).toEqual({
      title: 'Domain Events',
      path: 'ddd/domain-events.md',
      tags: ['ddd', 'architecture'],
      content: source
    })
  })

  it('falls back to the first heading and normalizes Obsidian tags', () => {
    expect(toNoteInput('notes/my_note.md', '---\ntags: "#idea, writing"\n---\n# My Note\n')).toMatchObject({
      title: 'My Note',
      tags: ['idea', 'writing']
    })
  })

  it('requires HTTPS before sending Cloudflare Access credentials', () => {
    expect(() => safeVaultUrl('http://vault.example.com', true)).toThrow('require HTTPS')
    expect(() => safeVaultUrl('http://vault.example.com', false)).toThrow('requires HTTPS')
    expect(() => safeVaultUrl('https://user:secret@vault.example.com', true)).toThrow('must not contain credentials')
    expect(() => safeVaultUrl('http://127.0.0.1:3000', true)).toThrow('credentials require HTTPS')
    expect(safeVaultUrl('http://127.0.0.1:3000', false).origin).toBe('http://127.0.0.1:3000')
  })
})
