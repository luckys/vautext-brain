import { expect, test, type APIRequestContext } from '@playwright/test'
import type { Note, TrashedNoteSummary } from '../shared/contracts/notes'

async function createNote(request: APIRequestContext, input: { title: string, path: string, content: string }) {
  const response = await request.post('/api/notes', {
    data: { ...input, tags: ['e2e'] }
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
