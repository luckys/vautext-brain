import { describe, expect, it } from 'vitest'
import { parseWikilinks, resolveWikilink } from '../shared/utils/wikilinks'

describe('Obsidian wikilinks', () => {
  it('parses links, aliases, headings, and embeds while ignoring frontmatter and fenced code', () => {
    const source = `---\nrelated: "[[Hidden]]"\n---\n[[Folder/Note|Alias]] [[Topic#Details]] ![[assets/image.png]]\n\`\`\`md\n[[Also Hidden]]\n\`\`\``

    expect(parseWikilinks(source)).toEqual([
      { target: 'Folder/Note', alias: 'Alias', embedded: false },
      { target: 'Topic', heading: 'Details', embedded: false },
      { target: 'assets/image.png', embedded: true }
    ])
  })

  it('resolves path first, then a unique stem or title and reports ambiguity', () => {
    const notes = [
      { id: '1', title: 'Alpha', path: 'folder/Alpha.md' },
      { id: '2', title: 'Shared', path: 'one/note.md' },
      { id: '3', title: 'Shared', path: 'two/other.md' }
    ]

    expect(resolveWikilink('folder/Alpha', notes)).toEqual({ status: 'resolved', note: notes[0] })
    expect(resolveWikilink('Alpha', notes)).toEqual({ status: 'resolved', note: notes[0] })
    expect(resolveWikilink('Shared', notes)).toEqual({ status: 'ambiguous', notes: [notes[1], notes[2]] })
    expect(resolveWikilink('Missing', notes)).toEqual({ status: 'unresolved' })
  })

  it('prefers a note beside the source note for short links', () => {
    const notes = [
      { id: 'root', title: 'Plan', path: 'Plan.md' },
      { id: 'near', title: 'Plan', path: 'projects/Plan.md' }
    ]

    expect(resolveWikilink('Plan', notes, 'projects/Current.md')).toEqual({ status: 'resolved', note: notes[1] })
  })
})
