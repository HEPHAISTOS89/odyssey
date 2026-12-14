// Edit and encode: render every frame of the film in the compositor (film/edit/), in Chrome through Playwright, pipe
// them straight into x264 (no frame files), and mux with the score: film/out/odyssey.mp4 (1080p60 H.264 high, BT.709,
// AAC 256 kb/s), a 720p copy under 25 MB for the README, and a poster frame.
//
// The film is encoded in segments of 600 frames (10 s, each starting on a keyframe) in a work folder on the internal
// disk, then joined without re-encoding. A segment already complete is kept, so an interrupted render resumes where
// it stopped; the finished files are copied to film/out/ once. The captured takes are read one frame at a time.
//
//   node film/render.mjs                 the whole film (resumes from finished segments)
//   node film/render.mjs --fresh         discard finished segments first
//   node film/render.mjs 1800 2100       frames [from, to) only, to <work>/part.mp4 (no audio), for a quick look
//   node film/render.mjs --stills 1920 2400 2880   single frames to <work>/stills/
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { copyFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { root, scratch, TOTAL } from './lib.mjs'
import { timeline } from './edit/timeline.mjs'

const FFMPEG = process.env.FFMPEG ?? '/opt/homebrew/bin/ffmpeg'
const WORK = process.env.FILM_WORK ?? scratch + 'work/'
const OUT = root + 'film/out/'
const SEGMENT = 600
const POSTER = 900 // the turning Earth with the name
const args = process.argv.slice(2)
const stills = args[0] === '--stills' ? args.slice(1).map(Number) : null
const range = !stills && args.filter((a) => /^\d+$/.test(a)).map(Number)
const part = range && range.length === 2

// a small static server: the compositor, the captured takes, the product's fonts
const mounts = {
  '/capture/': root + 'film/capture/',
  '/fonts/inter/': root + 'node_modules/@fontsource-variable/inter/files/',
  '/fonts/bodoni/': root + 'node_modules/@fontsource/bodoni-moda/files/',
  '/': root + 'film/edit/',
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const [prefix, dir] = Object.entries(mounts).find(([p]) => path.startsWith(p))
  const file = normalize(join(dir, path.slice(prefix.length) || 'index.html'))
  if (!file.startsWith(dir) || !existsSync(file) || statSync(file).isDirectory()) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}/`

function ffmpeg(argv) {
  const p = spawn(FFMPEG, ['-y', '-loglevel', 'error', ...argv], { stdio: ['pipe', 'inherit', 'inherit'] })
  p.stdin.on('error', () => {}) // a failed encoder is reported by its exit code
  const done = new Promise((resolve, reject) => p.on('exit', (c) => (c ? reject(Error('ffmpeg exited ' + c)) : resolve())))
  return { stdin: p.stdin, done }
}
const x264 = ['-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-tune', 'film', '-crf', '15', '-g', '120', '-bf', '3']
const bt709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
const toYuv = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p']

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  await mkdir(WORK, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const tl = timeline()
  // a fresh compositor for every segment: frame n depends on n alone, and no browser cache grows over a whole film
  const fresh = async () => {
    await page.goto(origin)
    if (!(await page.evaluate((t) => window.setup(t), tl))) throw Error('the fonts did not load')
  }
  const cdp = await page.context().newCDPSession(page)
  const grab = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true })).data, 'base64')
  const frame = async (n) => {
    try {
      await page.evaluate((n) => window.render(n), n)
    } catch (e) {
      throw Error(`frame ${n} (bar ${Math.floor(n / 120) + 1}): ${e.message.replace(/^page\.evaluate: /, '')}`)
    }
    return grab()
  }
  /** Frames [a, b) into one H.264 file, piped. */
  async function encode(a, b, target) {
    await fresh()
    const enc = ffmpeg(['-f', 'image2pipe', '-framerate', '60', '-c:v', 'png', '-i', '-', ...x264, ...toYuv, ...bt709, '-r', '60', '-fps_mode', 'cfr', '-an', target + '.tmp.mp4'])
    const t0 = Date.now()
    for (let n = a; n < b; n++) {
      const png = await frame(n)
      if (n === POSTER) await writeFile(WORK + 'poster.png', png)
      if (!enc.stdin.write(png)) await new Promise((r) => enc.stdin.once('drain', r))
      if (n % 60 === 0) process.stdout.write(`  frame ${n}/${TOTAL}  ${((Date.now() - t0) / (n - a + 1)).toFixed(0)} ms/frame\r`)
    }
    enc.stdin.end()
    await enc.done
    await rename(target + '.tmp.mp4', target)
  }

  if (stills) {
    await mkdir(WORK + 'stills/', { recursive: true })
    await fresh()
    for (const n of stills) await writeFile(WORK + `stills/${String(n).padStart(5, '0')}.png`, await frame(n))
    console.log(`  ${stills.length} stills in ${WORK}stills/`)
  } else if (part) {
    await encode(range[0], range[1], WORK + 'part.mp4')
    console.log(`  ${WORK}part.mp4: frames ${range[0]}–${range[1] - 1}`)
  } else {
    // a finished segment is kept while everything it shows is unchanged: the clips and words on screen in it, the
    // takes' meta (a new shoot changes it), and the compositor itself
    const edit = readFileSync(root + 'film/edit/edit.js', 'utf8')
    const stampOf = (a, b) => {
      const clips = tl.clips.filter((c) => c.from < b && c.to > a)
      const metas = clips.map((c) => readFileSync(root + `film/capture/${c.shot}/meta.json`, 'utf8'))
      const type = tl.type.filter((t) => t.from < b && t.to > a)
      return createHash('sha1').update(JSON.stringify({ clips, type, metas, focus: clips.map((c) => tl.focus[c.shot]) }) + edit).digest('hex')
    }
    if (args.includes('--fresh')) await rm(WORK + 'segments/', { recursive: true, force: true })
    await mkdir(WORK + 'segments/', { recursive: true })
    const list = []
    const t0 = Date.now()
    for (let a = 0; a < TOTAL; a += SEGMENT) {
      const target = WORK + `segments/${String(a).padStart(5, '0')}.mp4`
      list.push(`file '${target}'`)
      const b = Math.min(TOTAL, a + SEGMENT)
      const stamp = stampOf(a, b)
      if (existsSync(target) && existsSync(target + '.stamp') && readFileSync(target + '.stamp', 'utf8') === stamp) continue
      await encode(a, b, target)
      await writeFile(target + '.stamp', stamp)
      if (a <= POSTER && POSTER < b) await rm(WORK + 'poster.jpg', { force: true })
    }
    if (!existsSync(WORK + 'poster.png')) {
      await fresh()
      await writeFile(WORK + 'poster.png', await frame(POSTER))
    }
    console.log(`\n  ${TOTAL} frames in ${Math.round((Date.now() - t0) / 1000)} s`)
    await writeFile(WORK + 'segments.txt', list.join('\n') + '\n')
    const film = WORK + 'odyssey.mp4'
    await ffmpeg(['-f', 'concat', '-safe', '0', '-i', WORK + 'segments.txt', '-i', root + 'film/score/out/score.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...bt709, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', film]).done
    // 720p for the README: two passes at a bitrate that lands under 25 MB for 108 s
    const small = WORK + 'odyssey-720p.mp4'
    const common = ['-i', film, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-b:v', '1550k', '-maxrate', '2600k', '-bufsize', '5200k', ...bt709]
    await ffmpeg([...common, '-pass', '1', '-passlogfile', WORK + 'x264-720p', '-an', '-f', 'mp4', '/dev/null']).done
    await ffmpeg([...common, '-pass', '2', '-passlogfile', WORK + 'x264-720p', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', small]).done
    await ffmpeg(['-i', WORK + 'poster.png', '-q:v', '2', WORK + 'poster.jpg']).done
    // one copy each to the repository's (external) drive
    await mkdir(OUT, { recursive: true })
    for (const f of ['odyssey.mp4', 'odyssey-720p.mp4', 'poster.png', 'poster.jpg']) await copyFile(WORK + f, OUT + f)
    console.log(`  ${OUT}odyssey.mp4 ${(statSync(OUT + 'odyssey.mp4').size / 1e6).toFixed(1)} MB, odyssey-720p.mp4 ${(statSync(OUT + 'odyssey-720p.mp4').size / 1e6).toFixed(1)} MB`)
  }
  if (errors.length) throw Error('compositor errors: ' + errors.join(' / '))
} finally {
  await browser.close()
  server.close()
}
