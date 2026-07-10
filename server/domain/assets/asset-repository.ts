import type { R2ObjectBody } from '@cloudflare/workers-types'
import type { AssetSummary } from '../../../shared/contracts/assets'

export interface AssetRepository {
  list(): Promise<AssetSummary[]>
  find(path: string): Promise<R2ObjectBody | null>
  put(path: string, content: Uint8Array, mimeType: string): Promise<AssetSummary>
}
