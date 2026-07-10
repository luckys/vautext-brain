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

  return { assets, loading: readonly(loading), fetchAssets }
}
