export function contentLengthStatus(header: string | undefined, maximum: number): 'valid' | 'invalid' | 'too-large' {
  const length = Number(header)
  if (!header || !Number.isSafeInteger(length) || length < 0) return 'invalid'
  return length > maximum ? 'too-large' : 'valid'
}
