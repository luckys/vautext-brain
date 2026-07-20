import { splitMarkdownFrontmatter } from './markdown-frontmatter'

const SPANISH_WORDS = new Set(['al', 'como', 'con', 'de', 'del', 'el', 'en', 'es', 'esta', 'la', 'las', 'lo', 'los', 'para', 'por', 'que', 'se', 'su', 'una', 'y'])
const ENGLISH_WORDS = new Set(['a', 'and', 'are', 'as', 'for', 'from', 'in', 'is', 'it', 'of', 'on', 'that', 'the', 'this', 'to', 'with'])
export const MAX_SPEECH_CHARACTERS = 50_000

function frontmatterLanguage(frontmatter: string) {
  const value = frontmatter.match(/^\s*(?:lang|language)\s*:\s*["']?([^\s"'#]+)["']?\s*$/im)?.[1]
  if (!value) return

  try {
    return new Intl.Locale(value.replaceAll('_', '-')).toString()
  } catch {
    return
  }
}

export function detectNoteLanguage(markdown: string, fallback = 'en-US') {
  const { frontmatter, body } = splitMarkdownFrontmatter(markdown)
  const declared = frontmatterLanguage(frontmatter)
  if (declared) return declared

  const words = markdownToSpeechText(body).toLocaleLowerCase().match(/\p{L}+/gu) ?? []
  const spanish = words.reduce((score, word) => score + Number(SPANISH_WORDS.has(word)), 0)
    + (body.match(/[áéíóúüñ¿¡]/gi)?.length ?? 0)
  const english = words.reduce((score, word) => score + Number(ENGLISH_WORDS.has(word)), 0)

  if (spanish > english) return 'es-ES'
  if (english > spanish) return 'en-US'
  return fallback
}

export function markdownToSpeechText(markdown: string) {
  const { body } = splitMarkdownFrontmatter(markdown)

  return body.slice(0, MAX_SPEECH_CHARACTERS)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_match, target: string, alias?: string) => alias ?? target)
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*-\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*(?:[-+*]|\d+[.)])\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function splitSpeechText(text: string, maxLength = 220) {
  if (!text) return []
  const chunks: string[] = []
  let remaining = text.trim()

  while (remaining.length > maxLength) {
    const window = remaining.slice(0, maxLength + 1)
    const sentenceBreak = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '), window.lastIndexOf('; '), window.lastIndexOf(', '))
    const wordBreak = window.lastIndexOf(' ')
    const splitAt = sentenceBreak >= Math.floor(maxLength * 0.5) ? sentenceBreak + 1 : wordBreak > 0 ? wordBreak : maxLength
    chunks.push(remaining.slice(0, splitAt).trim())
    remaining = remaining.slice(splitAt).trim()
  }

  if (remaining) chunks.push(remaining)
  return chunks
}
