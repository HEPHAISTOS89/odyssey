import { defineConfig } from '@playwright/test'

// The same journeys in Chrome, Firefox and WebKit, against a build that already exists in `dist`
// (or in CROSS_DIST), on the port the journeys treat as first-party. `npm run e2e` stays the Chrome gate and is
// the only one that builds; the two cannot run at the same time.
const port = Number(process.env.CROSS_PORT ?? 44312)
const dist = process.env.CROSS_DIST ?? 'dist'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  timeout: 90000,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    colorScheme: 'dark',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { channel: 'chrome', launchOptions: { args: ['--enable-unsafe-swiftshader'] } } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort --bypass-lock --outDir ${dist}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60000,
  },
  expect: { timeout: 20000 },
})
