import { describe, expect, it } from 'vitest'
import { parseAssetPath } from '../server/domain/assets/asset-validation'

describe('asset path validation', () => {
  it('accepts a canonical nested asset path', () => {
    expect(parseAssetPath('images/patient scan.png')).toBe('images/patient scan.png')
  })

  it.each(['/secret.pdf', '../secret.pdf', 'files//secret.pdf', 'files\\secret.pdf', 'files/../secret.pdf'])('rejects unsafe asset path %s', (path) => {
    expect(() => parseAssetPath(path)).toThrow()
  })
})
