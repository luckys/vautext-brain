import type { Note } from '#shared/contracts/notes'
import { conflictPath, normalizedPathCollisions, reconciliationDecision } from '~/utils/folder-sync'
import { importNotePath, toImportedNote } from '~/utils/text-note-import'

interface ManifestEntry {
  path: string
  localHash: string
  remoteNoteId: string
  remoteEtag: string
  lastSync: string
}

interface LocalEntry { path: string, sourcePath: string, content: string, hash: string }
interface LocalScan { entries: Map<string, LocalEntry>, collisions: Map<string, string[]> }
interface LinkedRoot { handle: FileSystemDirectoryHandle, rootId: string }
interface SyncOptions { silent?: boolean }
type FolderSyncStatus = 'unsupported' | 'brave-unsupported' | 'insecure-context' | 'not-linked' | 'permission-needed' | 'syncing' | 'synced' | 'error'

const DATABASE = 'vautext-folder-sync'
const STORE = 'sync'
const CONFIG_KEY = 'linked-root'

function request<T>(operation: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

async function database() {
  const operation = indexedDB.open(DATABASE, 1)
  operation.onupgradeneeded = () => operation.result.createObjectStore(STORE)
  const db = await request(operation)
  db.onversionchange = () => db.close()
  return db
}

function transactionCompletion(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new DOMException('IndexedDB transaction aborted', 'AbortError'))
  })
}

async function stored<T>(key: string): Promise<T | undefined> {
  const db = await database()
  try {
    const transaction = db.transaction(STORE)
    const completion = transactionCompletion(transaction)
    const result = await request(transaction.objectStore(STORE).get(key))
    await completion
    return result
  } finally {
    db.close()
  }
}

async function store(key: string, value: unknown) {
  const db = await database()
  try {
    const transaction = db.transaction(STORE, 'readwrite')
    const completion = transactionCompletion(transaction)
    transaction.objectStore(STORE).put(value, key)
    await completion
  } finally {
    db.close()
  }
}

async function removeStored(key: string) {
  const db = await database()
  try {
    const transaction = db.transaction(STORE, 'readwrite')
    const completion = transactionCompletion(transaction)
    transaction.objectStore(STORE).delete(key)
    await completion
  } finally {
    db.close()
  }
}

async function contentHash(content: string) {
  const bytes = new TextEncoder().encode(content)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('')
}

async function readLocal(root: FileSystemDirectoryHandle): Promise<LocalScan> {
  const entries = new Map<string, LocalEntry>()
  const relativePaths: string[] = []
  async function visit(directory: FileSystemDirectoryHandle, prefix = '') {
    for await (const [name, handle] of directory.entries()) {
      if (name.startsWith('.')) continue
      const relative = prefix ? `${prefix}/${name}` : name
      if (handle.kind === 'directory') {
        await visit(handle as FileSystemDirectoryHandle, relative)
        continue
      }
      const path = importNotePath(relative)
      if (!path) continue
      relativePaths.push(relative)
      const file = await (handle as FileSystemFileHandle).getFile()
      if (file.size > 1024 * 1024) continue
      const content = await file.text()
      if (!entries.has(path)) entries.set(path, { path, sourcePath: relative, content, hash: await contentHash(content) })
    }
  }
  await visit(root)
  return { entries, collisions: normalizedPathCollisions(relativePaths) }
}

async function localFile(root: FileSystemDirectoryHandle, sourcePath: string, path = sourcePath) {
  const segments = sourcePath.split('/')
  const filename = segments.pop()!
  let directory = root
  for (const segment of segments) directory = await directory.getDirectoryHandle(segment)
  const handle = await directory.getFileHandle(filename)
  const content = await (await handle.getFile()).text()
  return { path, sourcePath, content, hash: await contentHash(content) } satisfies LocalEntry
}

async function currentLocal(root: FileSystemDirectoryHandle, sourcePath: string, path = sourcePath) {
  try {
    return await localFile(root, sourcePath, path)
  } catch (cause) {
    if ((cause as DOMException)?.name === 'NotFoundError') return undefined
    throw cause
  }
}

async function writeLocal(root: FileSystemDirectoryHandle, path: string, content: string) {
  const segments = path.split('/')
  const filename = segments.pop()!
  let directory = root
  for (const segment of segments) directory = await directory.getDirectoryHandle(segment, { create: true })
  const file = await directory.getFileHandle(filename, { create: true })
  const writable = await file.createWritable()
  await writable.write(content)
  await writable.close()
}

export function useFolderSync() {
  const handle = useState<FileSystemDirectoryHandle | undefined>('folder-sync-handle', () => undefined)
  const status = useState<FolderSyncStatus>('folder-sync-status', () => 'not-linked')
  const rootName = useState('folder-sync-root-name', () => '')
  const rootId = useState('folder-sync-root-id', () => '')
  const lastSyncedAt = useState<string | undefined>('folder-sync-last-at', () => undefined)
  const conflicts = useState('folder-sync-conflicts', () => 0)
  const syncProcessed = useState('folder-sync-processed', () => 0)
  const syncTotal = useState('folder-sync-total', () => 0)
  const error = useState<string | undefined>('folder-sync-error', () => undefined)
  const restored = useState('folder-sync-restored', () => false)
  const running = useState<Promise<boolean> | undefined>('folder-sync-running', () => undefined)
  const { notes, fetchNotes, getNote, createNote, updateNote } = useNotes()
  let timer: ReturnType<typeof setInterval> | undefined

  const linked = computed(() => Boolean(handle.value))

  async function permission() {
    return handle.value?.queryPermission({ mode: 'readwrite' }) ?? 'prompt'
  }

  async function initialize() {
    if (!import.meta.client) return
    if (!window.isSecureContext) {
      status.value = 'insecure-context'
      return
    }
    if (!window.showDirectoryPicker) {
      status.value = await navigator.brave?.isBrave() ? 'brave-unsupported' : 'unsupported'
      return
    }
    try {
      if (!restored.value) {
        const linkedRoot = await stored<LinkedRoot>(CONFIG_KEY)
        handle.value = linkedRoot?.handle
        rootId.value = linkedRoot?.rootId ?? ''
        rootName.value = handle.value?.name ?? ''
        restored.value = true
      }
      if (!handle.value) return
      if (await permission() !== 'granted') {
        status.value = 'permission-needed'
        return
      }
      await sync()
      startPolling()
    } catch (cause) {
      fail(cause)
    }
  }

  async function link() {
    if (!window.isSecureContext) {
      status.value = 'insecure-context'
      return
    }
    if (!window.showDirectoryPicker) {
      status.value = await navigator.brave?.isBrave() ? 'brave-unsupported' : 'unsupported'
      return
    }
    try {
      const selected = await window.showDirectoryPicker({ mode: 'readwrite' })
      if (await selected.requestPermission({ mode: 'readwrite' }) !== 'granted') return
      handle.value = selected
      rootName.value = selected.name
      rootId.value = crypto.randomUUID()
      await store(CONFIG_KEY, { handle: selected, rootId: rootId.value } satisfies LinkedRoot)
      await sync()
      startPolling()
    } catch (cause) {
      if ((cause as DOMException)?.name !== 'AbortError') fail(cause)
    }
  }

  async function grantPermission() {
    if (!handle.value) return
    if (await handle.value.requestPermission({ mode: 'readwrite' }) === 'granted') {
      await sync()
      startPolling()
    }
  }

  async function unlink() {
    stopPolling()
    if (rootId.value) await removeStored(`manifest:${rootId.value}`)
    await removeStored(CONFIG_KEY)
    handle.value = undefined
    rootName.value = ''
    rootId.value = ''
    status.value = 'not-linked'
    lastSyncedAt.value = undefined
    conflicts.value = 0
  }

  function fail(cause: unknown) {
    const name = (cause as DOMException)?.name
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      status.value = 'permission-needed'
      stopPolling()
    } else if (name === 'NotFoundError' || name === 'InvalidStateError') {
      stopPolling()
      status.value = 'error'
    } else {
      status.value = 'error'
    }
    error.value = cause instanceof Error ? cause.message : 'Folder synchronization failed.'
  }

  async function preserveConflict(root: FileSystemDirectoryHandle, path: string, content: string) {
    let copyPath = conflictPath(path)
    let suffix = 2
    while (await currentLocal(root, copyPath) || notes.value.some(note => note.path === copyPath)) {
      copyPath = conflictPath(path).replace(/\.md$/, `-${suffix}.md`)
      suffix++
    }
    await writeLocal(root, copyPath, content)
    await createNote(toImportedNote(copyPath, content), false)
    conflicts.value++
  }

  async function writeCanonicalSafely(root: FileSystemDirectoryHandle, path: string, content: string, expectedHash?: string, sourcePath = path) {
    const current = await currentLocal(root, sourcePath, path)
    if (current && current.hash !== expectedHash) await preserveConflict(root, path, current.content)
    await writeLocal(root, sourcePath, content)
    return { path, sourcePath, content, hash: await contentHash(content) } satisfies LocalEntry
  }

  async function reconcile({ silent = false }: SyncOptions = {}) {
    const root = handle.value
    if (!root) return false
    if (await permission() !== 'granted') {
      status.value = 'permission-needed'
      stopPolling()
      return false
    }
    if (!silent) status.value = 'syncing'
    error.value = undefined
    conflicts.value = 0
    if (!silent) {
      syncProcessed.value = 0
      syncTotal.value = 0
    }
    if (!await fetchNotes()) throw new Error('Could not refresh remote notes before folder synchronization.')
    const localScan = await readLocal(root)
    if (localScan.collisions.size) {
      const paths = [...localScan.collisions.keys()].join(', ')
      throw new Error(`Multiple local files normalize to the same note path: ${paths}`)
    }
    const local = localScan.entries
    const remote = new Map(notes.value
      .filter(note => importNotePath(note.path) === note.path && !note.path.split('/').some(segment => segment.startsWith('.')))
      .map(note => [note.path, note]))
    const manifestKey = `manifest:${rootId.value}`
    const previous = new Map((await stored<ManifestEntry[]>(manifestKey) ?? []).map(entry => [entry.path, entry]))
    const next: ManifestEntry[] = []
    const paths = [...new Set([...local.keys(), ...remote.keys()])].sort()
    if (!silent) syncTotal.value = paths.length

    for (const path of paths) {
      let localEntry = local.get(path)
      let summary = remote.get(path)
      let remoteNote: Note | undefined
      if (summary && localEntry) remoteNote = await getNote(summary.id)
      const action = reconciliationDecision({
        local: Boolean(localEntry), remote: Boolean(summary), localHash: localEntry?.hash,
        remoteHash: remoteNote ? await contentHash(remoteNote.content) : undefined,
        previousLocalHash: previous.get(path)?.localHash,
        previousRemoteEtag: previous.get(path)?.remoteEtag, remoteEtag: summary?.etag
      })

      try {
        if (action === 'create-remote' && localEntry) {
          summary = await createNote(toImportedNote(path, localEntry.content), false)
        } else if (action === 'write-local' && summary) {
          remoteNote ??= await getNote(summary.id)
          summary = remoteNote
          localEntry = await writeCanonicalSafely(root, path, remoteNote.content, localEntry?.hash, localEntry?.sourcePath)
        } else if (action === 'update-remote' && localEntry && summary) {
          summary = await updateNote(summary.id, { ...toImportedNote(path, localEntry.content), etag: summary.etag }, false)
        } else if (action === 'conflict' && localEntry && summary) {
          remoteNote ??= await getNote(summary.id)
          summary = remoteNote
          const current = await currentLocal(root, localEntry.sourcePath, path)
          await preserveConflict(root, path, current?.content ?? localEntry.content)
          localEntry = await writeCanonicalSafely(root, path, remoteNote.content, current?.hash, localEntry.sourcePath)
        }
      } catch (cause) {
        const conflict = cause as { conflict?: boolean }
        if (conflict.conflict && (action === 'create-remote' || action === 'update-remote')) {
          if (!await fetchNotes()) throw new Error(`Could not refresh remote note after an ETag conflict at ${path}.`, { cause })
          const latest = notes.value.find(note => note.path === path)
          if (!latest) throw new Error(`Remote conflict at ${path} could not be resolved.`, { cause })
          const latestNote = await getNote(latest.id)
          const current = await currentLocal(root, localEntry?.sourcePath ?? path, path)
          if (current) await preserveConflict(root, path, current.content)
          localEntry = await writeCanonicalSafely(root, path, latestNote.content, current?.hash, current?.sourcePath)
          next.push({ path, localHash: localEntry.hash, remoteNoteId: latest.id, remoteEtag: latest.etag, lastSync: new Date().toISOString() })
          continue
        }
        throw cause
      } finally {
        if (!silent) syncProcessed.value++
      }

      if (localEntry && summary) next.push({ path, localHash: localEntry.hash, remoteNoteId: summary.id, remoteEtag: summary.etag, lastSync: new Date().toISOString() })
    }
    await store(manifestKey, next)
    if (!await fetchNotes()) throw new Error('Folder changes were applied, but the refreshed remote note list is unavailable.')
    lastSyncedAt.value = new Date().toISOString()
    status.value = 'synced'
    return true
  }

  function sync(options: SyncOptions = {}) {
    if (!handle.value) return Promise.resolve(false)
    if (!running.value) {
      running.value = withCrossTabLock(options)
        .catch((cause) => {
          fail(cause)
          return false
        })
        .finally(() => {
          running.value = undefined
        })
    }
    return running.value
  }

  async function withCrossTabLock(options: SyncOptions) {
    if (!navigator.locks) throw new Error('Safe cross-tab folder locking is unavailable in this browser.')
    return navigator.locks.request(`vautext-folder-sync:${rootId.value}`, { ifAvailable: true }, async (lock) => {
      if (!lock) throw new Error('Folder synchronization is already running in another tab.')
      return reconcile(options)
    })
  }

  function startPolling() {
    if (timer) return
    timer = setInterval(() => void sync({ silent: true }), 5000)
  }
  function stopPolling() {
    if (timer) clearInterval(timer)
    timer = undefined
  }

  onMounted(initialize)
  onBeforeUnmount(stopPolling)

  return { status: readonly(status), rootName: readonly(rootName), linked, lastSyncedAt: readonly(lastSyncedAt), conflicts: readonly(conflicts), syncProcessed: readonly(syncProcessed), syncTotal: readonly(syncTotal), error: readonly(error), initialize, link, grantPermission, unlink, sync }
}
