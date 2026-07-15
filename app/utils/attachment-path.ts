function safeAttachmentName(filename: string) {
  const normalized = filename.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  const dot = normalized.lastIndexOf('.')
  const rawStem = dot > 0 ? normalized.slice(0, dot) : normalized
  const rawExtension = dot > 0 ? normalized.slice(dot + 1) : ''
  const stem = rawStem.toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'attachment'
  const extension = rawExtension.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '')
  return { stem, suffix: extension ? `.${extension}` : '' }
}

export function availableAttachmentPath(filename: string, unavailablePaths: ReadonlySet<string>) {
  const { stem, suffix } = safeAttachmentName(filename)
  const base = `attachments/${stem}`
  let candidate = `${base}${suffix}`
  let copy = 2

  while (unavailablePaths.has(candidate)) candidate = `${base}-${copy++}${suffix}`
  return candidate
}
