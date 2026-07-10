import type { R2Bucket, R2Object, R2PutOptions } from '@cloudflare/workers-types'
import { describe, expect, it } from 'vitest'
import { R2AssetRepository } from '../server/infrastructure/r2-asset-repository'

describe('R2AssetRepository', () => {
  it('stores exact bytes under the canonical asset key with MIME metadata', async () => {
    const original = new Uint8Array([0, 255, 10, 42])
    let key = ''
    let stored: Uint8Array | undefined
    let options: R2PutOptions | undefined
    const bucket = {
      async put(inputKey: string, body: Uint8Array, inputOptions: R2PutOptions) {
        key = inputKey
        stored = body
        options = inputOptions
        return { key, etag: 'asset-etag', size: body.byteLength, uploaded: new Date('2026-07-10T12:00:00Z') } as R2Object
      }
    } as unknown as R2Bucket

    const result = await new R2AssetRepository(bucket).put('images/patient scan.png', original, 'image/png')

    expect(key).toBe('assets/images/patient scan.png')
    expect(stored).toEqual(original)
    expect(options?.httpMetadata?.contentType).toBe('image/png')
    expect(result).toMatchObject({ path: 'images/patient scan.png', mimeType: 'image/png', size: 4, etag: 'asset-etag' })
  })
})
