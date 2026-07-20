import { importNotePath } from './text-note-import'

export type ReconciliationAction = 'create-remote' | 'write-local' | 'update-remote' | 'conflict' | 'noop' | 'skip'

export interface ReconciliationInput {
  local: boolean
  remote: boolean
  localHash?: string
  remoteHash?: string
  previousLocalHash?: string
  previousRemoteEtag?: string
  remoteEtag?: string
}

export function reconciliationDecision(input: ReconciliationInput): ReconciliationAction {
  if (input.local && !input.remote) return 'create-remote'
  if (!input.local && input.remote) return 'write-local'
  if (!input.local || !input.remote) return 'skip'
  if (input.localHash === input.remoteHash) return 'noop'
  if (!input.previousLocalHash || !input.previousRemoteEtag) return 'conflict'
  const localChanged = input.localHash !== input.previousLocalHash
  const remoteChanged = input.remoteEtag !== input.previousRemoteEtag
  if (localChanged && remoteChanged) return 'conflict'
  if (localChanged) return 'update-remote'
  if (remoteChanged) return 'write-local'
  return 'noop'
}

export function conflictPath(path: string, at = new Date()) {
  const stamp = at.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  return path.replace(/\.md$/i, `.conflict-${stamp}.md`)
}

export function normalizedPathCollisions(relativePaths: readonly string[]) {
  const sources = new Map<string, string[]>()
  for (const relativePath of relativePaths) {
    if (relativePath.split('/').some(segment => segment.startsWith('.'))) continue
    const path = importNotePath(relativePath)
    if (!path) continue
    sources.set(path, [...(sources.get(path) ?? []), relativePath])
  }
  return new Map([...sources].filter(([, paths]) => paths.length > 1))
}
