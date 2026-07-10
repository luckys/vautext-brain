import { describe, expect, it } from 'vitest'
import { joinMarkdownFrontmatter, splitMarkdownFrontmatter } from '../app/utils/markdown-frontmatter'

describe('Markdown frontmatter', () => {
  it('keeps YAML frontmatter byte-for-byte while exposing the editable body', () => {
    const markdown = '---\r\ntitle: Example\r\nlinks: [[Alpha]]\r\n---\r\n# Body\r\n'
    const result = splitMarkdownFrontmatter(markdown)

    expect(result).toEqual({
      frontmatter: '---\r\ntitle: Example\r\nlinks: [[Alpha]]\r\n---\r\n',
      body: '# Body\r\n'
    })
    expect(joinMarkdownFrontmatter(result.frontmatter, result.body)).toBe(markdown)
  })

  it('leaves Markdown without frontmatter entirely editable', () => {
    expect(splitMarkdownFrontmatter('# Note\n\nBody')).toEqual({ frontmatter: '', body: '# Note\n\nBody' })
  })

  it('does not mistake an opening horizontal rule for frontmatter', () => {
    expect(splitMarkdownFrontmatter('---\n\nBody without a closing delimiter')).toEqual({
      frontmatter: '',
      body: '---\n\nBody without a closing delimiter'
    })
  })
})
