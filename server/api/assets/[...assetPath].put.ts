import { createError, defineEventHandler, getRequestHeader, getRouterParam, readRawBody, setResponseHeader } from 'h3'
import { parseAssetPath } from '../../domain/assets/asset-validation'
import { assetRepository, handleAssetError } from '../../utils/assets'

const MAX_ASSET_BYTES = 25_000_000

export default defineEventHandler(async (event) => {
  try {
    const path = parseAssetPath(getRouterParam(event, 'assetPath'))
    const rawContentType = getRequestHeader(event, 'content-type') ?? 'application/octet-stream'
    const mimeType = rawContentType.split(';', 1)[0]!.trim().toLowerCase()
    if (mimeType.length > 200 || !/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/.test(mimeType)) {
      throw createError({ statusCode: 400, message: 'Invalid asset Content-Type' })
    }
    const body = await readRawBody(event, false)
    if (body === undefined) throw createError({ statusCode: 400, message: 'Asset body is required' })
    if (body.byteLength > MAX_ASSET_BYTES) throw createError({ statusCode: 413, message: 'Asset is too large' })
    const content = new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
    const asset = await assetRepository(event).put(path, content, mimeType)
    setResponseHeader(event, 'etag', `"${asset.etag}"`)
    return asset
  } catch (error) {
    handleAssetError(error)
  }
})
