export function canonicalFilename(title: string) {
  const stem = title.trim().toLocaleLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'untitled'
  return `${stem}.md`
}

export function canonicalNotePath(path: string) {
  const trimmed = path.trim().replace(/^\/+/, '')
  return /\.md$/i.test(trimmed) ? trimmed : `${trimmed}.md`
}

export function safeFolderContext(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.split('/').map(segment => segment.trim()).filter(segment => segment && segment !== '.' && segment !== '..').join('/')
}
