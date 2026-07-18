import { describe, expect, it, vi } from 'vitest'
import { requireValidSessionStatus, validateContentLength } from '../server/middleware/auth'

vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: vi.fn() }))

describe('API request shape', () => {
  it('requires a canonical bounded Content-Length', () => {
    expect(() => validateContentLength(undefined, 10)).toThrow()
    expect(() => validateContentLength('-1', 10)).toThrow()
    expect(() => validateContentLength('11', 10)).toThrow()
    expect(() => validateContentLength('10', 10)).not.toThrow()
  })
  it('distinguishes invalid sessions from broken owner bindings', () => {
    expect(() => requireValidSessionStatus('invalid')).toThrow(expect.objectContaining({ statusCode: 401 }))
    expect(() => requireValidSessionStatus('owner-unbound')).toThrow(expect.objectContaining({ statusCode: 503 }))
    expect(() => requireValidSessionStatus('owner-mismatch')).toThrow(expect.objectContaining({ statusCode: 503 }))
    expect(() => requireValidSessionStatus('valid')).not.toThrow()
  })
})
