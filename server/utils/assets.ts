import type { R2Bucket } from '@cloudflare/workers-types'
import { createError, type H3Event } from 'h3'
import * as v from 'valibot'
import { R2AssetRepository } from '../infrastructure/r2-asset-repository'

interface CloudflareContext { env?: { NOTES_BUCKET?: R2Bucket } }

export function assetRepository(event: H3Event) {
  const bucket = (event.context.cloudflare as CloudflareContext | undefined)?.env?.NOTES_BUCKET
  if (!bucket) throw createError({ statusCode: 503, message: 'Asset storage is unavailable' })
  return new R2AssetRepository(bucket)
}

export function handleAssetError(error: unknown): never {
  if (v.isValiError(error)) throw createError({ statusCode: 400, message: 'Invalid asset path' })
  throw error
}
