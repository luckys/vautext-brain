import type { CreateNoteRequest } from '#shared/contracts/notes'
import { isCanonicalNotePath } from '#shared/utils/vault-path'

export interface TextImportFile {
  name: string
  relativePath: string
}

const TEXT_FILE_EXTENSION = /\.(?:md|markdown|txt)$/i
const FRONTMATTER = /^\uFEFF?---\s*\r?\n([\s\S]*?)\r?\n---(?:\s*\r?\n|$)/

function unquote(value: string) {
  const trimmed = value.trim()
  const quote = trimmed[0]
  return quote && quote === trimmed.at(-1) && (quote === '\u0022' || quote === '\'')
    ? trimmed.slice(1, -1)
    : trimmed
}

function frontmatterValue(source: string, key: string) {
  const block = source.match(FRONTMATTER)?.[1]
  if (!block) return ''
  return block.match(new RegExp(`^${key}:\\s*(.*)$`, 'mi'))?.[1]?.trim() ?? ''
}

function frontmatterTags(source: string) {
  const block = source.match(FRONTMATTER)?.[1]
  if (!block) return []
  const lines = block.split(/\r?\n/)
  const tagLine = lines.findIndex(line => /^tags:\s*/i.test(line))
  if (tagLine < 0) return []

  const inline = lines[tagLine]!.replace(/^tags:\s*/i, '').trim()
  const values = inline
    ? unquote(inline).replace(/^\[|\]$/g, '').split(',')
    : lines.slice(tagLine + 1).map(line => line.match(/^\s*-\s*(.+)$/)?.[1] ?? '').filter(Boolean)

  return [...new Set(values.map(value => unquote(value).trim().replace(/^#/, '')).filter(Boolean))]
}

function filenameTitle(path: string) {
  const filename = path.split('/').at(-1)!.replace(/\.md$/i, '')
  return filename.replaceAll('-', ' ').replaceAll('_', ' ')
}

export function importNotePath(relativePath: string) {
  const normalized = relativePath.replaceAll('\\', '/').replace(/^\/+/, '')
  if (!TEXT_FILE_EXTENSION.test(normalized)) return undefined
  const path = normalized.replace(TEXT_FILE_EXTENSION, '.md')
  return isCanonicalNotePath(path) && path.length <= 500 ? path : undefined
}

export function textImportFiles(files: readonly TextImportFile[], fromFolder = false) {
  const stripRoot = fromFolder && files.length > 0 && files.every((file) => {
    const [root, ...rest] = file.relativePath.replaceAll('\\', '/').split('/')
    return Boolean(root && rest.length && root === files[0]!.relativePath.replaceAll('\\', '/').split('/')[0])
  })

  return files.flatMap((file) => {
    const relativePath = file.relativePath || file.name
    const path = importNotePath(stripRoot ? relativePath.split('/').slice(1).join('/') : relativePath)
    return path ? [{ file, path }] : []
  })
}

export function toImportedNote(path: string, source: string): CreateNoteRequest {
  const title = unquote(frontmatterValue(source, 'title'))
    || source.match(/^#\s+(.+)$/m)?.[1]?.trim()
    || filenameTitle(path)

  return {
    title: title.slice(0, 200),
    path,
    tags: frontmatterTags(source).slice(0, 50).map(tag => tag.slice(0, 50)),
    content: source
  }
}
