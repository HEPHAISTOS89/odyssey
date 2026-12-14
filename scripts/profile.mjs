import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { preview } from 'vite'

if (!existsSync('dist/index.html')) throw Error('Run npm run build before profiling.')
const host = '127.0.0.1',
  port = 44313
const server = await preview({ preview: { host, port, strictPort: true } })
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
let browser
try {
  browser = await chromium.launch({
    executablePath: existsSync(macChrome) ? macChrome : undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  console.log('Browser:', browser.version(), '1440×900 CSS px at DPR 1 | headless')
  const failures = []
  page.on('pageerror', (e) => failures.push(e.message))
  const rows = []
  for (const [scene, url, camera] of [
    ['overview', '?city=seattle', 'Overview'],
    ['street', '?city=seattle', 'Street'],
    ['three views', '?view=parallel', null],
  ]) {
    await page.goto('http://' + host + ':' + port + '/' + url + '&profile=1')
    await page.waitForFunction(() => performance.getEntriesByName('odyssey-frame').length > 3)
    if (camera) await page.getByRole('button', { name: camera, exact: true }).click()
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    const measurement = await page.evaluate(async () => {
      performance.clearMarks('odyssey-frame')
      await new Promise((resolve) => setTimeout(resolve, 4000))
      const stamps = performance.getEntriesByName('odyssey-frame').map((e) => e.startTime)
      const gaps = stamps
        .slice(1)
        .map((t, i) => t - stamps[i])
        .sort((a, b) => a - b)
      if (!gaps.length) throw Error('No 3D frames submitted')
      return {
        frames: stamps.length,
        submittedHz: Math.round(((stamps.length - 1) * 10000) / (stamps.at(-1) - stamps[0])) / 10,
        p95GapMs: Math.round(gaps[Math.floor(0.95 * gaps.length)] * 10) / 10,
        endTime: document.querySelector('.clock b')?.textContent,
      }
    })
    rows.push({ scene, ...measurement })
  }
  if (failures.length) throw new Error(failures.join('\n'))
  console.table(rows)
  console.log(
    'Counts frame submissions after all scene renders, not displayed frames. Compact mode targets ~30 Hz.',
  )
} finally {
  await browser?.close()
  server.httpServer.close()
}
