import { createError, defineEventHandler, getRouterParam, sendStream, setResponseHeader } from 'h3'
import { parseAssetPath } from '../../domain/assets/asset-validation'
import { assetRepository, handleAssetError } from '../../utils/assets'

export default defineEventHandler(async (event) => {
  try {
    const object = await assetRepository(event).find(parseAssetPath(getRouterParam(event, 'assetPath')))
    if (!object) throw createError({ statusCode: 404, message: 'Asset not found' })
    setResponseHeader(event, 'content-type', object.httpMetadata?.contentType ?? 'application/octet-stream')
    setResponseHeader(event, 'content-length', object.size)
    setResponseHeader(event, 'etag', `"${object.etag}"`)
    const inline = /^(?:image\/(?!svg\+xml)|audio\/|video\/)|^application\/pdf$/.test(object.httpMetadata?.contentType ?? '')
    const filename = object.key.split('/').at(-1) ?? 'asset'
    setResponseHeader(event, 'content-disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`)
    setResponseHeader(event, 'x-content-type-options', 'nosniff')
    setResponseHeader(event, 'content-security-policy', 'sandbox; default-src \'none\'')
    return sendStream(event, object.body as unknown as Parameters<typeof sendStream>[1])
  } catch (error) {
    handleAssetError(error)
  }
})
