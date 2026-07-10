import type { CreateNoteRequest } from '#shared/contracts/notes'

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function dailyNoteDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function dailyNoteDefinition(date: Date, locale = 'en-US'): CreateNoteRequest {
  const day = dailyNoteDate(date)
  const title = new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(date)
  return {
    title,
    path: `daily/${day}.md`,
    tags: ['daily'],
    content: `---\ndate: ${day}\ntags:\n  - daily\n---\n\n# ${title}\n\n`
  }
}
