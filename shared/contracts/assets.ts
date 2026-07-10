export interface AssetSummary {
  path: string
  mimeType: string
  size: number
  etag: string
  uploadedAt: string
  contentHash?: string
}
