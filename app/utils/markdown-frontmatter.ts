export interface MarkdownParts {
  frontmatter: string
  body: string
}

const FRONTMATTER = /^---(\r?\n)[\s\S]*?\1(?:---|\.\.\.)(?:\1|$)/

export function splitMarkdownFrontmatter(markdown: string): MarkdownParts {
  const match = markdown.match(FRONTMATTER)
  if (!match) return { frontmatter: '', body: markdown }

  return {
    frontmatter: match[0],
    body: markdown.slice(match[0].length)
  }
}

export function joinMarkdownFrontmatter(frontmatter: string, body: string) {
  return `${frontmatter}${body}`
}
