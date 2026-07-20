import { describe, expect, it } from 'vitest'
import { conflictPath, normalizedPathCollisions, reconciliationDecision } from '../app/utils/folder-sync'

describe('folder sync reconciliation', () => {
  it.each([
    [{ local: false, remote: true }, 'write-local'],
    [{ local: true, remote: false }, 'create-remote'],
    [{ local: true, remote: true, localHash: 'same', remoteHash: 'same' }, 'noop'],
    [{ local: true, remote: true, localHash: 'new', remoteHash: 'old', previousLocalHash: 'old', previousRemoteEtag: 'e1', remoteEtag: 'e1' }, 'update-remote'],
    [{ local: true, remote: true, localHash: 'old', remoteHash: 'new', previousLocalHash: 'old', previousRemoteEtag: 'e1', remoteEtag: 'e2' }, 'write-local'],
    [{ local: true, remote: true, localHash: 'local', remoteHash: 'remote', previousLocalHash: 'old', previousRemoteEtag: 'e1', remoteEtag: 'e2' }, 'conflict'],
    [{ local: true, remote: true, localHash: 'local', remoteHash: 'remote' }, 'conflict']
  ] as const)('chooses the safe action for %o', (input, expected) => {
    expect(reconciliationDecision(input)).toBe(expected)
  })

  it('places a timestamped conflict beside the original note', () => {
    expect(conflictPath('fundamentos-oop/objetos.md', new Date('2026-07-20T12:34:56Z')))
      .toBe('fundamentos-oop/objetos.conflict-20260720-123456.md')
  })

  it('reports source files that collapse to the same normalized note path', () => {
    expect(normalizedPathCollisions([
      'ideas/topic.md',
      'ideas/topic.txt',
      'ideas/other.markdown',
      '.hidden/note.md',
      'image.png'
    ])).toEqual(new Map([
      ['ideas/topic.md', ['ideas/topic.md', 'ideas/topic.txt']]
    ]))
  })
})
