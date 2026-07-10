import { describe, expect, it } from 'vitest'
import { dailyNoteDate, dailyNoteDefinition } from '../app/utils/daily-note'

describe('daily notes', () => {
  it('uses the local calendar date for the canonical path', () => {
    const date = new Date(2026, 6, 10, 23, 30)

    expect(dailyNoteDate(date)).toBe('2026-07-10')
    expect(dailyNoteDefinition(date)).toEqual({
      title: 'Friday, July 10, 2026',
      path: 'daily/2026-07-10.md',
      tags: ['daily'],
      content: '---\ndate: 2026-07-10\ntags:\n  - daily\n---\n\n# Friday, July 10, 2026\n\n'
    })
  })
})
