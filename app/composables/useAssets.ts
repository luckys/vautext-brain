import type { AssetSummary } from '#shared/contracts/assets'

export function useAssets() {
  const assets = useState<AssetSummary[] | null>('vault-assets', () => null)
  const loading = useState('vault-assets-loading', () => false)

  async function fetchAssets() {
    if (assets.value || loading.value) return
    loading.value = true
    try {
      assets.value = await $fetch<AssetSummary[]>('/api/assets')
    } catch {
      assets.value = []
    } finally {
      loading.value = false
    }
  }

  async function uploadAsset(path: string, file: File) {
    const encodedPath = path.split('/').map(encodeURIComponent).join('/')
    const asset = await $fetch<AssetSummary>(`/api/assets/${encodedPath}`, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type || 'application/octet-stream' }
    })
    assets.value = [...(assets.value ?? []).filter(item => item.path !== asset.path), asset]
      .sort((left, right) => left.path.localeCompare(right.path))
    return asset
  }

  return { assets: readonly(assets), loading: readonly(loading), fetchAssets, uploadAsset }
}
