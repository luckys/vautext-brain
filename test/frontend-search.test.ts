import { describe, expect, it } from 'vitest'
import { searchDocuments } from '../shared/utils/note-search'

const documents = [
  { id: '1', title: 'Garden plan', path: 'home/garden.md', tags: ['spring'], content: 'Plant tomatoes beside basil and mint.' },
  { id: '2', title: 'Reading list', path: 'books/reading.md', tags: ['ideas'], content: 'Distributed systems and databases.' }
]

describe('searchDocuments', () => {
  it('matches all indexed fields and returns a contextual snippet', () => {
    expect(searchDocuments(documents, 'tomatoes')).toEqual([
      expect.objectContaining({ id: '1', snippet: 'Plant tomatoes beside basil and mint.' })
    ])
    expect(searchDocuments(documents, 'SPRING')[0]?.id).toBe('1')
    expect(searchDocuments(documents, 'books')[0]?.id).toBe('2')
  })

  it('requires every search term and ranks title matches first', () => {
    expect(searchDocuments(documents, 'garden basil').map(result => result.id)).toEqual(['1'])
    expect(searchDocuments(documents, 'garden database')).toEqual([])
  })
})
