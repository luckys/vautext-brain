import GithubSlugger from 'github-slugger'

export interface NoteHeading {
  depth: number
  text: string
  id: string
}

export function extractNoteHeadings(markdown: string): NoteHeading[] {
  const headings: NoteHeading[] = []
  const slugger = new GithubSlugger()
  let inFence = false

  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (!match) continue
    const text = match[2]!.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`~]/g, '').trim()
    const id = slugger.slug(text).replace(/-+/g, '-').replace(/^-|-$/g, '').replace(/^(\d)/, '_$1')
    if (id) headings.push({ depth: match[1]!.length, text, id })
  }
  return headings
}
