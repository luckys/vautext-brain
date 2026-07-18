import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e-auth',
  timeout: 30_000,
  reporter: process.env.CI ? 'github' : 'line',
  use: {
    baseURL: 'http://127.0.0.1:3031',
    serviceWorkers: 'block',
    ...devices['Desktop Chrome']
  },
  webServer: {
    command: 'NUXT_UNAUTHENTICATED_TEST_MODE=true pnpm exec nuxt dev . --host=127.0.0.1 --port=3031',
    url: 'http://127.0.0.1:3031/login',
    reuseExistingServer: false,
    timeout: 120_000
  }
})
