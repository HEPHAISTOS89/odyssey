// Shoot: drive the real product, built for production with the film hooks, in installed Chrome on the GPU, on a
// virtual clock (film/clock.js). Every take is frame-exact: frame i shows the product at take start + i/60 s × speed,
// whatever it costs to render, and nothing is captured until fonts, the city, its aerial imagery and the engine's
// results are in. Frames go to film/capture/<shot>/ (git-ignored) with a meta.json the edit reads.
//
//   node film/shoot.mjs                 build, serve and shoot every shot in film/shots.mjs
//   node film/shoot.mjs street rain     only these shots
//   node film/shoot.mjs --stills ...    three frames per shot (first, middle, last), for framing
//   --no-build reuses the last build; FILM_DIST sets where it goes.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { FPS, root, scratch } from './lib.mjs'
const { shots } = await import(process.env.FILM_SHOTS ?? './shots.mjs')

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const only = args.filter((a) => !a.startsWith('--'))
const DIST = process.env.FILM_DIST ?? scratch + 'dist'
const PORT = Number(process.env.FILM_PORT ?? 4352)
const CAPTURE = root + 'film/capture/'
const stills = flags.has('--stills')
const origin = `http://127.0.0.1:${PORT}/`

const run = (cmd, argv, env = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } })
    p.on('exit', (code) => (code ? reject(Error(cmd + ' exited ' + code)) : resolve()))
  })

/** World-only framing: the 3D view fills the frame; every piece of interface is hidden. */
export const CSS = {
  world: `
    body * { visibility: hidden !important; }
    .stage, .stage .world, .stage .world > canvas, .view-grid, .viewport { visibility: visible !important; }
    .stage .world { position: fixed !important; inset: 0 !important; z-index: 2147483000 !important; }
    .geo-label, .view-controls, .attribution, .viewport-title, .building { display: none !important; }
    .world.multi .viewport { outline: none !important; }`,
  globe: `
    body * { visibility: hidden !important; }
    .globe-layer, .globe-layer > canvas { visibility: visible !important; }
    .globe-layer .arrival { display: none !important; }`,
  pins: `.globe-layer .pin, .globe-layer .pin * { visibility: visible !important; }`,
  ui: `* { scrollbar-width: none !important; } *::-webkit-scrollbar { display: none !important; }`,
}

async function serve() {
  if (!flags.has('--no-build') || !existsSync(DIST + '/index.html'))
    await run('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'warn'], { VITE_FILM: '1' })
  const server = await preview({ root, logLevel: 'warn', build: { outDir: DIST }, preview: { host: '127.0.0.1', port: PORT, strictPort: true } })
  return () => new Promise((r) => server.httpServer.close(r))
}

/** One take's page, and what a shot may do with it. */
async function open(browser, shot) {
  const [width, height] = shot.viewport ?? [1920, 1080]
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: shot.dpr ?? 1.5, reducedMotion: 'no-preference' })
  await context.addInitScript({ path: root + 'film/clock.js' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('request', (r) => !r.url().startsWith(origin) && !r.url().startsWith('data:') && errors.push('external request ' + r.url()))
  const cdp = await context.newCDPSession(page)
  const url = origin + (shot.url ?? '') + ((shot.url ?? '').includes('?') ? '&' : '?') + 'film'
  await page.goto(url, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  let frames = 0
  const s = {
    page,
    errors,
    shot,
    /** Advance one virtual frame (product time 1/60 s × speed), applying per-frame film state first. */
    async step(state = {}, speed = 1) {
      frames++
      return page.evaluate(
        ([dt, st]) => {
          const f = window.__film
          if (f) {
            if ('center' in st) f.center = st.center
            if ('globe' in st) f.globePose = st.globe
            if ('city' in st) f.cityPose = st.city ? { '*': st.city } : {}
            if ('cities' in st) f.cityPose = st.cities
            if (st.orbit && f.globe) Object.assign(f.globe, st.orbit)
            if (st.clock && f.clock) f.clock.set(st.clock)
          }
          if (st.vars) for (const [k, v] of Object.entries(st.vars)) document.documentElement.style.setProperty(k, String(v))
          if (st.scroll) for (const [sel, top] of Object.entries(st.scroll)) for (const el of document.querySelectorAll(sel)) el.scrollTop = top
          return window.__clock.frame(window.__clock.now + dt)
        },
        [(1000 / FPS) * speed, state],
      )
    },
    /** Advance `n` frames with no capture. */
    async run(n, state) {
      for (let i = 0; i < n; i++) await s.step(state)
    },
    /** Advance frames until `test` holds in the page (real-time limit in ms). */
    async until(test, ms = 30000, what = 'condition') {
      const end = Date.now() + ms
      while (!(await page.evaluate(test))) {
        if (Date.now() > end) throw Error(`${shot.id}: timed out waiting for ${what}`)
        await s.step()
        await new Promise((r) => setTimeout(r, 10))
      }
    },
    /** Everything loaded and faded in: fonts, no loading message, every city view's three imagery levels at full fade,
     * the globe's textures. Then `settle` frames for exposure and shadows. */
    async ready(settle = 90) {
      await s.until(
        () => {
          const f = window.__film
          const loading = document.querySelector('.building, .deck-loading, [aria-busy="true"]')
          const views = f?.views ?? []
          const imagery = views.every((v) => {
            const u = v.light?.uniforms
            return !u?.orthoOn?.value || (u.orthoFade.value.x >= 1 && u.orthoFade.value.y >= 1 && u.orthoFade.value.z >= 1)
          })
          // the globe: every texture decoded and faded in
          const g = f?.globe
          const globe = !g || (g.loaded >= 5 && g.planet?.ready?.value >= 1)
          return document.fonts.status === 'loaded' && !loading && imagery && globe
        },
        60000,
        'the world to load',
      )
      await s.run(settle)
    },
    /** Click a control through the real interface (by accessible name, or a CSS selector), then rest the pointer
     * where it hovers nothing. */
    async click(target, { exact = true } = {}) {
      const loc = target?.click ? target : typeof target === 'string' && /^[.#\[]/.test(target) ? page.locator(target) : page.getByRole('button', { name: target, exact })
      await loc.first().click({ force: true, timeout: 10000 })
      await page.mouse.move(Math.round(width * 0.45), 24)
      await s.step()
    },
    /** The interface's clock (fractional minutes through the film hook). */
    async clock(change) {
      await page.evaluate((c) => window.__film.clock.set(c), change)
      await s.step()
    },
    /** Activate a control the framing hides, by selector: the real element's own click. */
    async press(selector) {
      await page.evaluate((sel) => document.querySelector(sel).click(), selector)
    },
    /** Where an element sits, as a fraction of the viewport [x, y, w, h]: the edit pushes in toward it. */
    async focus(locator) {
      const b = await locator.boundingBox()
      return b && [b.x / width, b.y / height, b.width / width, b.height / height]
    },
    css: (text) => page.addStyleTag({ content: text }),
    eval: (fn, arg) => page.evaluate(fn, arg),
    /** The current pose of city view `i`. */
    pose: (i = 0) => page.evaluate((i) => window.__film.read?.(window.__film.views[i]) ?? (({ target: t, distance, yaw, pitch, fov }) => ({ target: [t.x, t.y, t.z], distance, yaw, pitch, fov }))(window.__film.views[i]), i),
    text: (sel) => page.locator(sel).first().innerText(),
    get frames() {
      return frames
    },
  }
  return { s, context, cdp }
}

async function shoot(browser, shot) {
  const started = Date.now()
  const { s, context, cdp } = await open(browser, shot)
  const dir = CAPTURE + shot.id + '/'
  try {
    // set up through the real interface first, then frame: the framing CSS hides the controls the set-up clicks
    await shot.setup?.(s)
    if (shot.css) for (const c of [].concat(shot.css)) await s.css(CSS[c] ?? c)
    if (shot.ready !== false) await s.ready(shot.settle ?? 90)
    const facts = (await shot.facts?.(s)) ?? {}
    const base = { pose: shot.pose === false ? null : await s.pose().catch(() => null) }
    await rm(dir, { recursive: true, force: true })
    await mkdir(dir, { recursive: true })
    const n = shot.frames
    const keep = stills ? new Set([0, Math.floor(n / 2), n - 1]) : shot.keep ? new Set([...Array(n).keys()].filter(shot.keep)) : null
    const t0 = Date.now()
    for (let i = 0; i < n; i++) {
      // the take starts on frame 0, drawn after the first step
      await s.step((await shot.frame?.(i / FPS, base, i, s)) ?? {}, shot.speed ?? 1)
      await shot.at?.[i]?.(s)
      if (keep && !keep.has(i)) continue
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: shot.quality ?? 94, fromSurface: true, optimizeForSpeed: false })
      await writeFile(dir + String(i).padStart(5, '0') + '.jpg', Buffer.from(data, 'base64'))
      if (i % 120 === 0) process.stdout.write(`  ${shot.id} ${i}/${n} ${((Date.now() - t0) / Math.max(1, i)).toFixed(0)} ms/frame\r`)
    }
    const size = await s.eval(() => [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio])
    await writeFile(dir + 'meta.json', JSON.stringify({ id: shot.id, frames: n, stills, fps: FPS, speed: shot.speed ?? 1, size, facts, errors: s.errors, seconds: Math.round((Date.now() - started) / 1000) }, null, 1))
    if (s.errors.length) console.log(`\n  ${shot.id}: page errors\n   ` + s.errors.slice(0, 5).join('\n   '))
    console.log(`  ${shot.id}: ${n} frames in ${Math.round((Date.now() - started) / 1000)} s` + (Object.keys(facts).length ? ' ' + JSON.stringify(facts) : ''))
  } catch (e) {
    await s.page.screenshot({ path: CAPTURE + shot.id + '.failed.png' }).catch(() => {})
    throw e
  } finally {
    await context.close()
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const stop = await serve()
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const failed = []
  try {
    for (const shot of shots.filter((x) => !only.length || only.includes(x.id))) {
      try {
        await shoot(browser, shot)
      } catch (e) {
        console.error(`\n  ${shot.id} FAILED: ${e.message}`)
        failed.push(shot.id)
      }
    }
  } finally {
    await browser.close()
    await stop()
  }
  if (failed.length) {
    console.error('Failed: ' + failed.join(', '))
    process.exitCode = 1
  }
}
