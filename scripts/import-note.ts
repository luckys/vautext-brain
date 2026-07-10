import matter from 'gray-matter'
import { basename } from 'node:path'
import type { CreateNoteRequest } from '../shared/contracts/notes'

function normalizeTags(value: unknown): string[] {
  const tags = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : []

  return [...new Set(tags
    .filter((tag): tag is string => typeof tag === 'string')
    .map(tag => tag.trim().replace(/^#/, ''))
    .filter(Boolean))]
}

export function toNoteInput(relativePath: string, source: string): CreateNoteRequest {
  const parsed = matter(source)
  const frontmatterTitle = typeof parsed.data.title === 'string' ? parsed.data.title.trim() : ''
  const headingTitle = source.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? ''
  const filenameTitle = basename(relativePath, '.md').replaceAll('-', ' ').replaceAll('_', ' ')

  return {
    title: frontmatterTitle || headingTitle || filenameTitle,
    path: relativePath.replaceAll('\\', '/'),
    tags: normalizeTags(parsed.data.tags),
    content: source
  }
}

export function safeVaultUrl(value: string, hasAccessCredentials: boolean): URL {
  const url = new URL(value)
  if (url.username || url.password) throw new Error('The vault URL must not contain credentials')
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (hasAccessCredentials && url.protocol !== 'https:') throw new Error('Cloudflare Access credentials require HTTPS')
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) throw new Error('A non-loopback vault URL requires HTTPS')
  return url
}
