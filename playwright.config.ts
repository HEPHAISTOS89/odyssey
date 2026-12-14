import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  timeout: 45000,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:44312',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    colorScheme: 'dark',
    launchOptions: {
      executablePath: existsSync(chrome) ? chrome : undefined,
      args: ['--enable-unsafe-swiftshader'],
    },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npx vite preview --host 127.0.0.1 --port 44312 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:44312',
    reuseExistingServer: false,
    timeout: 300000,
  },
  expect: {
    timeout: 10000,
  },
})
