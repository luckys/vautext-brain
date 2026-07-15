export function safeAuthRedirect(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\') || hasControlCharacter(value)) return '/'
  try {
    const url = new URL(value, 'https://vault.local')
    return url.origin === 'https://vault.local' ? `${url.pathname}${url.search}${url.hash}` : '/'
  } catch {
    return '/'
  }
}

function hasControlCharacter(value: string) {
  for (const character of value) {
    if (character.charCodeAt(0) < 32) return true
  }
  return false
}
