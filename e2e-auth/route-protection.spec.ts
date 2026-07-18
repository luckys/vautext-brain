import { expect, test } from '@playwright/test'

test('protects application routes without the local auth bypass', async ({ page }) => {
  await page.goto('/tags?tag=private')
  await expect(page).toHaveURL('/login?redirect=/tags?tag=private')
  await expect(page.getByRole('heading', { name: 'Tags', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()

  await page.goto('/register')
  await expect(page).toHaveURL('/login')

  const response = await page.goto('/login')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible()
})
