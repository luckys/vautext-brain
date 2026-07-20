import { describe, expect, it } from 'vitest'
import { detectNoteLanguage, markdownToSpeechText, MAX_SPEECH_CHARACTERS, splitSpeechText } from '../app/utils/note-speech'

describe('note speech', () => {
  it('uses an explicit frontmatter language', () => {
    expect(detectNoteLanguage('---\nlang: fr-FR\n---\nBonjour le monde')).toBe('fr-FR')
    expect(detectNoteLanguage('---\nlanguage: pt_BR\n---\nOlá')).toBe('pt-BR')
  })

  it('detects Spanish and English prose', () => {
    expect(detectNoteLanguage('Esta es una nota con las ideas que se conectan en el proyecto.')).toBe('es-ES')
    expect(detectNoteLanguage('This is a note with the ideas that are connected in the project.')).toBe('en-US')
  })

  it('falls back when the language is inconclusive', () => {
    expect(detectNoteLanguage('Vautext', 'de-DE')).toBe('de-DE')
  })

  it('turns Markdown into readable text without frontmatter or code blocks', () => {
    const markdown = `---\ntags: [demo]\n---\n# Hello **world**\n\n- [ ] Read [[notes/book|the book]]\n\n[Visit](https://example.com)\n\n\`inline\`\n\n\`\`\`ts\nconst secret = true\n\`\`\``
    expect(markdownToSpeechText(markdown)).toBe('Hello world Read the book. Visit. inline.')
  })

  it('splits long text without losing words', () => {
    const text = 'First sentence. Second sentence has several words. Third sentence.'
    const chunks = splitSpeechText(text, 30)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.join(' ').replaceAll('  ', ' ')).toBe(text)
    expect(chunks.every(chunk => chunk.length <= 30)).toBe(true)
  })

  it('limits the amount of note content prepared for playback', () => {
    expect(markdownToSpeechText('word '.repeat(20_000)).length).toBeLessThanOrEqual(MAX_SPEECH_CHARACTERS)
  })
})
