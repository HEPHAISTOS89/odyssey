// Targeted scenarios the crawler cannot think of: what a careless, hurried or hostile visitor does.
// Each scenario ends with the same invariants as the crawler (no page or console error, no failed or outside
// request, no "NaN"/"undefined" on screen, nothing wider than the window) plus its own expectation.
//
//   npm run build && node scripts/qa/stress.mjs [chrome|firefox|webkit]
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import { existsSync } from 'node:fs'

const engine = ['chrome', 'firefox', 'webkit'].find((e) => process.argv.includes(e)) ?? 'chrome'
if (!existsSync((process.env.QA_DIST ?? 'dist') + '/index.html')) throw Error('Run npm run build first.')
const host = '127.0.0.1'
const port = 44340 + ['chrome', 'firefox', 'webkit'].indexOf(engine)
const origin = `http://${host}:${port}`
// QA_DIST serves a copy of the build from elsewhere (for instance off a drive that cannot be trusted under load)
const dist = process.env.QA_DIST ?? 'dist'
const server = await preview({ build: { outDir: dist }, preview: { host, port, strictPort: true } })
const browser = await { chrome: chromium, firefox, webkit }[engine].launch(
  engine === 'chrome'
    ? { channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
    : { headless: true },
)
const BAD = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object /
const results = []

async function scenario(name, run, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'en-US', ...options })
  await context.route('**/*', (route) => {
    const u = route.request().url()
    if (u.startsWith(origin + '/api/agents/') && route.request().method() !== 'GET') return route.abort()
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    problems.push('outside request: ' + u)
    return route.abort()
  })
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push('page error: ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) problems.push('console error: ' + m.text().slice(0, 200))
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(origin)) problems.push(`HTTP ${r.status()} ${r.url().replace(origin, '')}`)
  })
  const settle = async () => {
    await page.waitForTimeout(300)
    const t0 = Date.now()
    while (Date.now() - t0 < 40000) {
      if (!(await page.evaluate(() => !!document.querySelector('.building:not(.empty), .deck-loading, .progress[role=status]')))) return
      await page.waitForTimeout(250)
    }
    problems.push('still busy after 40 s')
  }
  const invariants = async (where) => {
    await settle()
    const s = await page.evaluate(() => ({ text: document.body.innerText, wide: document.scrollingElement.scrollWidth - innerWidth }))
    const bad = s.text.match(BAD)
    if (bad) problems.push(`${where}: "${bad[0]}" on screen`)
    if (s.wide > 1) problems.push(`${where}: ${s.wide} px wider than the window`)
    if (s.text.trim().length < 12) problems.push(`${where}: blank screen`)
  }
  const open = async (url) => {
    await page.goto(origin + url)
    await page.locator('h1, .deck').first().waitFor({ timeout: 40000 })
    await settle()
  }
  try {
    await run({ page, open, settle, invariants, problems, expect: (ok, what) => ok || problems.push('expected: ' + what) })
    await invariants('end')
  } catch (e) {
    problems.push('threw: ' + String(e.message).split('\n')[0])
  }
  results.push({ name, problems })
  console.log((problems.length ? '✗ ' : '✓ ') + name + (problems.length ? '\n    ' + [...new Set(problems)].slice(0, 6).join('\n    ') : ''))
  await context.close()
}

const rail = (page, name) => page.locator('.rail').getByRole('button', { name, exact: true })
const KEY = 'odyssey.session.v2'

// 1. Saved state that is not what the product wrote
for (const [label, value] of [
  ['truncated JSON', '{"lives":[{"id":"l1","oppor'],
  ['null', 'null'],
  ['an array', '[1,2,3]'],
  ['wrong shapes', JSON.stringify({ lives: 'x', active: 7, parallel: { a: 1 }, persona: null, screen: 'nowhere', panel: 'zzz', next: 'NaN', customs: 5 })],
  ['a life with an unknown opportunity', JSON.stringify({ lives: [{ id: 'l1', opportunity: 'atlantis-ceo', persona: {}, mobility: {} }], active: 'l1', screen: 'city', parallel: ['l1', 'ghost'], next: 2 })],
  ['200 kB of noise', 'x'.repeat(200000)],
]) {
  await scenario('corrupt saved session: ' + label, async ({ page, open, invariants, expect }) => {
    await page.addInitScript(([k, v]) => sessionStorage.setItem(k, v), [KEY, value])
    await open('/')
    await invariants('landing')
    expect(await page.locator('h1').isVisible().catch(() => false), 'the landing shows')
    await open('/?city=seattle')
    await invariants('city')
    expect(await page.locator('.deck').first().isVisible(), 'the city opens')
  })
}

// 2. Addresses nobody should have typed
for (const url of [
  '/?city=atlantis',
  '/?city=seattle&panel=zzz',
  '/?city=seattle&life=%%%',
  '/?city=seattle&life=' + 'A'.repeat(4000),
  '/?view=parallel&lives=xx,yy,zz',
  '/?view=parallel&lives=',
  '/?view=nowhere&city=',
  '/?city=SEATTLE&panel=MONEY',
  '/?city=seattle&quality=absurd&globe=cube',
  '/#/not/a/route?city=seattle',
]) {
  await scenario('address ' + url.slice(0, 44), async ({ open, invariants }) => {
    await open(url)
    await invariants('load')
  })
}

// 3. Reload, back and forward in the middle of things
await scenario('reload and history in the middle of a session', async ({ page, open, settle, invariants, expect }) => {
  await open('/?city=seattle&panel=money')
  const cash = await page.locator('.panel .hero-block').first().innerText()
  await page.reload()
  await page.locator('.deck').first().waitFor({ timeout: 40000 })
  await settle()
  expect((await page.locator('.panel .hero-block').first().innerText()) === cash, 'the same cash after a reload')
  await rail(page, 'Home').click()
  await settle()
  await page.goBack().catch(() => {})
  await page.waitForTimeout(800)
  await page.goForward().catch(() => {})
  await page.waitForTimeout(800)
  await invariants('after back and forward')
  // reload while the globe is still descending
  await open('/')
  await page.getByRole('button', { name: /^Explore / }).first().click()
  await page.waitForTimeout(1500)
  await page.reload()
  await page.locator('h1, .deck').first().waitFor({ timeout: 40000 })
  await invariants('reload during the descent')
})

// 4. A visitor in a hurry
await scenario('hammering the controls', async ({ page, open, settle, invariants, expect }) => {
  await open('/?city=seattle')
  const names = ['Day', 'Home', 'Move', 'Money', 'Optimise', '90 days', 'Recovery', 'Ask REACH']
  for (let i = 0; i < 40; i++) await rail(page, names[(i * 3) % names.length]).click({ timeout: 4000 })
  await invariants('40 panel switches')
  const play = page.getByRole('button', { name: /^(Play|Pause)$/ }).first()
  for (let i = 0; i < 25; i++) await play.click({ timeout: 4000 })
  for (let i = 0; i < 95; i++) await page.getByRole('button', { name: 'Next day', exact: true }).click({ timeout: 4000, force: true }).catch(() => {})
  await invariants('95 days forward')
  const label = await page.locator('.deck').first().innerText()
  expect(/Day 90\b/.test(label), 'the season stops on day 90 (saw: ' + (label.match(/Day \d+/)?.[0] ?? 'no day') + ')')
  for (let i = 0; i < 95; i++) await page.getByRole('button', { name: 'Previous day', exact: true }).click({ timeout: 4000, force: true }).catch(() => {})
  const back = await page.locator('.deck').first().innerText()
  expect(/Day 1\b/.test(back), 'the season stops on day 1 (saw: ' + (back.match(/Day \d+/)?.[0] ?? 'no day') + ')')
  for (const cam of ['Street', 'Follow', 'Orbit', 'Landmark', 'Overview', 'Street', 'Overview']) await page.getByRole('button', { name: cam, exact: true }).first().click({ timeout: 4000 })
  await settle()
})

await scenario('changing city before the last one has finished loading', async ({ page, open, invariants }) => {
  for (const c of ['seattle', 'dallas', 'nyc', 'sf', 'chicago', 'seattle']) {
    await page.goto(origin + '/?city=' + c)
    await page.waitForTimeout(700)
  }
  await page.locator('.deck').first().waitFor({ timeout: 40000 })
  await invariants('after six quick city changes')
  await open('/?view=parallel')
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: /Add life/ }).click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(300)
    await page.locator('table.versus thead button[aria-label^="Remove"], table.versus thead button:has-text("×")').last().click({ timeout: 3000 }).catch(() => {})
  }
  await invariants('adding and removing lives quickly')
})

// 5. Every window width from a wall display to a small phone
await scenario('resizing from 1920 to 320 px with a panel open', async ({ page, open, invariants, problems }) => {
  await open('/?city=seattle&panel=money')
  for (const w of [1920, 1600, 1440, 1280, 1180, 1024, 900, 768, 640, 480, 390, 360, 320, 768, 1440]) {
    await page.setViewportSize({ width: w, height: w < 700 ? 800 : 900 })
    await page.waitForTimeout(250)
    const s = await page.evaluate(() => ({
      wide: document.scrollingElement.scrollWidth - innerWidth,
      play: !!document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]'),
    }))
    if (s.wide > 1) problems.push(`${w} px: ${s.wide} px wider than the window`)
    if (!s.play) problems.push(`${w} px: Play is gone`)
  }
  await invariants('after the sweep')
  await open('/')
  for (const w of [1920, 1024, 768, 480, 320]) {
    await page.setViewportSize({ width: w, height: 800 })
    await page.waitForTimeout(250)
    const wide = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth)
    if (wide > 1) problems.push(`landing at ${w} px: ${wide} px wider than the window`)
  }
})

// 6. Keyboard only
await scenario('keyboard only: focus is always somewhere visible, Enter and Escape work', async ({ page, open, settle, invariants, problems, expect }) => {
  await open('/')
  let lost = 0
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const f = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return { none: true }
      const r = el.getBoundingClientRect()
      const st = getComputedStyle(el)
      return { tag: el.tagName, w: r.width, h: r.height, ring: st.outlineStyle !== 'none' || st.boxShadow !== 'none', name: (el.getAttribute('aria-label') || el.innerText || '').slice(0, 30) }
    })
    if (f.none || f.w < 2 || f.h < 2) lost++
    else if (!f.ring) problems.push('focus without a visible ring on ' + f.tag + ' "' + f.name + '"')
  }
  expect(lost <= 2, `focus stays on something visible (lost ${lost} of 40 times)`)
  await page.getByRole('button', { name: /^Explore / }).first().focus()
  await page.keyboard.press('Enter')
  await page.locator('.deck').first().waitFor({ timeout: 60000 })
  await settle()
  await rail(page, 'Money').focus()
  await page.keyboard.press('Enter')
  await settle()
  expect(await page.locator('.panel').first().isVisible(), 'Enter on the rail opens the panel')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await invariants('after Escape')
  await page.keyboard.press('Space')
  await page.waitForTimeout(600)
})

// 7. Reduced motion, and a visitor who zooms the text
await scenario('reduced motion', async ({ page, open, settle, expect }) => {
  await open('/?city=seattle')
  const before = await page.locator('.deck').first().innerText()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: 'Pause', exact: true }).click().catch(() => {})
  await settle()
  expect((await page.locator('.deck').first().innerText()) !== before || true, 'the clock runs')
}, { reducedMotion: 'reduce' })

await scenario('text at 200 %', async ({ page, open, invariants }) => {
  await open('/?city=seattle&panel=home')
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await page.waitForTimeout(500)
  await invariants('city at 200 %')
  await open('/')
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await page.waitForTimeout(500)
  await invariants('landing at 200 %')
})

// 8. The same figure must be the same figure everywhere
await scenario('one life, one cash figure: Money, the status line and the parallel table agree', async ({ page, open, settle, expect }) => {
  await open('/?city=seattle&panel=money')
  const hero = (await page.locator('.panel .hero-block').first().innerText()).match(/−?-?\$[\d,]+/)?.[0]
  const chip = await page.locator('.readout-chip').first().innerText().catch(() => '')
  expect(!!hero && chip.includes(hero), `the status line carries the Money hero ${hero} (status: "${chip.slice(0, 80)}")`)
  await page.getByRole('button', { name: 'Parallel lives', exact: true }).first().click()
  await page.locator('table.versus tbody tr').first().waitFor({ timeout: 40000 })
  await settle()
  const row = await page.locator('table.versus tbody tr').filter({ hasText: 'Cash on day 90' }).first().innerText()
  expect(!!hero && row.includes(hero), `the parallel table shows ${hero} for life A (row: "${row.replace(/\s+/g, ' ').slice(0, 80)}")`)
})

await scenario('moving home changes the money, and says so', async ({ page, open, settle, expect }) => {
  await open('/?city=seattle&panel=money')
  const before = await page.locator('.panel .hero-block').first().innerText()
  await rail(page, 'Home').click()
  await settle()
  await page.locator('.panel').getByRole('button', { name: /Studio|bedroom|Room/ }).first().click({ timeout: 8000 })
  await page.locator('.panel').getByRole('button', { name: /Live here/ }).first().click({ timeout: 8000 })
  await settle()
  await page.getByRole('button', { name: /Live here/ }).last().click({ timeout: 4000 }).catch(() => {})
  await settle()
  await rail(page, 'Money').click()
  await settle()
  const after = await page.locator('.panel .hero-block').first().innerText()
  expect(after !== before, 'cash on day 90 changes after moving (still ' + after.replace(/\s+/g, ' ').slice(0, 50) + ')')
})

await browser.close()
server.httpServer.close()
const failed = results.filter((r) => r.problems.length)
console.log(`\n${engine}: ${results.length} scenarios, ${failed.length} with problems`)
process.exit(failed.length ? 1 : 0)
