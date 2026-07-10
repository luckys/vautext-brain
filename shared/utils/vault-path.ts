const WINDOWS_ABSOLUTE_PATH = /^[A-Za-z]:\//

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!
    return codePoint <= 31 || codePoint === 127
  })
}

export function isCanonicalVaultPath(path: string): boolean {
  if (!path || path.startsWith('/') || WINDOWS_ABSOLUTE_PATH.test(path)) return false
  if (path.includes('\\') || path.includes('//') || hasControlCharacter(path)) return false
  return path.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..')
}

export function isCanonicalNotePath(path: string): boolean {
  return isCanonicalVaultPath(path) && path.endsWith('.md')
}

export function isCanonicalAssetPath(path: string): boolean {
  return isCanonicalVaultPath(path) && !path.endsWith('/')
}
