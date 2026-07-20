import { describe, expect, it } from 'vitest'
import { extractNoteHeadings } from '../app/utils/note-outline'

describe('note outline', () => {
  it('extracts nested headings with stable duplicate anchors and ignores code fences', () => {
    const markdown = '# Project Plan\n\n## Scope\n\n```md\n# Not a heading\n```\n\n## Scope'

    expect(extractNoteHeadings(markdown)).toEqual([
      { depth: 1, text: 'Project Plan', id: 'project-plan' },
      { depth: 2, text: 'Scope', id: 'scope' },
      { depth: 2, text: 'Scope', id: 'scope-1' }
    ])
  })
})
