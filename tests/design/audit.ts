/* Design audit in a real browser, on every screen and state: text contrast against what is actually behind it,
 * target sizes, world labels overlapping markers or each other along a camera sweep, and controls that move when
 * a panel opens or closes. Prints a table and writes JSON; exits 1 when a rule is broken.
 *
 *   npx tsx tests/design/audit.ts --origin http://127.0.0.1:4347/ [--out dir] [--only landing,city]
 *
 * Runs in installed Chrome on the GPU when it is there (the world must render for the sweep), else Chromium. */
import { chromium, type Browser, type Page } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const arg = (k: string, d = '') => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : d
}
const ORIGIN = arg('origin', 'http://127.0.0.1:4347/')
const OUT = arg('out', '')
const WORDS = process.argv.includes('--words')
const ONLY = arg('only', '')
  .split(',')
  .filter(Boolean)

interface TextIssue {
  text: string
  ratio: number
  need: number
  over: 'surface' | 'world'
}
interface Result {
  screen: string
  viewport: string
  texts: number
  minContrast: number
  lowContrast: TextIssue[]
  targets: number
  minTarget: number
  smallTargets: string[]
  inlineLinks: number
  overlaps?: number
  sweepFrames?: number
  labelsSeen?: number
  shift?: { moved: string[]; checked: number }
}
const results: Result[] = []
/** tsx keeps function names with a `__name` helper that does not exist in the page the closures run in. */
const keepNames = 'globalThis.__name = (f) => f'

/* ── contrast ── */
const lum = ([r, g, b]: number[]) => {
  const f = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r / 255) + 0.7152 * f(g / 255) + 0.0722 * f(b / 255)
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** In the page: every visible text run with its colour, its size, and the colour behind it composed from the
 * backgrounds of its ancestors; `world` when an ancestor chain reaches the 3D view without an opaque surface. */
async function textRuns(p: Page) {
  return p.evaluate(() => {
    const parse = (c: string) => {
      const m = c.match(/rgba?\(([^)]+)\)/)
      if (!m) return null
      const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
      return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }
    }
    const over = (top: { r: number; g: number; b: number; a: number }, under: { r: number; g: number; b: number }) => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
    })
    const out: { text: string; color: number[]; bg: number[]; bgLight: number[]; size: number; bold: boolean; world: boolean; box: number[] }[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const seen = new Set<Element>()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || seen.has(el) || !n.textContent?.trim()) continue
      seen.add(el)
      if (el.closest('svg, option, script, style, noscript, .sr-only, [aria-hidden="true"]')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue
      // disabled controls are exempt (WCAG 1.4.3)
      if (el.closest(':disabled, [aria-disabled="true"]')) continue
      // a parent with opacity (a fading layer) or an inert backdrop
      let hidden = false
      for (let a: Element | null = el; a; a = a.parentElement) if (Number(getComputedStyle(a).opacity) < 0.05) hidden = true
      if (hidden) continue
      if (el.closest('dialog') === null && document.querySelector('dialog[open]')) continue
      const color = parse(cs.color)!
      // backgrounds from the element up: compose until opaque
      const layers: { r: number; g: number; b: number; a: number }[] = []
      let world = true
      for (let a: Element | null = el; a; a = a.parentElement) {
        const bg = parse(getComputedStyle(a).backgroundColor)
        if (bg && bg.a > 0) {
          layers.push(bg)
          if (bg.a >= 0.999) {
            world = false
            break
          }
        }
        if (a.matches('.world, .globe-layer, .stage, .landing')) break
      }
      const compose = (base: { r: number; g: number; b: number }) => layers.reduceRight((acc, l) => over(l, acc), base)
      const dark = compose({ r: 0, g: 0, b: 0 })
      const light = compose({ r: 255, g: 255, b: 255 })
      const fg = color.a < 1 ? over(color, dark) : color
      // a plate of known opacity is measured over the worst world under it (black and white); only text with no
      // plate at all is measured against the pixels behind it
      const bare = world && layers.length === 0 && !!el.closest('.stage, .landing, .globe-layer')
      if (bare) el.setAttribute('data-audit-bare', '')
      out.push({
        text: (n.textContent ?? '').trim().slice(0, 48),
        color: [fg.r, fg.g, fg.b],
        bg: [dark.r, dark.g, dark.b],
        bgLight: [light.r, light.g, light.b],
        size: parseFloat(cs.fontSize),
        bold: Number(cs.fontWeight) >= 600,
        world: bare,
        box: [r.left, r.top, r.width, r.height],
      })
    }
    return out
  })
}

/** For text with no opaque surface under it (the caption over the world, the landing over the globe): hide the
 * text, photograph what is behind it, and take the 95th-percentile luminance as the background. */
async function worldBackground(p: Page, box: number[]): Promise<number> {
  const [x, y, w, h] = box.map((v) => Math.round(v))
  const clip = { x: Math.max(0, x), y: Math.max(0, y), width: Math.max(1, Math.min(w, 1920)), height: Math.max(1, h) }
  const buf = await p.screenshot({ clip, animations: 'disabled' })
  const png = PNG.sync.read(buf)
  const ls: number[] = []
  for (let i = 0; i < png.data.length; i += 4) ls.push(lum([png.data[i], png.data[i + 1], png.data[i + 2]]))
  ls.sort((a, b) => a - b)
  return ls[Math.floor(ls.length * 0.95)] ?? 0
}

async function contrast(p: Page): Promise<Pick<Result, 'texts' | 'minContrast' | 'lowContrast'>> {
  const runs = await textRuns(p)
  const low: TextIssue[] = []
  let min = Infinity
  const worldRuns = runs.filter((r) => r.world)
  if (worldRuns.length) {
    // hide every text over the world at once, photograph, restore
    await p.addStyleTag({ content: '[data-audit-bare] { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; }' })
    await p.waitForTimeout(50)
  }
  for (const r of runs) {
    const large = r.size >= 24 || (r.size >= 18.66 && r.bold)
    const need = large ? 3 : 4.5
    let bgL: number
    if (r.world) bgL = await worldBackground(p, r.box)
    // a translucent plate over the world: the worst of a black and a white world under it
    else bgL = lum(r.bg)
    const fgL = lum(r.color)
    let value = ratio(fgL, bgL)
    if (!r.world && r.bgLight.some((c, i) => Math.abs(c - r.bg[i]) > 1)) value = Math.min(value, ratio(fgL, lum(r.bgLight)))
    min = Math.min(min, value)
    if (value < need) low.push({ text: r.text, ratio: Math.round(value * 100) / 100, need, over: r.world ? 'world' : 'surface' })
  }
  await p.evaluate(() => document.querySelectorAll('[data-audit-bare]').forEach((e) => e.removeAttribute('data-audit-bare')))
  return { texts: runs.length, minContrast: Math.round(min * 100) / 100, lowContrast: low }
}

/* ── words visible at rest (wave 4c budget): numbers and units excluded, words in the world's labels counted ── */
async function wordsAtRest(p: Page): Promise<{ count: number; sample: string }> {
  return p.evaluate(() => {
    const units = new Set(['min', 'mins', 'h', 'km', 'm', 'm²', '°c', 'am', 'pm', 's', 'ms', 'mo', 'yr', 'hr', 'k', '×', '$', '%', 'kb'])
    const shown = (el: Element) => {
      for (let a: Element | null = el; a; a = a.parentElement) {
        if (a.matches('.sr-only, [aria-hidden="true"], [hidden], option, title, script, style, noscript')) return false
        const cs = getComputedStyle(a)
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false
        if (a.tagName === 'DETAILS' && !(a as HTMLDetailsElement).open && el.closest('summary') !== el.closest('details > summary')) return false
      }
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
    }
    const modal = document.querySelector('dialog[open]')
    const words: string[] = []
    const walker = document.createTreeWalker(modal ?? document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || !n.textContent?.trim() || !shown(el)) continue
      // text inside a closed <details> body is not visible; its summary is
      const d = el.closest('details')
      if (d && !d.open && !el.closest('summary')) continue
      for (const t of n.textContent.split(/[\s·,;:()/—–\-]+/)) {
        const w = t.replace(/^[^\p{L}\d$%]+|[^\p{L}\d²%]+$/gu, '')
        if (!w || /\d/.test(w) || units.has(w.toLowerCase()) || !/\p{L}/u.test(w)) continue
        words.push(w)
      }
    }
    // a select shows only its chosen option
    for (const sel of document.querySelectorAll('select')) {
      if (!shown(sel)) continue
      for (const t of (sel.selectedOptions[0]?.textContent ?? '').split(/\s+/)) if (t && /\p{L}/u.test(t) && !/\d/.test(t)) words.push(t)
    }
    return { count: words.length, sample: words.join(' ') }
  })
}

/* ── targets ── */
async function targets(p: Page, need: number): Promise<Pick<Result, 'targets' | 'minTarget' | 'smallTargets' | 'inlineLinks'>> {
  const r = await p.evaluate(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [role="tab"]'))
    const out: { name: string; w: number; h: number; inline: boolean }[] = []
    const modal = document.querySelector('dialog[open]')
    for (const el of els) {
      if (modal && !modal.contains(el)) continue
      if (el.closest('[aria-hidden="true"], .sr-only')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || el.hasAttribute('hidden')) continue
      // a check or a radio is targeted through its label
      let t: HTMLElement = el
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) t = (el.closest('label') as HTMLElement) ?? el
      const b = t.getBoundingClientRect()
      if (b.width < 1 || b.height < 1 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue
      // a plate drawn small with a full-height target: the pseudo-element extends the hit area
      let h = b.height
      if (el.matches('button.tag-label')) {
        const pseudo = getComputedStyle(el, '::before')
        h += -2 * parseFloat(pseudo.top || '0')
      }
      // the playhead's input spans the lane; its target is the lane
      const inline = el.matches('p a, p .link, li > .link') && !!el.closest('p')
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
      out.push({ name, w: b.width, h, inline })
    }
    return out
  })
  const counted = r.filter((t) => !t.inline)
  const small = counted.filter((t) => Math.min(t.w, t.h) < need - 0.5)
  return {
    targets: counted.length,
    minTarget: Math.round(Math.min(...counted.map((t) => Math.min(t.w, t.h))) * 10) / 10,
    smallTargets: small.map((t) => `${t.name} ${Math.round(t.w)}×${Math.round(t.h)}`),
    inlineLinks: r.length - counted.length,
  }
}

/* ── labels ── */
async function overlapsNow(p: Page, scope: string) {
  return p.evaluate((scope) => {
    const root = document.querySelector(scope)
    if (!root) return { overlaps: 0, labels: 0, pairs: [] as string[] }
    const vis = (e: Element) => {
      for (let a: Element | null = e; a && a !== root; a = a.parentElement) {
        if ((a as HTMLElement).hidden) return false
        const cs = getComputedStyle(a)
        if (cs.display === 'none' || cs.visibility === 'hidden') return false
      }
      return true
    }
    // the attribute contract of src/ui/labels.ts, and the classes of the interface before it, for the baseline
    const tags = [...new Set(root.querySelectorAll('[data-tag], .geo-label.place button, .pin > span, .flat-label'))].filter(vis)
    const marks = [...new Set(root.querySelectorAll('[data-mark], .pin > i, .geo-label.traveler > i, .flat-city > i'))].filter(vis)
    const box = (e: Element) => e.getBoundingClientRect()
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    const pairs: string[] = []
    tags.forEach((t, i) => {
      const a = box(t)
      tags.slice(i + 1).forEach((u) => hit(a, box(u)) && pairs.push(`${t.textContent} × ${u.textContent}`))
      marks.forEach((m) => hit(a, box(m)) && pairs.push(`${t.textContent} × marker`))
    })
    return { overlaps: pairs.length, labels: tags.length, pairs }
  }, scope)
}

/* ── layout shift ── */
async function controlBoxes(p: Page) {
  return p.evaluate(() => {
    const out: Record<string, number[]> = {}
    document.querySelectorAll<HTMLElement>('.strip button, .rail button, .tape button, .tape input, .view-controls button, .camera button, .world > .zoom button, .world > .dimension, .hud').forEach((el, i) => {
      const b = el.getBoundingClientRect()
      out[(el.getAttribute('aria-label') || el.textContent || el.className).trim().slice(0, 30) + '#' + i] = [b.left, b.top]
    })
    return out
  })
}

/* ── driving the product ── */
async function settle(p: Page, ms = 600) {
  await p.waitForTimeout(ms)
}
async function city(p: Page, q: string) {
  await p.goto(ORIGIN + q)
  await p.locator('.deck').waitFor({ timeout: 30000 })
  await p.locator('.stage .building').waitFor({ state: 'detached', timeout: 45000 }).catch(() => {})
  await settle(p, 2500)
}
/** Sets the clock through a mark of the tape. A programmatic click: the audit navigates, the journeys test clicks. */
async function mark(p: Page, name: string) {
  const b = p.getByRole('button', { name, exact: true })
  if (await b.count()) await b.first().evaluate((e) => (e as HTMLElement).click())
  await settle(p, 700)
}
async function measure(p: Page, screen: string, viewport: string, need: number, extra: Partial<Result> = {}) {
  const c = await contrast(p)
  const t = await targets(p, need)
  const r: Result = { screen, viewport, ...c, ...t, ...extra }
  results.push(r)
  console.log(
    `${screen.padEnd(28)} ${viewport.padEnd(9)} text ${String(r.texts).padStart(3)} min ${String(r.minContrast).padStart(5)}  low ${r.lowContrast.length}  ` +
      `targets ${String(r.targets).padStart(3)} min ${String(r.minTarget).padStart(4)} small ${r.smallTargets.length}` +
      (r.overlaps !== undefined ? `  overlaps ${r.overlaps}/${r.sweepFrames} frames` : '') +
      (r.shift ? `  moved ${r.shift.moved.length}/${r.shift.checked}` : ''),
  )
}
/** Drags the 3D view (or the globe) in steps and counts label overlaps after each step. */
async function sweep(p: Page, canvas: string, scope: string, steps: [number, number][]) {
  let overlaps = 0,
    frames = 0,
    labels = 0
  const pairs = new Set<string>()
  const c = p.locator(canvas).first()
  const b = await c.boundingBox()
  if (!b) return { overlaps: 0, sweepFrames: 0, labelsSeen: 0, pairs: [] }
  const cx = b.x + b.width / 2,
    cy = b.y + b.height / 2
  for (const [dx, dy] of steps) {
    await p.mouse.move(cx, cy)
    await p.mouse.down()
    await p.mouse.move(cx + dx, cy + dy, { steps: 8 })
    await p.mouse.up()
    await settle(p, 450)
    // three frames per pose, as the camera eases in
    for (let k = 0; k < 3; k++) {
      const o = await overlapsNow(p, scope)
      overlaps += o.overlaps
      labels = Math.max(labels, o.labels)
      o.pairs.forEach((x) => pairs.add(x))
      frames++
      await p.waitForTimeout(120)
    }
  }
  return { overlaps, sweepFrames: frames, labelsSeen: labels, pairs: [...pairs] }
}
const ring: [number, number][] = [
  [0, 0],
  [140, 0],
  [140, 0],
  [140, 0],
  [140, 40],
  [-60, -60],
  [-200, 0],
  [-200, 30],
  [0, -80],
  [260, 0],
]

const wordRows: { screen: string; viewport: string; words: number; sample: string }[] = []
async function words(browser: Browser) {
  for (const [vp, size] of [
    ['desk', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ] as const) {
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, colorScheme: 'dark', ...(vp === 'phone' ? { isMobile: true, hasTouch: true } : {}) })
    await ctx.addInitScript(keepNames)
    const p = await ctx.newPage()
    const note = async (screen: string) => {
      // at rest: the pointer on the world, nothing focused (hover and focus reveal names by design)
      await p.mouse.move(size.width * 0.45, size.height * 0.45)
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
      await p.waitForTimeout(200)
      const w = await wordsAtRest(p)
      wordRows.push({ screen, viewport: vp, words: w.count, sample: w.sample })
      console.log(`${screen.padEnd(24)} ${vp.padEnd(6)} words ${String(w.count).padStart(4)}`)
    }
    await p.goto(ORIGIN)
    await settle(p, 4000)
    await note('landing')
    await city(p, '?city=seattle&panel=day')
    await mark(p, 'Morning')
    for (const [panel, name] of [
      ['day', 'Day'],
      ['home', 'Home'],
      ['move', 'Move'],
      ['money', 'Money'],
      ['plan', 'Optimise'],
      ['season', '90 days'],
      ['recover', 'Recovery'],
      ['ask', 'Ask REACH'],
    ] as const) {
      if (panel !== 'day') {
        const b = p.locator('.rail').getByRole('button', { name, exact: true })
        if (!(await b.isVisible())) await p.locator('.rail').getByRole('button', { name: 'More', exact: true }).click().catch(() => {})
        await b.click()
        await settle(p, 1200)
      }
      await note('city · ' + panel)
    }
    await p.locator('.rail').getByRole('button', { name: 'Ask REACH', exact: true }).click().catch(() => {})
    await settle(p, 800)
    await note('city · no panel')
    await p.goto(ORIGIN + '?view=parallel')
    await p.locator('.viewport-title').first().waitFor({ timeout: 30000 })
    await settle(p, 3500)
    await mark(p, 'Morning')
    await note('parallel lives')
    await ctx.close()
  }
}

async function run(browser: Browser) {
  if (WORDS) return words(browser)
  const want = (k: string) => !ONLY.length || ONLY.includes(k)
  for (const [vp, size, need] of [
    ['desk', { width: 1440, height: 900 }, 40],
    ['wide', { width: 1920, height: 1080 }, 40],
    ['phone', { width: 390, height: 844 }, 44],
  ] as const) {
    if (vp === 'wide' && !want('wide')) continue
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, colorScheme: 'dark', ...(vp === 'phone' ? { isMobile: true, hasTouch: true } : {}) })
    await ctx.addInitScript(keepNames)
    const p = await ctx.newPage()
    if (want('landing')) {
      await p.goto(ORIGIN)
      await settle(p, 4500)
      const s = vp === 'phone' ? { overlaps: 0, sweepFrames: 0, labelsSeen: 0, pairs: [] as string[] } : await sweep(p, '.globe-layer > canvas', '.globe-layer', ring.slice(0, 6))
      const still = await overlapsNow(p, '.globe-layer')
      await measure(p, 'landing', vp, need, { overlaps: s.overlaps + still.overlaps, sweepFrames: s.sweepFrames + 1, labelsSeen: Math.max(s.labelsSeen, still.labels) })
      if (s.pairs.length || still.pairs.length) console.log('   overlapping:', [...s.pairs, ...still.pairs].join('; '))
      if (vp !== 'wide') {
        await p.getByRole('button', { name: 'Build your profile' }).click()
        await settle(p, 3500)
        await measure(p, 'profile builder', vp, need)
        await p.getByRole('button', { name: 'Close', exact: true }).click()
        await p.getByRole('button', { name: /Define your own opportunity/ }).click()
        await settle(p, 3500)
        await measure(p, 'opportunity builder', vp, need)
        await p.getByRole('button', { name: 'Close', exact: true }).click()
        await p.getByRole('button', { name: 'About the data' }).click()
        await settle(p, 500)
        await measure(p, 'about the data', vp, need)
        await p.getByRole('button', { name: 'Close', exact: true }).click()
      }
    }
    if (want('city')) {
      await city(p, '?city=seattle&panel=day')
      await mark(p, 'Morning')
      const panelsOf = vp === 'wide' ? ['day'] : ['day', 'home', 'move', 'money', 'plan', 'season', 'recover', 'ask']
      for (const panel of panelsOf) {
        if (panel !== 'day') {
          const b = p.locator('.rail').getByRole('button', { name: { home: 'Home', move: 'Move', money: 'Money', plan: 'Optimise', season: '90 days', recover: 'Recovery', ask: 'Ask REACH' }[panel]!, exact: true })
          if (!(await b.isVisible())) await p.locator('.rail').getByRole('button', { name: 'More', exact: true }).click()
          await b.click()
          await settle(p, 1500)
        }
        await measure(p, 'city · ' + panel, vp, need)
      }
      // the sweep: camera around the city at three moments of the day
      if (vp !== 'phone' || true) {
        await p.locator('.rail').getByRole('button', { name: 'Ask REACH', exact: true }).click()
        await settle(p, 800)
        let total = { overlaps: 0, sweepFrames: 0, labelsSeen: 0, pairs: [] as string[] }
        for (const m of ['Morning', 'Noon', 'Evening']) {
          await mark(p, m)
          const s = await sweep(p, '.world > canvas', '.world', vp === 'phone' ? ring.slice(0, 5).map(([x, y]) => [x / 3, y / 3] as [number, number]) : ring)
          total = { overlaps: total.overlaps + s.overlaps, sweepFrames: total.sweepFrames + s.sweepFrames, labelsSeen: Math.max(total.labelsSeen, s.labelsSeen), pairs: [...total.pairs, ...s.pairs] }
        }
        // layout shift: open and close a panel, every control outside it stays where it was
        const before = await controlBoxes(p)
        await p.locator('.rail').getByRole('button', { name: 'Money', exact: true }).click()
        await settle(p, 900)
        const open = await controlBoxes(p)
        await p.locator('.rail').getByRole('button', { name: 'Money', exact: true }).click()
        await settle(p, 900)
        const closed = await controlBoxes(p)
        const moved = Object.keys(before).filter((k) => open[k] && closed[k] && (Math.hypot(open[k][0] - before[k][0], open[k][1] - before[k][1]) > 1 || Math.hypot(closed[k][0] - before[k][0], closed[k][1] - before[k][1]) > 1))
        await measure(p, 'city · no panel', vp, need, { ...total, shift: vp === 'phone' ? undefined : { moved, checked: Object.keys(before).length } })
        if (total.pairs.length) console.log('   overlapping:', [...new Set(total.pairs)].join('; '))
        if (moved.length && vp !== 'phone') console.log('   moved on panel open/close:', moved.join(', '))
      }
      if (vp === 'desk') {
        await mark(p, 'Night')
        await measure(p, 'city · night', vp, need)
        await p.locator('.camera').getByRole('button', { name: 'Street', exact: true }).click()
        await mark(p, 'Noon')
        await settle(p, 2000)
        await measure(p, 'city · street', vp, need)
        await p.locator('.camera').getByRole('button', { name: 'Overview', exact: true }).click()
        await p.getByRole('button', { name: 'Show 2D' }).click()
        await settle(p, 1200)
        const o = await overlapsNow(p, '.flat-map')
        await measure(p, 'city · 2D map', vp, need, { overlaps: o.overlaps, sweepFrames: 1, labelsSeen: o.labels })
      }
    }
    if (want('parallel') && vp !== 'wide') {
      await p.goto(ORIGIN + '?view=parallel')
      await p.locator('.viewport-title').first().waitFor({ timeout: 30000 })
      await settle(p, 4000)
      await mark(p, 'Morning')
      await measure(p, 'parallel lives', vp, need)
    }
    await ctx.close()
  }
  if (want('nowebgl')) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' })
    await ctx.addInitScript(keepNames)
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl2' || type === 'webgl') return null
        return (original as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest)
      } as typeof original
    })
    const p = await ctx.newPage()
    await p.goto(ORIGIN)
    await settle(p, 1500)
    const o = await overlapsNow(p, '.flat-globe')
    await measure(p, 'landing, no WebGL', 'desk', 40, { overlaps: o.overlaps, sweepFrames: 1, labelsSeen: o.labels })
    await p.goto(ORIGIN + '?city=seattle')
    await p.locator('.flat-map').waitFor({ timeout: 30000 })
    await settle(p, 1500)
    const m = await overlapsNow(p, '.flat-map')
    await measure(p, 'city, no WebGL', 'desk', 40, { overlaps: m.overlaps, sweepFrames: 1, labelsSeen: m.labels })
    await ctx.close()
  }
}

const failures: string[] = []
const browser = await chromium
  .launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] }))
try {
  await run(browser)
} catch (e) {
  failures.push(String((e as Error).message).split('\n')[0])
  console.log('audit stopped early:', failures.at(-1))
} finally {
  await browser.close()
}
if (failures.length) console.log('not measured after:', failures.join('; '))
const fail = results.filter((r) => r.lowContrast.length || r.smallTargets.length || (r.overlaps ?? 0) > 0 || (r.shift?.moved.length ?? 0) > 0)
const summary = {
  screens: results.length,
  minContrast: Math.min(...results.map((r) => r.minContrast)),
  lowContrast: results.reduce((s, r) => s + r.lowContrast.length, 0),
  minTarget: { desk: Math.min(...results.filter((r) => r.viewport !== 'phone').map((r) => r.minTarget)), phone: Math.min(...results.filter((r) => r.viewport === 'phone').map((r) => r.minTarget)) },
  smallTargets: results.reduce((s, r) => s + r.smallTargets.length, 0),
  labelOverlaps: results.reduce((s, r) => s + (r.overlaps ?? 0), 0),
  sweepFrames: results.reduce((s, r) => s + (r.sweepFrames ?? 0), 0),
  controlsMoved: results.reduce((s, r) => s + (r.shift?.moved.length ?? 0), 0),
}
console.log('\nsummary', JSON.stringify(summary))
for (const r of fail) {
  if (r.lowContrast.length) console.log(`low contrast · ${r.screen} ${r.viewport}:`, r.lowContrast.map((x) => `"${x.text}" ${x.ratio}/${x.need} (${x.over})`).join('; '))
  if (r.smallTargets.length) console.log(`small targets · ${r.screen} ${r.viewport}:`, r.smallTargets.join('; '))
}
if (OUT) {
  mkdirSync(OUT, { recursive: true })
  writeFileSync(OUT + (WORDS ? '/words.json' : '/audit.json'), JSON.stringify(WORDS ? { failures, words: wordRows } : { summary, failures, results }, null, 1))
}
if (WORDS) process.exit(failures.length ? 1 : 0)
process.exit(fail.length || failures.length ? 1 : 0)
