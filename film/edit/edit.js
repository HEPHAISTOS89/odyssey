// The compositor. render(n) draws frame n of the film from the timeline alone (film/edit/timeline.mjs): the takes on
// a canvas, then the words as type in the product's own fonts. Nothing depends on the order frames are asked for.
'use strict'
const W = 1920,
  H = 1080
const canvas = document.getElementById('picture')
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
const layer = document.getElementById('type')
let T = null
let items = []

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => ((t = clamp(t)), t * t * t * (t * (t * 6 - 15) + 10))
const soft = (t) => ((t = clamp(t)), t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const IN = 24 // frames: 400 ms
const OUT = 18 // 300 ms
const RISE = 12 // px

const MARK = `<svg viewBox="0 0 44 42" fill="none" stroke="currentColor" stroke-width="2"><circle cx="22" cy="21" r="13"/><ellipse cx="22" cy="21" rx="23" ry="6" transform="rotate(-35 22 21)" stroke-width="1.7"/><circle cx="35.5" cy="7.5" r="2.2" fill="currentColor" stroke="none"/></svg>`

// ── pictures ──
const cache = new Map()
const url = (shot, k) => `/capture/${shot}/${String(k).padStart(5, '0')}.jpg`
// a frame that fails to arrive is asked for again (three times) and never cached as a failure
async function fetchFrame(u) {
  for (let tries = 1; ; tries++) {
    try {
      const r = await fetch(u)
      if (r.status === 404) throw Object.assign(Error('missing ' + u), { final: true })
      if (!r.ok) throw Error(r.status + ' ' + u)
      return await createImageBitmap(await r.blob())
    } catch (e) {
      if (e.final || tries >= 3) throw Error(`${u} (take ${u.split('/')[2]}, frame ${+u.split('/')[3].slice(0, 5)}): ${e.message}`)
      await new Promise((r) => setTimeout(r, 200 * tries))
    }
  }
}
function load(u) {
  let p = cache.get(u)
  if (!p) {
    p = fetchFrame(u)
    p.catch(() => cache.delete(u))
    cache.set(u, p)
  }
  return p
}
function active(n) {
  return T.clips.filter((c) => n >= c.from && n < c.to)
}
function prefetch(n) {
  const want = new Set()
  // the frame on screen only: the takes are read one file at a time, gently, from the drive they live on
  for (const c of active(n)) want.add(url(c.shot, c.src + n - c.from))
  for (const [u, p] of cache)
    if (!want.has(u)) {
      p.then((b) => b.close()).catch(() => {})
      cache.delete(u)
    }
  for (const u of want) load(u).catch(() => {})
}
async function picture(n) {
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  for (const c of active(n)) {
    let alpha = 1
    if (c.fade) alpha *= soft((n - c.fade[0]) / (c.fade[1] - c.fade[0]))
    if (c.out) alpha *= 1 - soft((n - c.out[0]) / (c.out[1] - c.out[0]))
    if (alpha <= 0) continue
    const img = await load(url(c.shot, c.src + n - c.from))
    // a slow push toward the take's focus (the one figure that matters), kept inside the frame
    const u = (n - c.from) / Math.max(1, c.to - c.from - 1)
    const z = c.zoom ? mix(c.zoom[0], c.zoom[1], smooth(u)) : 1
    // the edit may name its own point to push toward ([x, y, w, h] of the frame); otherwise the take's
    const f = c.focus ?? T.focus[c.shot]
    const fx = f ? f[0] + f[2] / 2 : 0.5,
      fy = f ? f[1] + f[3] / 2 : 0.5
    const half = 0.5 / z
    const cx = clamp(fx, half, 1 - half),
      cy = clamp(fy, half, 1 - half)
    const sw = img.width / z,
      sh = img.height / z
    const sx = (cx - half) * img.width,
      sy = (cy - half) * img.height
    let filter = 'none'
    if (c.grade) {
      // keys [frame, saturation, brightness], eased between
      const k = c.grade
      let sat = k[0][1],
        bri = k[0][2]
      for (let j = 1; j < k.length; j++)
        if (n >= k[j - 1][0]) {
          const g = soft((n - k[j - 1][0]) / Math.max(1, k[j][0] - k[j - 1][0]))
          sat = mix(k[j - 1][1], k[j][1], g)
          bri = mix(k[j - 1][2], k[j][2], g)
        }
      filter = `saturate(${sat.toFixed(4)}) brightness(${bri.toFixed(4)})`
    }
    ctx.filter = filter
    ctx.globalAlpha = alpha
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
  }
  ctx.globalAlpha = 1
  ctx.filter = 'none'
}

// ── words ──
// in over 400 ms with a small rise, out over 300 ms; in between the words keep drifting up a few pixels, so a held
// card is never a still frame
function envelope(n, from, to) {
  const a = soft((n - from) / IN) * (1 - soft((n - (to - OUT)) / OUT))
  return { a, y: (1 - soft((n - from) / IN)) * RISE - 10 * clamp((n - from) / Math.max(1, to - from)) }
}
function build() {
  layer.textContent = ''
  items = []
  const rows = T.type.filter((t) => t.place === 'row')
  let row = null
  for (const t of T.type) {
    const el = document.createElement('div')
    if (t.kind === 'brand' || t.kind === 'end') {
      el.innerHTML = `<div class="brand">${MARK}<span>Odyssey</span></div><div class="by">powered by REACH</div>` + (t.kind === 'end' ? `<div class="tagline">Explore the life <em>behind</em> every opportunity.</div>` : '')
      el.style.display = 'flex'
      el.style.flexDirection = 'column'
      el.style.gap = '26px'
      if (t.kind === 'end') {
        el.style.alignItems = 'center'
        el.style.left = '0'
        el.style.width = W + 'px'
        el.style.top = '360px'
        el.querySelector('.tagline').style.marginTop = '70px'
      } else {
        el.style.left = '150px'
        el.style.top = '460px'
        el.querySelector('.by').style.paddingLeft = '126px'
      }
      layer.append(el)
      items.push({ t, el, parts: [...el.children] })
      continue
    }
    el.className = t.style + (t.place === 'row' ? ' row' : '')
    el.textContent = t.text
    if (t.place === 'row') {
      // one line, centred, each figure in its own place from the start so nothing moves when the next arrives
      if (!row) {
        row = document.createElement('div')
        row.style.cssText = `left:0;width:${W}px;top:${H / 2 - 30}px;display:flex;justify-content:center;gap:0`
        layer.append(row)
      }
      el.style.position = 'relative'
      if (rows.indexOf(t) > 0) {
        const dot = document.createElement('span')
        dot.className = 'fact row'
        dot.textContent = '·'
        dot.style.cssText = 'position:relative;padding:0 30px;color:var(--text-3)'
        row.append(dot)
        items.push({ t, el: dot, dot: true })
      }
      row.append(el)
      items.push({ t, el })
      continue
    }
    layer.append(el)
    items.push({ t, el })
  }
  // positions need the fonts' metrics
  for (const { t, el } of items) {
    if (t.kind || t.place === 'row') continue
    const w = el.offsetWidth,
      h = el.offsetHeight
    const line = t.line ?? 0
    if (t.style === 'card') Object.assign(el.style, { left: (W - w) / 2 + 'px', top: (H - h) / 2 - 10 + 'px' })
    else if (t.place === 'stack') Object.assign(el.style, { left: (W - w) / 2 + 'px', top: H / 2 - 112 + line * 80 + 'px' })
    else if (t.place === 'sky') Object.assign(el.style, { left: (W - w) / 2 + 'px', top: 380 + 'px' })
    else if (t.place === 'lower-center') Object.assign(el.style, { left: (W - w) / 2 + 'px', top: H - 150 - h + 'px' })
    else Object.assign(el.style, { left: '128px', top: H - 210 - h + line * 76 + 'px' })
  }
}
function words(n) {
  let scrim = 0
  for (const it of items) {
    const { t, el } = it
    if (n < t.from || n >= t.to) {
      el.style.opacity = '0'
      continue
    }
    if (t.kind) {
      // the lockup: the mark and name, then 'powered by REACH' (and the tagline) on the beat
      const k = t.kind === 'end'
      const e = k ? { a: soft((n - t.from) / 30), y: 0 } : envelope(n, t.from, t.to)
      el.style.opacity = '1'
      const [brand, by, tag] = it.parts
      brand.style.opacity = String(e.a)
      brand.style.letterSpacing = mix(0.3, 0.24, soft((n - t.from) / 40)) + 'em'
      const b = k ? soft((n - t.by) / 30) : envelope(n, t.by, t.to).a
      by.style.opacity = String(b)
      if (tag) tag.style.opacity = String(soft((n - t.by - 30) / 30))
      // the end card holds, never still: it closes in by two and a half percent
      const s = k ? 1 + 0.025 * ((n - t.from) / (t.to - t.from)) : 1
      el.style.transform = `translateY(${e.y.toFixed(2)}px) scale(${s.toFixed(5)})`
      continue
    }
    const e = envelope(n, t.from, t.to)
    el.style.opacity = String(e.a)
    el.style.transform = `translateY(${e.y.toFixed(2)}px)`
    if (t.style === 'moment' && t.place !== 'sky' && !it.dot) scrim = Math.max(scrim, e.a)
  }
  return scrim
}
// words over the world sit on a soft shade at the foot of the frame, never on a box
function shade(a) {
  if (a <= 0) return
  const g = ctx.createLinearGradient(0, H, 0, H * 0.45)
  g.addColorStop(0, `rgba(0,0,0,${0.5 * a})`)
  g.addColorStop(0.5, `rgba(0,0,0,${0.22 * a})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, H * 0.45, W, H * 0.55)
}

// ── optional dither (timeline.dither): ±1 code value of triangular noise on everything that is not pure black, so skies and shades do not band
const noise = new Int8Array(W * H + 4099)
{
  let s = 12345
  const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296)
  for (let i = 0; i < noise.length; i++) noise[i] = Math.round(r() + r() - 1)
}
function dither(n) {
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data
  const o = (n * 7919) % 4099
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i] + d[i + 1] + d[i + 2] < 3) continue
    const v = noise[p + o]
    d[i] += v
    d[i + 1] += v
    d[i + 2] += v
  }
  ctx.putImageData(img, 0, 0)
}

window.setup = async (timeline) => {
  T = timeline
  await Promise.all([
    document.fonts.load('italic 400 60px "Bodoni Moda"'),
    document.fonts.load('400 60px "Bodoni Moda"'),
    document.fonts.load('400 60px "Inter Variable"'),
    document.fonts.load('600 60px "Inter Variable"'),
  ])
  await document.fonts.ready
  build()
  return document.fonts.check('italic 400 60px "Bodoni Moda"') && document.fonts.check('600 60px "Inter Variable"')
}
window.render = async (n) => {
  prefetch(n)
  await picture(n)
  const a = words(n)
  shade(a)
  if (T.dither) dither(n)
  return active(n).map((c) => c.shot + ':' + (c.src + n - c.from))
}
