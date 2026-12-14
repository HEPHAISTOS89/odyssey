// Prove the film: format, black and frozen frames (each explained by the edit or reported), repeated frames inside
// takes (a dropped virtual frame), loudness, picture/sound sync at the landing, and one contact sheet per section
// (a frame every half bar, labelled with bar and frame) to read by eye.
//
//   node film/check.mjs [film/out/odyssey.mp4]
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { at, BAR, cues, FPS, root, TOTAL, scratch } from './lib.mjs'
import { timeline } from './edit/timeline.mjs'

const FF = '/opt/homebrew/bin/'
const capturesOnly = process.argv.includes('--captures')
const file = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? root + 'film/out/odyssey.mp4'
const SHEETS = root + 'film/out/sheets/'
const out = []
const log = (s) => (console.log(s), out.push(s))
const ff = (args) => spawnSync(FF + 'ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })
const fail = []
const expect = (ok, what) => (ok ? log('  ok    ' + what) : (log('  FAIL  ' + what), fail.push(what)))

// ── the takes as captured: every frame present, none empty or cut short (a JPEG ends with FF D9), the last one decodes
const takes = [...new Set(timeline().clips.map((c) => c.shot))]
log('Captured takes (film/capture/):')
for (const shot of takes) {
  const dir = root + `film/capture/${shot}/`
  if (!existsSync(dir + 'meta.json')) {
    log(`  FAIL  ${shot}: not captured`)
    fail.push('missing take ' + shot)
    continue
  }
  const m = JSON.parse(readFileSync(dir + 'meta.json', 'utf8'))
  const files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort()
  const bad = files.filter((f) => {
    const b = readFileSync(dir + f)
    return b.length < 1024 || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9
  })
  const decodes = files.length && ff(['-v', 'error', '-i', dir + files.at(-1), '-f', 'null', '-']).status === 0
  expect(files.length === m.frames && !m.stills && !bad.length && decodes, `${shot}: ${files.length} of ${m.frames} frames${m.stills ? ' (STILLS ONLY)' : ''}, ${bad.length} empty or truncated${bad.length ? ' (' + bad.slice(0, 3).join(', ') + ')' : ''}, last frame ${decodes ? 'decodes' : 'DOES NOT DECODE'}`)
}
if (capturesOnly) {
  log(fail.length ? `\n${fail.length} check(s) failed` : '\nAll takes complete.')
  process.exit(fail.length ? 1 : 0)
}

// ── format ──
const probe = JSON.parse(execFileSync(FF + 'ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }))
const v = probe.streams.find((s) => s.codec_type === 'video'),
  a = probe.streams.find((s) => s.codec_type === 'audio')
log('Format: ' + file)
expect(+v.nb_read_frames === TOTAL, `video frames ${v.nb_read_frames} (want ${TOTAL})`)
expect(v.r_frame_rate === '60/1' && v.avg_frame_rate === '60/1', `frame rate ${v.r_frame_rate}, average ${v.avg_frame_rate} (constant 60)`)
expect(Math.abs(+v.duration - 108) < 0.001, `video duration ${(+v.duration).toFixed(3)} s`)
expect(v.width === 1920 && v.height === 1080 && v.profile === 'High' && v.pix_fmt === 'yuv420p', `${v.width}×${v.height} ${v.codec_name} ${v.profile} ${v.pix_fmt}`)
expect(v.color_space === 'bt709' && v.color_primaries === 'bt709' && v.color_transfer === 'bt709', `colour tags ${v.color_space}/${v.color_primaries}/${v.color_transfer} ${v.color_range}`)
expect(a && +a.sample_rate === 48000 && a.channels === 2 && a.codec_name === 'aac', `audio ${a?.codec_name} ${a?.sample_rate} Hz ${a?.channels} ch ${Math.round(a?.bit_rate / 1000)} kb/s, ${(+a?.duration).toFixed(3)} s`)
log(`  file  ${(probe.format.size / 1e6).toFixed(1)} MB, ${Math.round(probe.format.bit_rate / 1000)} kb/s overall`)

// ── what the edit expects to be black or still: no take on screen ──
const tl = timeline()
const picture = (n) => tl.clips.some((c) => n >= c.from && n < c.to)
const words = (n) => tl.type.some((t) => n >= t.from && n < t.to)
const explain = (f0, f1) => {
  const reasons = new Set()
  for (let n = f0; n <= f1; n++) {
    if (n < at(3, 1)) reasons.add('cold open: black, the Earth fading up from it (storyboard 1, "Black.")')
    else if (n < at(5)) reasons.add('cold open: the night side is black but for the lit limb')
    else if (n >= at(16, 4.5) && n < at(17)) reasons.add('the silence before the landing (bar 16, beat 4½)')
    else if (!picture(n) && words(n)) reasons.add('type on black (a card, the figures, or the end card)')
    else if (!picture(n)) reasons.add('black between words')
    else reasons.add('PICTURE EXPECTED')
  }
  return [...reasons].join('; ')
}
const bar = (n) => `bar ${Math.floor(n / BAR) + 1}.${Math.floor((n % BAR) / (BAR / 4)) + 1}`

log('\nBlack frames (blackdetect d=0.05 s, pixel ≤ 0.06, 98 % of the picture):')
const black = [...ff(['-i', file, '-vf', 'blackdetect=d=0.05:pix_th=0.06:pic_th=0.98', '-an', '-f', 'null', '-']).stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)]
for (const m of black) {
  const f0 = Math.round(+m[1] * FPS),
    f1 = Math.round(+m[2] * FPS) - 1
  const why = explain(f0, f1)
  log(`  ${why.includes('EXPECTED') ? 'FAIL' : 'ok  '}  frames ${f0}–${f1} (${bar(f0)}–${bar(f1)}): ${why}`)
  if (why.includes('EXPECTED')) fail.push('black at ' + f0)
}

log('\nFrozen picture (freezedetect: 0.25 s with no change above −60 dB):')
const freeze = [...ff(['-i', file, '-vf', 'freezedetect=n=-60dB:d=0.25', '-an', '-f', 'null', '-']).stderr.matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_end: ([\d.]+)/g)]
if (!freeze.length) log('  none')
for (const m of freeze) {
  const f0 = Math.round(+m[1] * FPS),
    f1 = Math.round(+m[2] * FPS) - 1
  const why = explain(f0, f1)
  // still picture is allowed only where no take is on screen (black, or type on black drifting below the threshold)
  // and in the cold open's fade up from black
  let ok = true
  for (let n = f0; n <= f1; n++) if (picture(n) && n >= at(3, 1)) ok = false
  log(`  ${ok ? 'ok  ' : 'FAIL'}  frames ${f0}–${f1} (${bar(f0)}–${bar(f1)}): ${why}`)
  if (!ok) fail.push('freeze at ' + f0)
}

// ── repeated frames: in the film, and in every take as captured ──
log('\nRepeated consecutive frames in the film where a take is on screen:')
const md5 = ff(['-i', file, '-map', '0:v', '-f', 'framemd5', '-']).stdout.split('\n').filter((l) => /^0,/.test(l)).map((l) => l.split(',').at(-1).trim())
let repeats = 0
for (let n = 1; n < md5.length; n++)
  if (md5[n] === md5[n - 1] && picture(n) && n >= at(3, 1)) {
    repeats++
    if (repeats <= 10) log(`  frame ${n} repeats ${n - 1} (${bar(n)})`)
  }
expect(repeats === 0, `${repeats} repeated frames over ${md5.length}`)
log('Repeated consecutive frames inside each take (a dropped virtual frame):')
for (const shot of new Set(tl.clips.map((c) => c.shot))) {
  const dir = root + `film/capture/${shot}/`
  if (!existsSync(dir)) {
    log(`  FAIL  ${shot}: not captured`)
    fail.push('missing take ' + shot)
    continue
  }
  const files = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort()
  let prev = '',
    same = []
  for (const f of files) {
    const h = createHash('md5').update(readFileSync(dir + f)).digest('hex')
    if (h === prev) same.push(f)
    prev = h
  }
  const m = JSON.parse(readFileSync(dir + 'meta.json', 'utf8'))
  expect(same.length === 0 && !m.stills, `${shot}: ${files.length} frames, ${same.length} repeated${m.stills ? ' (STILLS ONLY)' : ''}${m.errors?.length ? ', page errors: ' + m.errors.length : ''}`)
}

// ── sound ──
log('\nLoudness of the final file (EBU R128):')
const r128 = ff(['-i', file, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
const summary = r128.slice(r128.lastIndexOf('Summary:'))
const I = +summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1],
  LRA = +summary.match(/LRA:\s+([\d.]+) LU/)?.[1],
  TP = +summary.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]
expect(Math.abs(I + 14) <= 0.5, `integrated ${I} LUFS (score: ${cues.loudness.integratedLufs})`)
expect(TP <= -1, `true peak ${TP} dBTP`)
log(`  range ${LRA} LU`)

log('\nPicture and sound at the landing (bar 17 = frame 1920 = 32.000 s = sample 1,536,000):')
const luma = ff(['-i', file, '-vf', `select='between(n\\,${at(17) - 2}\\,${at(17) + 1})',signalstats,metadata=print:key=lavfi.signalstats.YAVG`, '-an', '-f', 'null', '-']).stderr
const ys = [...luma.matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1])
log(`  mean luma, frames ${at(17) - 2}–${at(17) + 1}: ${ys.map((y) => y.toFixed(1)).join(', ')}`)
const cut = ys.findIndex((y, i) => i > 0 && y - ys[i - 1] > 10)
const cutFrame = cut >= 0 ? at(17) - 2 + cut : null
// the decoded sound, from 31.5 s: the first sample above −40 dBFS after the silence
const raw = spawnSync(FF + 'ffmpeg', ['-v', 'error', '-ss', '31.5', '-t', '1', '-i', file, '-map', '0:a', '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 26 }).stdout
const f32 = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
let onset = -1
for (let i = Math.round(0.26 * 48000); i < f32.length; i++)
  if (Math.abs(f32[i]) > 0.01) {
    onset = i
    break
  }
const onsetSample = onset >= 0 ? 31.5 * 48000 + onset : null
expect(cutFrame === at(17), `picture cut lands on frame ${cutFrame}`)
expect(onsetSample !== null && Math.abs(onsetSample - 1536000) <= 48, `impact onset at sample ${onsetSample} (${onsetSample === null ? '?' : ((onsetSample - 1536000) / 48).toFixed(2)} ms from 32.000 s)`)

// ── contact sheets: frames picked out of the film by ffmpeg, labelled and laid out in Chrome (this ffmpeg has no
// drawtext), one sheet per section in film/out/sheets/
await mkdir(SHEETS, { recursive: true })
log('\nContact sheets (a frame every half bar):')
const tmp = (process.env.FILM_WORK ?? scratch + 'work/') + 'sheet/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 4 * 480 + 5 * 8, height: 400 }, deviceScaleFactor: 1 })
for (const s of cues.sections) {
  const picks = []
  for (let n = s.start.frame60; n < s.end.frame60; n += BAR / 2) picks.push(n)
  await rm(tmp, { recursive: true, force: true })
  await mkdir(tmp, { recursive: true })
  ff(['-v', 'error', '-i', file, '-vf', `select='${picks.map((n) => `eq(n\\,${n})`).join('+')}',scale=480:-1`, '-fps_mode', 'passthrough', '-an', '-q:v', '3', tmp + '%03d.jpg'])
  const cells = picks.map((n, i) => {
    const img = readFileSync(tmp + String(i + 1).padStart(3, '0') + '.jpg').toString('base64')
    return `<figure><img src="data:image/jpeg;base64,${img}"><figcaption>bar ${Math.floor(n / BAR) + 1}.${Math.floor((n % BAR) / (BAR / 4)) + 1} · frame ${n}</figcaption></figure>`
  })
  await page.setContent(`<style>body{margin:0;background:#202020;font:500 15px -apple-system,sans-serif;color:#fff}main{display:grid;grid-template-columns:repeat(4,480px);gap:8px;padding:8px}figure{margin:0;position:relative}img{display:block;width:480px;height:270px}figcaption{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.65);padding:2px 6px}</style><main>${cells.join('')}</main>`)
  const target = SHEETS + `${s.index}-${s.key}.jpg`
  await page.screenshot({ path: target, type: 'jpeg', quality: 88, fullPage: true })
  log(`  ${target}`)
}
await browser.close()
await rm(tmp, { recursive: true, force: true })

log(fail.length ? `\n${fail.length} check(s) failed: ${fail.join('; ')}` : '\nAll checks passed.')
await writeFile(root + 'film/out/check.txt', out.join('\n') + '\n')
process.exitCode = fail.length ? 1 : 0
