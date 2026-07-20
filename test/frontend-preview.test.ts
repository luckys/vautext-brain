import { describe, expect, it } from 'vitest'
import { convertMarkdownForPreview } from '../app/utils/note-preview'

const notes = [
  { id: 'alpha', title: 'Alpha', path: 'folder/Alpha.md' },
  { id: 'shared-1', title: 'Shared', path: 'one/Shared.md' },
  { id: 'shared-2', title: 'Shared', path: 'two/Shared.md' }
]

const assets = [
  { path: 'assets/my image.png', mimeType: 'image/png', size: 10, etag: 'a', uploadedAt: '2026-01-01' },
  { path: 'attachments/brief.pdf', mimeType: 'application/pdf', size: 20, etag: 'b', uploadedAt: '2026-01-01' }
]

describe('convertMarkdownForPreview', () => {
  it('resolves note links path-first and marks broken or ambiguous links', () => {
    const source = '[[folder/Alpha#Details|Read it]] [[Missing]] [[Shared]]'
    expect(convertMarkdownForPreview(source, notes, assets)).toBe(
      '[Read it](/notes/alpha#details) **⚠ Missing (unresolved)** **⚠ Shared (ambiguous)**'
    )
  })

  it('converts embedded assets to authenticated encoded API paths', () => {
    expect(convertMarkdownForPreview('![[assets/my image.png|Diagram]]', notes, assets)).toBe(
      '![Diagram](/api/assets/assets/my%20image.png)'
    )
  })

  it('renders embedded non-image attachments as downloadable links', () => {
    expect(convertMarkdownForPreview('![[attachments/brief.pdf|Project brief]]', notes, assets)).toBe(
      '[Project brief](/api/assets/attachments/brief.pdf)'
    )
  })

  it('does not replace links in frontmatter or fenced code', () => {
    const source = '---\nrelated: [[folder/Alpha]]\n---\n```md\n[[folder/Alpha]]\n```\n[[folder/Alpha]]'
    expect(convertMarkdownForPreview(source, notes, assets)).toBe(
      '\n\n\n```md\n[[folder/Alpha]]\n```\n[Alpha](/notes/alpha)'
    )
  })

  it('preserves Mermaid source for the diagram renderer', () => {
    const source = '```mermaid\nflowchart LR\n  A[Start] --> B[[folder/Alpha]]\n```'
    expect(convertMarkdownForPreview(source, notes, assets)).toBe(source)
  })

  it('rewrites standard relative images and resolves sibling notes first', () => {
    expect(convertMarkdownForPreview('![](assets/my%20image.png) [[Alpha]]', notes, assets, 'folder/current.md')).toBe(
      '![](/api/assets/assets/my%20image.png) [Alpha](/notes/alpha)'
    )
  })

  it('does not crash on malformed percent-encoded asset paths', () => {
    expect(convertMarkdownForPreview('![](assets/100%.png)', notes, assets)).toBe('![](assets/100%.png)')
  })
})
