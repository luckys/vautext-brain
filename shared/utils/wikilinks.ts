export interface Wikilink {
  target: string
  alias?: string
  heading?: string
  embedded: boolean
}

export interface LinkableNote {
  id: string
  title: string
  path: string
}

function markdownWithoutIgnoredSections(markdown: string): string {
  const lines = markdown.split(/(?<=\n)/)
  let inFrontmatter = lines[0]?.trimEnd() === '---'
  let inFence = false
  let fenceMarker = ''

  return lines.map((line, index) => {
    const trimmed = line.trimStart()
    if (inFrontmatter) {
      if (index > 0 && (trimmed.trimEnd() === '---' || trimmed.trimEnd() === '...')) inFrontmatter = false
      return '\n'
    }
    const fence = trimmed.match(/^(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1]![0]!
      if (!inFence) {
        inFence = true
        fenceMarker = marker
      } else if (marker === fenceMarker) {
        inFence = false
      }
      return '\n'
    }
    return inFence ? '\n' : line
  }).join('')
}

export function parseWikilinks(markdown: string): Wikilink[] {
  const links: Wikilink[] = []
  const source = markdownWithoutIgnoredSections(markdown)
  for (const match of source.matchAll(/(!)?\[\[([^\]\n]+)\]\]/g)) {
    const value = match[2]!
    const aliasIndex = value.indexOf('|')
    const destination = (aliasIndex < 0 ? value : value.slice(0, aliasIndex)).trim()
    const alias = aliasIndex < 0 ? undefined : value.slice(aliasIndex + 1).trim() || undefined
    const headingIndex = destination.indexOf('#')
    const target = (headingIndex < 0 ? destination : destination.slice(0, headingIndex)).trim()
    const heading = headingIndex < 0 ? undefined : destination.slice(headingIndex + 1).trim() || undefined
    if (target) links.push({ target, ...(alias ? { alias } : {}), ...(heading ? { heading } : {}), embedded: match[1] === '!' })
  }
  return links
}

export type WikilinkResolution<T extends LinkableNote>
  = | { status: 'resolved', note: T }
    | { status: 'ambiguous', notes: T[] }
    | { status: 'unresolved' }

export function resolveWikilink<T extends LinkableNote>(target: string, notes: T[], sourcePath?: string): WikilinkResolution<T> {
  const withoutHeading = target.split('#', 1)[0]!.trim()
  const canonicalTarget = withoutHeading.endsWith('.md') ? withoutHeading : `${withoutHeading}.md`
  const sourceFolder = sourcePath?.includes('/') ? sourcePath.slice(0, sourcePath.lastIndexOf('/') + 1) : ''
  if (sourceFolder && !withoutHeading.includes('/')) {
    const siblingMatch = notes.find(note => note.path === `${sourceFolder}${canonicalTarget}`)
    if (siblingMatch) return { status: 'resolved', note: siblingMatch }
  }
  const pathMatch = notes.find(note => note.path === canonicalTarget)
  if (pathMatch) return { status: 'resolved', note: pathMatch }

  const name = withoutHeading.split('/').at(-1)!.replace(/\.md$/, '')
  const candidates = notes.filter((note) => {
    const stem = note.path.split('/').at(-1)!.replace(/\.md$/, '')
    return stem === name || note.title === withoutHeading || note.title === name
  })
  if (candidates.length === 1) return { status: 'resolved', note: candidates[0]! }
  if (candidates.length > 1) return { status: 'ambiguous', notes: candidates }
  return { status: 'unresolved' }
}

export function isAttachmentTarget(target: string): boolean {
  const withoutReference = target.split('#', 1)[0]!.split('|', 1)[0]!.trim()
  const filename = withoutReference.split('/').at(-1) ?? ''
  return /\.[a-z0-9]{1,10}$/i.test(filename) && !filename.toLowerCase().endsWith('.md')
}
