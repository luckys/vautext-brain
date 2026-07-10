import * as v from 'valibot'
import { isCanonicalAssetPath } from '../../../shared/utils/vault-path'

const assetPathSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(500),
  v.check(path => path === path.trim() && isCanonicalAssetPath(path), 'A canonical relative asset path is required')
)

export function parseAssetPath(input: unknown) {
  return v.parse(assetPathSchema, input)
}
