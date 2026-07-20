import { expect, test, type APIRequestContext } from '@playwright/test'
import type { Note, TrashedNoteSummary } from '../shared/contracts/notes'

async function createNote(request: APIRequestContext, input: { title: string, path: string, content: string, tags?: string[] }) {
  const response = await request.post('/api/notes', {
    data: { ...input, tags: input.tags ?? ['e2e'] }
  })
  expect(response.status()).toBe(201)
  const note = await response.json() as Note
  const persisted = await request.get(`/api/notes/${note.id}`)
  expect(persisted.status()).toBe(200)
  return note
}

async function deleteNote(request: APIRequestContext, note: Note) {
  const latest = await request.get(`/api/notes/${note.id}`)
  if (latest.ok()) {
    const current = await latest.json() as Note
    const response = await request.delete(`/api/notes/${note.id}`, {
      headers: { 'If-Match': `"${current.etag}"` }
    })
    if (response.ok()) {
      const trashed = await response.json() as TrashedNoteSummary
      await request.delete(`/api/trash/${trashed.trashId}`, {
        headers: { 'If-Match': `"${trashed.etag}"` }
      })
    }
    return
  }

  const trash = await request.get('/api/trash')
  if (!trash.ok()) return
  const entries = await trash.json() as TrashedNoteSummary[]
  for (const entry of entries.filter(item => item.id === note.id)) {
    await request.delete(`/api/trash/${entry.trashId}`, {
      headers: { 'If-Match': `"${entry.etag}"` }
    })
  }
}

test('switches the interface language and persists the preference', async ({ context, page }) => {
  await page.goto('/')
  await expect(page.locator('[data-vault-hydrated="true"]')).toBeVisible()
  const navigationButton = page.getByRole('button', { name: 'Open note navigation' })
  if (await navigationButton.isVisible()) await navigationButton.click()
  const selector = page.getByRole('combobox', { name: 'Language' })
  await selector.selectOption('es')

  await expect.poll(async () => (await context.cookies()).find(cookie => cookie.name === 'vautext_locale')?.value).toBe('es')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ideas conectadas.')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ideas conectadas.')
})

test('navigates, renders wikilinks, edits, and searches a vault', async ({ page, request }, testInfo) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  const suffix = `${Date.now()}-${testInfo.project.name}`
  const linked = await createNote(request, {
    title: `Linked ${suffix}`,
    path: `e2e/${suffix}/linked.md`,
    content: `# Linked ${suffix}\n\nTarget note.`
  })
  const main = await createNote(request, {
    title: `Main ${suffix}`,
    path: `e2e/${suffix}/main.md`,
    content: `# Main ${suffix}\n\nOpen [[linked|the linked note]].\n\n\`\`\`ts\nconst answer: number = 42\n\`\`\``
  })

  try {
    await page.goto('/notes/new?template=meeting')
    await expect(page.getByRole('button', { name: 'Meeting note' })).toBeVisible()
    await expect(page.getByLabel('Tags')).toHaveValue('meeting')
    await expect(page.getByLabel('Markdown')).toContainText('Attendees')

    await page.goto(`/notes/${main.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`Main ${suffix}`, { timeout: 30_000 })

    await page.keyboard.press('Control+p')
    const commandPalette = page.getByPlaceholder('Type a command…')
    await expect(commandPalette).toBeFocused()
    await expect(page.getByRole('option', { name: /Open today's daily note/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Meeting note/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Browse tags/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Open graph view/ })).toBeVisible()
    await commandPalette.fill('Open a note')
    await expect(page.getByRole('option', { name: /Open a note/ })).toHaveAttribute('data-highlighted')
    await page.keyboard.press('Enter')
    const quickSwitcher = page.getByPlaceholder('Open a note…')
    await expect(quickSwitcher).toBeFocused()
    await quickSwitcher.fill(`Linked ${suffix}`)
    await expect(page.getByRole('option', { name: new RegExp(`Linked ${suffix}`) })).toHaveAttribute('data-highlighted')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(`/notes/${linked.id}`)
    await expect(page.getByRole('heading', { level: 1, name: `Linked ${suffix}`, exact: true }).first()).toBeVisible()

    await page.keyboard.press('Control+o')
    await quickSwitcher.fill(`Main ${suffix}`)
    await expect(page.getByRole('option', { name: new RegExp(`Main ${suffix}`) })).toHaveAttribute('data-highlighted')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(`/notes/${main.id}`)
    await expect(page.getByRole('link', { name: 'the linked note' })).toBeVisible()
    await expect(page.locator('.note-preview .shiki')).toContainText('const answer: number = 42')

    await page.getByRole('button', { name: 'Edit' }).click()
    const editor = page.getByLabel('Markdown')
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    await expect(page.getByRole('button', { name: 'Bold' })).toBeVisible()
    await editor.fill('Select this text to format it.')
    await editor.press('Control+a')
    await expect(page.getByRole('toolbar')).toHaveCount(2)
    const bubbleToolbar = page.getByRole('toolbar').last()
    await expect(bubbleToolbar).toBeInViewport()
    const boldButton = bubbleToolbar.getByRole('button', { name: 'Bold' })
    await expect(boldButton).toBeVisible()
    await expect(boldButton.locator('.iconify')).not.toHaveCSS('mask-image', 'none')

    const attachmentName = `diagram-${suffix}.svg`
    const attachmentPath = `attachments/${attachmentName.toLocaleLowerCase()}`
    const uploadResponse = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes(`/api/assets/${attachmentPath}`))
    await page.locator('input[type="file"]').setInputFiles({
      name: attachmentName,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="purple"/></svg>')
    })
    await uploadResponse
    await expect(page.getByText('Attachment added', { exact: true })).toBeVisible()
    await expect(editor).toContainText(`![[${attachmentPath}]]`)
    await page.getByRole('button', { name: 'Split' }).click()
    await expect(page.locator(`.note-preview img[src="/api/assets/${attachmentPath}"]`)).toBeVisible()

    const saveResponse = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().endsWith(`/api/notes/${main.id}`))
    await editor.fill(`${main.content}\n\nSearch marker ${suffix}.`)
    await saveResponse
    await expect(page.getByText(/Saved \d/)).toBeVisible({ timeout: 15_000 })

    const navigationButton = page.getByRole('button', { name: 'Open note navigation' })
    if (await navigationButton.isVisible()) await navigationButton.click()
    await expect(page.getByRole('tree')).toBeVisible()
    await expect(page.getByRole('treeitem', { name: new RegExp(`Main ${suffix}`) })).toBeVisible()
    const search = page.getByRole('textbox', { name: 'Search notes' })
    await search.fill(`Search marker ${suffix}`)
    await expect(page.getByRole('link', { name: new RegExp(`Main ${suffix}`) })).toBeVisible({ timeout: 30_000 })
    expect(pageErrors).toEqual([])
  } finally {
    await deleteNote(request, main)
    await deleteNote(request, linked)
  }
})

test('renders Mermaid diagrams in note previews', async ({ page, request }, testInfo) => {
  const suffix = `${Date.now()}-${testInfo.project.name}`
  const note = await createNote(request, {
    title: `Mermaid ${suffix}`,
    path: `e2e/${suffix}/mermaid.md`,
    content: '# Diagram\n\n```mermaid\nflowchart LR\n  Start --> Finish\n```'
  })

  try {
    await page.goto(`/notes/${note.id}`)
    const diagram = page.locator('.mermaid-diagram')
    await expect(diagram.locator('svg')).toBeVisible({ timeout: 30_000 })
    await expect(diagram).toContainText('Start')
    await expect(diagram).toContainText('Finish')
    await expect(diagram.locator('script, foreignObject, [onload], [href^="javascript:"]')).toHaveCount(0)
    if (testInfo.project.name === 'chromium') {
      const outline = page.getByRole('navigation', { name: 'Outline' })
      await expect(page.locator('#diagram')).toBeVisible()
      await outline.getByRole('link', { name: 'Diagram' }).click()
      await expect(page).toHaveURL(/#diagram$/)
    }
  } finally {
    await deleteNote(request, note)
  }
})

test('imports text files and skips existing note paths', async ({ page, request }, testInfo) => {
  const suffix = `${Date.now()}-${testInfo.project.name}`.toLocaleLowerCase()
  const existing = await createNote(request, {
    title: `Existing import ${suffix}`,
    path: `existing-${suffix}.md`,
    content: '# Keep this content'
  })
  const importedPaths = [`markdown-${suffix}.md`, `plain-${suffix}.md`]

  try {
    await page.goto('/')
    await expect(page.locator('[data-vault-hydrated="true"]')).toBeAttached()
    const navigationButton = page.getByRole('button', { name: 'Open note navigation' })
    if (await navigationButton.isVisible()) await navigationButton.click()
    await page.getByRole('button', { name: 'Import' }).click()
    await expect(page.getByRole('button', { name: 'Choose files' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Link folder' })).toBeVisible()

    await page.getByLabel('Choose text files to import').setInputFiles([
      {
        name: `markdown-${suffix}.md`,
        mimeType: 'text/markdown',
        buffer: Buffer.from(`---\ntags: [imported, e2e]\n---\n# Markdown ${suffix}\n`)
      },
      {
        name: `plain-${suffix}.txt`,
        mimeType: 'text/plain',
        buffer: Buffer.from(`Plain text ${suffix}`)
      },
      {
        name: `existing-${suffix}.md`,
        mimeType: 'text/markdown',
        buffer: Buffer.from('# This must not replace the existing note')
      }
    ])

    await expect(page.getByText('2 ready, 1 existing or duplicate')).toBeVisible()
    await page.getByRole('button', { name: 'Import 2' }).click()
    await expect(page.getByText('Imported 2; skipped 1')).toBeVisible({ timeout: 30_000 })

    const notes = await request.get('/api/notes')
    const summaries = await notes.json() as Note[]
    expect(importedPaths.every(path => summaries.some(note => note.path === path))).toBe(true)
    const persistedExisting = await request.get(`/api/notes/${existing.id}`)
    expect((await persistedExisting.json() as Note).content).toBe('# Keep this content')
  } finally {
    const notes = await request.get('/api/notes')
    const summaries = await notes.json() as Note[]
    for (const note of summaries.filter(item => importedPaths.includes(item.path))) await deleteNote(request, note)
    await deleteNote(request, existing)
  }
})

test('explores linked notes in the knowledge graph', async ({ page, request }, testInfo) => {
  const suffix = `${Date.now()}-${testInfo.project.name}`
  const target = await createNote(request, {
    title: `Graph Target ${suffix}`,
    path: `e2e/${suffix}/graph-target.md`,
    content: `# Graph Target ${suffix}`
  })
  const source = await createNote(request, {
    title: `Graph Source ${suffix}`,
    path: `e2e/${suffix}/graph-source.md`,
    content: `# Graph Source ${suffix}\n\n[[Graph Target ${suffix}]]`
  })

  try {
    await page.goto('/graph')
    await expect(page).toHaveURL('/graph')
    await expect(page.getByRole('heading', { name: 'Knowledge graph' })).toBeVisible()

    const sourceNode = page.getByRole('link', { name: `Open Graph Source ${suffix}` })
    const targetNode = page.getByRole('link', { name: `Open Graph Target ${suffix}` })
    await expect(sourceNode).toBeVisible()
    await expect(targetNode).toBeVisible()
    await sourceNode.click()
    await expect(page.getByText(`Graph Source ${suffix}`, { exact: true })).toBeVisible()
    await expect(page.getByText(source.path, { exact: true })).toBeVisible()
    await targetNode.press('Enter')
    await expect(page).toHaveURL(`/notes/${target.id}`)
  } finally {
    await deleteNote(request, source)
    await deleteNote(request, target)
  }
})

test('browses notes by tag', async ({ page, request }, testInfo) => {
  const suffix = `${Date.now()}-${testInfo.project.name}`
  const tag = `thread-${suffix}`.toLocaleLowerCase()
  const first = await createNote(request, {
    title: `Tagged First ${suffix}`,
    path: `e2e/${suffix}/tagged-first.md`,
    tags: [tag, 'e2e'],
    content: `# Tagged First ${suffix}`
  })
  const second = await createNote(request, {
    title: `Tagged Second ${suffix}`,
    path: `e2e/${suffix}/tagged-second.md`,
    tags: [tag],
    content: `# Tagged Second ${suffix}`
  })

  try {
    await page.goto(`/tags?tag=${encodeURIComponent(tag)}`)
    await expect(page.getByRole('heading', { name: 'Tags', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: `#${tag}`, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(`Tagged First ${suffix}`) })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp(`Tagged Second ${suffix}`) })).toBeVisible()

    await page.getByRole('link', { name: new RegExp(`Tagged First ${suffix}`) }).click()
    await expect(page).toHaveURL(`/notes/${first.id}`)
    if (testInfo.project.name === 'mobile-chromium') {
      const contextButton = page.getByRole('button', { name: 'Open note context' })
      await expect(contextButton).toBeVisible()
      await contextButton.click()
    }
    await expect(page.getByRole('link', { name: `#${tag}`, exact: true })).toBeVisible()
  } finally {
    await deleteNote(request, first)
    await deleteNote(request, second)
  }
})

test('shows GitHub owner sign-in and redirects registration', async ({ page }) => {
  await page.route('**/api/auth/config', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mode: 'github', authorizeUrl: '/api/auth/github/authorize' }) }))
  await page.route('**/api/auth/session', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Authentication required' }) }))
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByText('Only the configured vault owner can continue.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)

  await page.goto('/register')
  await expect(page).toHaveURL('/login')

  await page.goto('/login?error=wrong_owner')
  await expect(page.getByRole('alert')).toContainText('Account not authorized')
})

test('signs out through the command palette', async ({ page }) => {
  let logoutPosts = 0
  await page.route(/\/api\/auth\/config/, route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mode: 'github', authorizeUrl: '/api/auth/github/authorize' }) }))
  await page.route(/\/api\/auth\/session/, async (route) => {
    if (logoutPosts) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Authentication required' }) })
      return
    }
    await route.continue()
  })
  await page.route(/\/api\/auth\/logout/, async (route) => {
    expect(route.request().method()).toBe('POST')
    logoutPosts += 1
    await route.fulfill({ status: 204 })
  })
  await page.goto('/')
  await expect(page.locator('[data-vault-hydrated="true"]')).toBeAttached()
  await page.keyboard.press('Control+p')
  const palette = page.getByPlaceholder('Type a command…')
  await palette.fill('Sign out')
  await page.getByRole('option', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/login')
  expect(logoutPosts).toBe(1)
})

test('moves a note to trash and restores it', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chromium', 'The local R2 emulator stalls on a second write after restore in the mobile project')
  test.slow()
  const suffix = `${Date.now()}-${testInfo.project.name}`
  let cleaned = false
  const note = await createNote(request, {
    title: `Recoverable ${suffix}`,
    path: `e2e/${suffix}/recoverable.md`,
    content: `# Recoverable ${suffix}\n\nKeep this exact Markdown.`
  })

  try {
    await page.goto(`/notes/${note.id}`)
    await expect(page.getByRole('heading', { name: `Recoverable ${suffix}`, exact: true }).first()).toBeVisible()
    await page.getByRole('button', { name: 'Delete note' }).click()
    const deleteResponse = page.waitForResponse(response => response.request().method() === 'DELETE' && response.url().endsWith(`/api/notes/${note.id}`))
    await page.getByRole('button', { name: 'Move to trash' }).click()
    await deleteResponse
    await expect(page).toHaveURL('/')

    await page.goto('/trash')
    const card = page.getByRole('article').filter({ hasText: `Recoverable ${suffix}` })
    await expect(card).toBeVisible()
    const restoreResponse = page.waitForResponse(response => response.request().method() === 'POST' && response.url().includes('/api/trash/') && response.url().endsWith('/restore'))
    await card.getByRole('button', { name: 'Restore' }).click()
    const restored = await (await restoreResponse).json() as Note
    await expect(card).toBeHidden()
    expect(restored.content).toBe(`# Recoverable ${suffix}\n\nKeep this exact Markdown.`)

    const retrashResponse = await request.delete(`/api/notes/${restored.id}`, {
      headers: { 'If-Match': `"${restored.etag}"` }
    })
    expect(retrashResponse.ok()).toBe(true)
    const trashedAgain = await retrashResponse.json() as TrashedNoteSummary
    const purgeResponse = await request.delete(`/api/trash/${trashedAgain.trashId}`, {
      headers: { 'If-Match': `"${trashedAgain.etag}"` }
    })
    expect(purgeResponse.status()).toBe(204)
    cleaned = true
  } finally {
    if (!cleaned) await deleteNote(request, note)
  }
})

test('deletes a sidebar folder without touching sibling prefixes and empties trash', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chromium', 'Bulk R2 mutations are covered once against the shared local emulator')
  const suffix = `${Date.now()}-${testInfo.project.name}`.toLocaleLowerCase()
  const folder = `Delete-${suffix}`
  const first = await createNote(request, {
    title: `First ${suffix}`,
    path: `${folder}/first.md`,
    content: '# First'
  })
  const second = await createNote(request, {
    title: `Second ${suffix}`,
    path: `${folder}/nested/second.md`,
    content: '# Second'
  })
  const sibling = await createNote(request, {
    title: `Sibling ${suffix}`,
    path: `${folder}-archive/keep.md`,
    content: '# Keep'
  })

  try {
    await page.goto('/')
    await expect(page.locator('[data-vault-hydrated="true"]')).toBeVisible()
    await page.getByRole('button', { name: `Delete folder ${folder}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Move folder to trash?' })).toBeVisible()
    await page.getByRole('button', { name: 'Move to trash' }).click()
    await expect(page.getByText('Moved to Trash', { exact: true })).toBeVisible()

    await expect.poll(async () => (await request.get(`/api/notes/${first.id}`)).status()).toBe(404)
    await expect.poll(async () => (await request.get(`/api/notes/${second.id}`)).status()).toBe(404)
    expect((await request.get(`/api/notes/${sibling.id}`)).status()).toBe(200)

    await page.goto('/trash')
    await page.getByRole('button', { name: 'Empty trash' }).click()
    await expect(page.getByRole('heading', { name: 'Empty Trash permanently?' })).toBeVisible()
    await page.getByRole('button', { name: 'Empty trash' }).last().click()
    await expect(page.getByText('Trash emptied', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Trash is empty' })).toBeVisible()
  } finally {
    await deleteNote(request, first)
    await deleteNote(request, second)
    await deleteNote(request, sibling)
  }
})
