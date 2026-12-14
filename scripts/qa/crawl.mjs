// Exploratory crawler: uses the product like a tester who presses everything.
//
// For every screen it opens, it lists what a person can act on (buttons, tabs, links, disclosures, fields, selects,
// sliders, checkboxes), acts on each one it has not tried yet, and after every action checks what must always hold:
// no page error, no console error, no failed or third-party request, no "NaN" or "undefined" on screen, no blank
// page, nothing wider than the window, and nothing left busy. Controls that appear after an action are tried too.
// Fields get hostile values. A finding carries the path of actions that led to it, so it can be replayed.
//
//   npm run build && node scripts/qa/crawl.mjs [chrome|firefox|webkit] [--only landing,city-day] [--out dir]
//
// It needs the build in dist/ and serves it itself. Requests to other hosts are blocked, and reported.
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const engine = ['chrome', 'firefox', 'webkit'].find((e) => args.includes(e)) ?? 'chrome'
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null)
const only = flag('--only')?.split(',')
const out = flag('--out') ?? 'reports/crawl-' + engine
const phone = args.includes('--phone')
const cap = Number(flag('--cap') ?? 260)
if (!existsSync((process.env.QA_DIST ?? 'dist') + '/index.html')) throw Error('Run npm run build first.')
mkdirSync(out, { recursive: true })

const host = '127.0.0.1'
const port = 44330 + ['chrome', 'firefox', 'webkit'].indexOf(engine) + (phone ? 5 : 0)
const origin = `http://${host}:${port}`
// QA_DIST serves a copy of the build from elsewhere (for instance off a drive that cannot be trusted under load)
const dist = process.env.QA_DIST ?? 'dist'
const server = await preview({ build: { outDir: dist }, preview: { host, port, strictPort: true } })

const panels = ['day', 'home', 'move', 'money', 'plan', 'season', 'recover', 'ask']
const roots = [
  { name: 'landing', url: '/' },
  { name: 'city', url: '/?city=seattle' },
  ...panels.map((p) => ({ name: 'city-' + p, url: '/?city=seattle&panel=' + p })),
  { name: 'city-nyc-home', url: '/?city=nyc&panel=home' },
  { name: 'city-sf-money', url: '/?city=sf&panel=money' },
  { name: 'city-chicago-plan', url: '/?city=chicago&panel=plan' },
  { name: 'city-dallas-recover', url: '/?city=dallas&panel=recover' },
  { name: 'parallel', url: '/?view=parallel' },
  { name: 'city-flat', url: '/?city=seattle&globe=flat' },
].filter((r) => !only || only.includes(r.name))

const launch = { chrome: chromium, firefox, webkit }[engine]
const browser = await launch.launch(
  engine === 'chrome'
    ? { channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
    : { headless: true },
)

const BAD_TEXT = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object |\bnull\b|\$\s*-\s*-|−\s*−\$/
const hostile = ['', '0', '-5', '999999999', 'abc', '1e12', '0.0001', '   ']
const findings = []
let actions = 0

/** Everything a person can act on, each with a key that survives a reload. */
const collect = (page) =>
  page.evaluate(() => {
    const sel =
      'button, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=menuitem], [role=option], a[href], summary, input, select, textarea'
    const seen = new Map()
    const list = []
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      if (r.width < 2 || r.height < 2 || style.visibility === 'hidden' || style.display === 'none') continue
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue
      // only what is on top at its own centre can be clicked by a person
      const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2))
      const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))
      const inView = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
      const tag = el.tagName.toLowerCase()
      const type = el.getAttribute('type') ?? ''
      const role = el.getAttribute('role') ?? tag
      const label =
        el.getAttribute('aria-label') ||
        (el.labels?.[0]?.innerText ?? '') ||
        el.getAttribute('title') ||
        (el.innerText ?? '').trim().replace(/\s+/g, ' ').slice(0, 48) ||
        el.getAttribute('placeholder') ||
        el.getAttribute('name') ||
        el.id ||
        el.className
      // numbers inside names change from run to run (prices, counts): key on the words
      const stable = String(label).replace(/[\d,.$]+/g, '#').replace(/[^\p{L}\p{N}#]+/gu, '_').slice(0, 60)
      const base = [role, type, stable].join('|')
      const n = seen.get(base) ?? 0
      seen.set(base, n + 1)
      if (n >= 2) continue // the first two of a repeated row are enough
      const key = base + '|' + n
      el.setAttribute('data-crawl', key)
      list.push({ key, tag, type, role, label: String(label), href: el.getAttribute('href'), inView, cx, cy, modal: !!el.closest('dialog[open], [role=dialog], [aria-modal=true]'), panel: !!el.closest('.panel') })
    }
    return list
  })

async function settle(page) {
  // let the interface answer, then wait for anything that says it is busy
  await page.waitForTimeout(350)
  const t0 = Date.now()
  while (Date.now() - t0 < 30000) {
    const busy = await page.evaluate(
      () => !!document.querySelector('.building:not(.empty), .deck-loading, [aria-busy=true], .progress[role=status]'),
    )
    if (!busy) return true
    await page.waitForTimeout(250)
  }
  return false
}

async function ready(page, root) {
  await page.goto(origin + root.url)
  await page.waitForLoadState('load')
  if (root.name === 'landing') await page.locator('h1').waitFor({ timeout: 30000 })
  else await page.locator('.deck').first().waitFor({ timeout: 40000 })
  return settle(page)
}

for (const root of roots) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    locale: 'en-US',
    ...(phone ? { hasTouch: true, isMobile: engine !== 'firefox' } : {}),
  })
  const blocked = []
  await context.route('**/*', (route) => {
    const u = route.request().url()
    // the local bridge would spend the owner's own model subscription: a crawler never calls a model
    if (u.startsWith(origin + '/api/agents/') && route.request().method() !== 'GET') {
      blocked.push('model call through the local bridge: ' + u.replace(origin, ''))
      return route.abort()
    }
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
    blocked.push(u)
    return route.abort()
  })
  const page = await context.newPage()
  let errors = []
  page.on('pageerror', (e) => errors.push('page error: ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errors.push('console error: ' + m.text().slice(0, 300))
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(origin)) errors.push(`HTTP ${r.status()}: ${r.url().replace(origin, '')}`)
  })
  page.on('dialog', (d) => {
    errors.push('native dialog: ' + d.message().slice(0, 120))
    d.dismiss().catch(() => {})
  })

  const path = []
  const report = async (kind, detail, extra = {}) => {
    const n = findings.length + 1
    const shot = join(out, `${String(n).padStart(3, '0')}-${root.name}.png`)
    await page.screenshot({ path: shot }).catch(() => {})
    findings.push({ n, root: root.name, kind, detail, path: [...path], shot, ...extra })
    console.log(`  ! ${kind}: ${String(detail).slice(0, 160)}  [${path.slice(-3).join(' → ')}]`)
  }
  const check = async (what) => {
    const idle = await settle(page)
    if (!idle) await report('still busy after 30 s', what)
    for (const e of errors) await report('error', e)
    errors = []
    for (const u of blocked.splice(0)) await report('request blocked by the crawler', u, { info: true })
    const state = await page.evaluate(() => ({
      // what a person reads: not the developer's trace of tool calls, where raw JSON (with its nulls) is the point
      text: (() => {
        const hidden = [...document.querySelectorAll('pre, code, .trace, .trace-list, details:not([open]) > :not(summary)')]
        const was = hidden.map((e) => e.style.display)
        hidden.forEach((e) => (e.style.display = 'none'))
        const t = document.body.innerText
        hidden.forEach((e, i) => (e.style.display = was[i]))
        return t
      })(),
      wide: document.scrollingElement.scrollWidth - innerWidth,
      empty: !document.querySelector('h1, .deck, .parallel, dialog[open], [role=dialog]'),
      url: location.pathname + location.search,
    }))
    const bad = state.text.match(BAD_TEXT)
    if (bad) {
      const i = state.text.indexOf(bad[0])
      await report('bad text on screen', state.text.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' '))
    }
    if (state.wide > 1) await report('wider than the window', state.wide + ' px')
    if (state.empty || state.text.trim().length < 12) await report('blank screen', state.url)
    return state
  }

  console.log(`\n== ${root.name}  (${engine}${phone ? ', phone' : ''})`)
  if (!(await ready(page, root))) await report('still busy after 30 s', 'on load')
  await check('load')
  const done = new Set()
  let guard = 0
  while (guard++ < cap) {
    const items = await collect(page)
    // an open sheet or dialog is in front: finish what is in it, then close it, before anything behind it
    const modal = items.some((i) => i.modal)
    // what closes or leaves a surface waits until everything on that surface has been tried; an open panel is
    // explored before the chrome around it, so its controls are reached before something else replaces it
    const closer = (i) => /^(close|back to|start over|done|cancel)\b/i.test(i.label.trim())
    const todo = items.filter((i) => !done.has(i.key) && (!modal || i.modal))
    const rank = (i) => (closer(i) ? 4 : 0) + (i.modal ? 0 : i.panel ? 1 : 2)
    const next = todo.sort((a, b) => rank(a) - rank(b))[0]
    if (!next && modal) {
      path.push('(Escape)')
      await page.keyboard.press('Escape')
      await check('close the sheet')
      const still = (await collect(page)).some((i) => i.modal)
      if (still) {
        await report('a sheet that Escape does not close', path.slice(-2).join(' → '))
        if (!(await ready(page, root))) await report('still busy after 30 s', 'on reload')
      }
      continue
    }
    if (!next) break
    done.add(next.key)
    const name = `${next.role}${next.type ? ':' + next.type : ''} "${next.label.slice(0, 40)}"`
    path.push(name)
    actions++
    if (args.includes('--verbose')) console.log('   · ' + name + (next.modal ? '  (in sheet)' : ''))
    const el = page.locator(`[data-crawl="${next.key.replace(/"/g, '\\"')}"]`).first()
    try {
      if (next.tag === 'a' && next.href && /^https?:/.test(next.href) && !next.href.startsWith(origin)) {
        // an outside link is not followed; it must open elsewhere and say nothing about where it came from
        const ok = await el.evaluate((a) => a.target === '_blank' && /noreferrer|noopener/.test(a.rel))
        if (!ok) await report('outside link without target=_blank rel=noreferrer', next.href)
      } else if (next.tag === 'select') {
        const values = await el.evaluate((s) => [...s.options].filter((o) => !o.disabled).map((o) => o.value))
        for (const v of values.slice(0, 8)) {
          await el.selectOption(v, { timeout: 4000 })
          await check(`${name} = ${v}`)
        }
        if (values.length) await el.selectOption(values[0], { timeout: 4000 }).catch(() => {})
      } else if (next.tag === 'input' && next.type === 'range') {
        const [min, max] = await el.evaluate((r) => [r.min || '0', r.max || '100'])
        for (const v of [min, max, String((Number(min) + Number(max)) / 2)]) {
          await el.fill(v, { timeout: 4000 })
          await check(`${name} = ${v}`)
        }
      } else if (next.tag === 'input' && ['checkbox', 'radio'].includes(next.type)) {
        await el.click({ timeout: 4000, force: true })
        await check(name)
        if (next.type === 'checkbox') {
          await el.click({ timeout: 4000, force: true })
          await check(name + ' (back)')
        }
      } else if ((next.tag === 'input' && !['button', 'submit', 'file', 'color'].includes(next.type)) || next.tag === 'textarea') {
        const before = await el.inputValue().catch(() => '')
        const values = next.type === 'date' ? ['', '2026-02-29', '2027-12-31', '1999-01-01'] : hostile
        for (const v of values) {
          await el.fill(v, { timeout: 4000 }).catch(() => {})
          await el.blur().catch(() => {})
          await check(`${name} = ${JSON.stringify(v)}`)
        }
        await el.fill(before, { timeout: 4000 }).catch(() => {})
        await el.blur().catch(() => {})
        await check(name + ' (restored)')
      } else {
        await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {})
        // a control that changes nothing a person could see is listed for review (the world's own picture aside)
        await page.evaluate(() => {
          if (!window.__seen) {
            window.__seen = { n: 0 }
            new MutationObserver((l) => (window.__seen.n += l.length)).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
          }
          window.__seen.n = 0
        })
        await el.click({ timeout: 5000 })
        const state = await check(name)
        const changed = await page.evaluate(() => window.__seen?.n ?? 1).catch(() => 1)
        if (!changed && !/zoom|north|recentre|compass/i.test(next.label)) await report('no visible effect', name, { info: true })
        // leaving the screen under test ends this branch: come back and go on with what is left
        const left =
          (root.name === 'landing' && /[?&](city|view)=/.test(state.url)) ||
          (root.name.startsWith('city') && !/[?&]city=/.test(state.url)) ||
          (root.name === 'parallel' && !/view=parallel/.test(state.url))
        if (left) {
          path.push('(back to ' + root.name + ')')
          if (!(await ready(page, root))) await report('still busy after 30 s', 'on return')
          await check('return')
          path.length = 0
        }
      }
    } catch (e) {
      const m = String(e.message).split('\n')[0]
      // an element that vanished or is covered is not a defect by itself; one that can never be clicked is
      if (/intercepts pointer events/.test(String(e.message))) await report('covered: cannot be clicked', name + ' · ' + m, { info: true })
      else if (!/Timeout|not attached|detached|not visible|outside of the viewport/.test(m)) await report('action failed', name + ' · ' + m)
      await page.keyboard.press('Escape').catch(() => {})
      await check(name + ' (after failure)')
    }
    if (path.length > 60) path.splice(0, path.length - 60)
  }
  // gestures on the world itself
  const stage = page.locator('canvas').first()
  if (await stage.isVisible().catch(() => false)) {
    const b = await stage.boundingBox()
    if (b) {
      path.push('gesture: drag, wheel, double click on the world')
      const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 160, y + 70, { steps: 8 })
      await page.mouse.up()
      await page.mouse.wheel(0, -600)
      await page.mouse.wheel(0, 1400)
      await page.mouse.dblclick(x - 40, y + 20)
      await check('gestures')
      for (const k of ['Escape', 'Space', 'ArrowRight', 'ArrowLeft', 'Tab', 'Tab', 'Enter', 'Escape']) await page.keyboard.press(k)
      await check('keys')
    }
  }
  console.log(`   ${done.size} controls tried`)
  await context.close()
}

await browser.close()
server.httpServer.close()
const real = findings.filter((f) => !f.info)
writeFileSync(join(out, 'findings.json'), JSON.stringify({ engine, phone, actions, findings }, null, 2))
console.log(`\n${engine}${phone ? ' (phone)' : ''}: ${actions} controls tried on ${roots.length} screens; ${real.length} findings, ${findings.length - real.length} notes → ${out}/findings.json`)
process.exit(real.length ? 1 : 0)
