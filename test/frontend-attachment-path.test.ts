import { describe, expect, it } from 'vitest'
import { availableAttachmentPath } from '../app/utils/attachment-path'

describe('availableAttachmentPath', () => {
  it('creates portable attachment paths from local filenames', () => {
    expect(availableAttachmentPath('  Résumé Diagram (final).PNG  ', new Set())).toBe('attachments/resume-diagram-final.png')
    expect(availableAttachmentPath('file without extension', new Set())).toBe('attachments/file-without-extension')
  })

  it('adds a stable copy number instead of replacing an existing asset', () => {
    const unavailable = new Set(['attachments/diagram.png', 'attachments/diagram-2.png'])
    expect(availableAttachmentPath('diagram.png', unavailable)).toBe('attachments/diagram-3.png')
  })
})
