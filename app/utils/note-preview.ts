import type { AssetSummary } from '#shared/contracts/assets'
import type { NoteSummary } from '#shared/contracts/notes'
import { resolveWikilink } from '#shared/utils/wikilinks'

function markdownLabel(value: string) {
  return value.replace(/(\[|\]|\\)/g, '\\$1')
}

function headingAnchor(heading?: string) {
  if (!heading) return ''
  const slug = heading.trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-').replace(/-+/g, '-')
  return slug ? `#${encodeURIComponent(slug)}` : ''
}

function resolveAsset(target: string, assets: readonly AssetSummary[]) {
  const normalized = target.replace(/^\/+/, '')
  const exact = assets.find(asset => asset.path === normalized)
  if (exact) return exact
  const name = normalized.split('/').at(-1)
  const candidates = assets.filter(asset => asset.path.split('/').at(-1) === name)
  return candidates.length === 1 ? candidates[0] : undefined
}

function encodedAssetPath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/')
}

function embeddedAsset(asset: AssetSummary, label: string) {
  const url = `/api/assets/${encodedAssetPath(asset.path)}`
  return asset.mimeType.startsWith('image/') ? `![${label}](${url})` : `[${label}](${url})`
}

function decodedAssetPath(path: string) {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function replaceMarkdownImages(line: string, assets: readonly AssetSummary[]) {
  return line.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (full, label: string, rawTarget: string) => {
    if (/^(?:[a-z]+:|\/|#)/i.test(rawTarget)) return full
    const target = decodedAssetPath(rawTarget.replace(/^<|>$/g, ''))
    const asset = resolveAsset(target, assets)
    return asset ? `![${markdownLabel(label)}](/api/assets/${encodedAssetPath(asset.path)})` : full
  })
}

function replaceWikilinks(line: string, notes: readonly NoteSummary[], assets: readonly AssetSummary[], sourcePath?: string) {
  return line.replace(/(!)?\[\[([^\]\n]+)\]\]/g, (_full, embedMarker: string | undefined, rawValue: string) => {
    const aliasIndex = rawValue.indexOf('|')
    const destination = (aliasIndex < 0 ? rawValue : rawValue.slice(0, aliasIndex)).trim()
    const alias = aliasIndex < 0 ? undefined : rawValue.slice(aliasIndex + 1).trim() || undefined
    const headingIndex = destination.indexOf('#')
    const target = (headingIndex < 0 ? destination : destination.slice(0, headingIndex)).trim()
    const heading = headingIndex < 0 ? undefined : destination.slice(headingIndex + 1).trim() || undefined
    const label = markdownLabel(alias || heading || target.split('/').at(-1)?.replace(/\.md$/i, '') || target)

    if (embedMarker) {
      const asset = resolveAsset(target, assets)
      if (asset) return embeddedAsset(asset, label)
    }

    const resolution = resolveWikilink(target, [...notes], sourcePath)
    if (resolution.status === 'resolved') return `[${label}](/notes/${encodeURIComponent(resolution.note.id)}${headingAnchor(heading)})`
    return `**⚠ ${label} (${resolution.status})**`
  })
}

export function convertMarkdownForPreview(markdown: string, notes: readonly NoteSummary[], assets: readonly AssetSummary[], sourcePath?: string) {
  const lines = markdown.split(/(?<=\n)/)
  let inFrontmatter = lines[0]?.trimEnd() === '---'
  let inFence = false
  let fenceMarker = ''

  return lines.map((line, index) => {
    const trimmed = line.trimStart()
    if (inFrontmatter) {
      if (index > 0 && ['---', '...'].includes(trimmed.trimEnd())) inFrontmatter = false
      return '\n'
    }
    const fence = trimmed.match(/^(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1]![0]!
      if (!inFence) {
        inFence = true
        fenceMarker = marker
      } else if (marker === fenceMarker) {
        inFence = false
      }
      return line
    }
    return inFence ? line : replaceMarkdownImages(replaceWikilinks(line, notes, assets, sourcePath), assets)
  }).join('')
}
