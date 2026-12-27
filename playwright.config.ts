import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/build-old.ts',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    ...devices['iPhone 14'],
    // WebKit is what CI runs. E2E_BROWSER=chromium is for machines without it and is not a WebKit pass.
    browserName: process.env.E2E_BROWSER === 'chromium' ? 'chromium' : 'webkit',
    trace: 'off',
  },
})
