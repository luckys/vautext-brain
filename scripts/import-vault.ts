import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extname, relative, resolve } from 'node:path'
import process from 'node:process'
import type { CreateNoteRequest, Note, NoteSummary } from '../shared/contracts/notes'
import type { AssetSummary } from '../shared/contracts/assets'
import { safeVaultUrl, toNoteInput } from './import-note'
import { isAttachmentTarget, parseWikilinks } from '../shared/utils/wikilinks'

interface ImportCounts {
  created: number
  updated: number
  unchanged: number
}

interface ImportResult { notes: ImportCounts, assets: ImportCounts }

let approvedOrigin = ''

function option(name: string) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

async function vaultFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries
    .filter(entry => !entry.name.startsWith('.'))
    .map(async (entry) => {
      const path = resolve(directory, entry.name)
      if (entry.isDirectory()) return vaultFiles(path)
      return entry.isFile() ? [path] : []
    }))
  return files.flat()
}

function relativeVaultPath(root: string, file: string) {
  return relative(root, file).replaceAll('\\', '/')
}

function assetUrl(baseUrl: string, path: string) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/')
  return new URL(`/api/assets/${encodedPath}`, baseUrl).toString()
}

function assetMimeType(path: string) {
  const types: Record<string, string> = {
    '.avif': 'image/avif', '.css': 'text/css', '.csv': 'text/csv', '.gif': 'image/gif', '.html': 'text/html',
    '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript', '.json': 'application/json',
    '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.pdf': 'application/pdf', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.webm': 'video/webm', '.webp': 'image/webp', '.wav': 'audio/wav', '.xml': 'application/xml', '.zip': 'application/zip'
  }
  return types[extname(path).toLowerCase()] ?? 'application/octet-stream'
}

function accessHeaders(url: string): Record<string, string> {
  if (new URL(url).origin !== approvedOrigin) throw new Error('Refusing to send credentials to an unexpected origin')
  const clientId = process.env.CLOUDFLARE_ACCESS_CLIENT_ID
  const clientSecret = process.env.CLOUDFLARE_ACCESS_CLIENT_SECRET
  if (!clientId && !clientSecret) return {}
  if (!clientId || !clientSecret) throw new Error('Both Cloudflare Access credentials are required')
  return {
    'CF-Access-Client-Id': clientId,
    'CF-Access-Client-Secret': clientSecret
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    redirect: 'error',
    headers: { ...accessHeaders(url), ...init.headers }
  })
  if (!response.ok) {
    const detail = await response.text()
    throw new Error(`${response.status} ${response.statusText}: ${detail}`)
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

function sameNote(note: Note, input: CreateNoteRequest) {
  const expectedLinks = [...new Set(parseWikilinks(input.content).filter(link => !isAttachmentTarget(link.target)).map(link => link.target))]
  return note.title === input.title
    && note.path === input.path
    && note.content === input.content
    && note.tags.length === input.tags.length
    && note.tags.every((tag, index) => tag === input.tags[index])
    && (note.linksTruncated === true || (note.links.length === expectedLinks.length
      && note.links.every((link, index) => link === expectedLinks[index])))
}

async function importVault(vaultPath: string, baseUrl: string): Promise<ImportResult> {
  const root = resolve(vaultPath)
  const notesUrl = new URL('/api/notes', baseUrl).toString()
  const assetsUrl = new URL('/api/assets', baseUrl).toString()
  const existing = await request<NoteSummary[]>(notesUrl)
  const existingAssets = await request<AssetSummary[]>(assetsUrl)
  const byPath = new Map(existing.map(note => [note.path, note]))
  const assetsByPath = new Map(existingAssets.map(asset => [asset.path, asset]))
  const result: ImportResult = {
    notes: { created: 0, updated: 0, unchanged: 0 },
    assets: { created: 0, updated: 0, unchanged: 0 }
  }

  for (const file of await vaultFiles(root)) {
    const path = relativeVaultPath(root, file)
    if (!path.endsWith('.md')) {
      const content = await readFile(file)
      const contentHash = createHash('sha256').update(content).digest('hex')
      const current = assetsByPath.get(path)
      if (current?.contentHash === contentHash) {
        result.assets.unchanged++
        continue
      }
      await request<AssetSummary>(assetUrl(baseUrl, path), {
        method: 'PUT',
        headers: { 'Content-Type': assetMimeType(path) },
        body: content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer
      })
      if (current) result.assets.updated++
      else result.assets.created++
      continue
    }

    const input = toNoteInput(path, await readFile(file, 'utf8'))
    const summary = byPath.get(input.path)
    if (!summary) {
      await request<Note>(notesUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input)
      })
      result.notes.created++
      continue
    }

    const noteUrl = new URL(`/api/notes/${summary.id}`, baseUrl).toString()
    const current = await request<Note>(noteUrl)
    if (sameNote(current, input)) {
      result.notes.unchanged++
      continue
    }
    await request<Note>(noteUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': `"${current.etag}"` },
      body: JSON.stringify(input)
    })
    result.notes.updated++
  }

  return result
}

const arguments_ = process.argv.slice(2)
const vaultPath = arguments_[0] === '--' ? arguments_[1] : arguments_[0]
const baseUrl = option('--url') ?? process.env.OPEN_VAULT_URL
if (!vaultPath || vaultPath.startsWith('--') || !baseUrl) {
  throw new Error('Usage: pnpm import:vault -- <vault-path> --url <open-vault-url>')
}

const hasAccessCredentials = Boolean(process.env.CLOUDFLARE_ACCESS_CLIENT_ID || process.env.CLOUDFLARE_ACCESS_CLIENT_SECRET)
const vaultUrl = safeVaultUrl(baseUrl, hasAccessCredentials)
approvedOrigin = vaultUrl.origin

const result = await importVault(vaultPath, vaultUrl.toString())
console.log(`Import complete: notes ${result.notes.created} created, ${result.notes.updated} updated, ${result.notes.unchanged} unchanged; assets ${result.assets.created} created, ${result.assets.updated} updated, ${result.assets.unchanged} unchanged`)
