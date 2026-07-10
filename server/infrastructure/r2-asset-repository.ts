import type { R2Bucket, R2Object, R2ObjectBody } from '@cloudflare/workers-types'
import type { AssetSummary } from '../../shared/contracts/assets'
import type { AssetRepository } from '../domain/assets/asset-repository'

const PREFIX = 'assets/'

function hex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export class R2AssetRepository implements AssetRepository {
  constructor(private readonly bucket: R2Bucket) {}

  async list(): Promise<AssetSummary[]> {
    const assets: AssetSummary[] = []
    let cursor: string | undefined
    do {
      const page = await this.bucket.list({ prefix: PREFIX, cursor, include: ['httpMetadata', 'customMetadata'] })
      assets.push(...page.objects.map(object => this.toSummary(object)))
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    return assets.sort((left, right) => left.path.localeCompare(right.path))
  }

  find(path: string): Promise<R2ObjectBody | null> {
    return this.bucket.get(this.key(path))
  }

  async put(path: string, content: Uint8Array, mimeType: string): Promise<AssetSummary> {
    const digestInput = content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer
    const contentHash = hex(await crypto.subtle.digest('SHA-256', digestInput))
    const object = await this.bucket.put(this.key(path), content, {
      httpMetadata: { contentType: mimeType },
      customMetadata: { contentHash }
    })
    if (!object) throw new Error('Asset storage rejected the upload')
    return {
      path,
      mimeType,
      size: content.byteLength,
      etag: object.etag,
      uploadedAt: object.uploaded?.toISOString() ?? new Date().toISOString(),
      contentHash
    }
  }

  private key(path: string) {
    return `${PREFIX}${path}`
  }

  private toSummary(object: R2Object): AssetSummary {
    return {
      path: object.key.slice(PREFIX.length),
      mimeType: object.httpMetadata?.contentType ?? 'application/octet-stream',
      size: object.size,
      etag: object.etag,
      uploadedAt: object.uploaded.toISOString(),
      ...(object.customMetadata?.contentHash ? { contentHash: object.customMetadata.contentHash } : {})
    }
  }
}
