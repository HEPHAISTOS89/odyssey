/**
 * Measures a render, because nobody here can listen to it.
 *
 *   npx tsx film/score/analyze.ts [imagesDir]
 *
 * Reads film/score/out/score.wav, the stems and cues.json and prints: loudness per section, octave-band balance per
 * section, energy above the band limit and below 40 Hz, stereo correlation, stem loudness per section, click
 * candidates at note boundaries, impact onsets against the grid, and where digital silence begins. With an images
 * directory it also draws spectrograms and a waveform with ffmpeg, and sample-accurate zooms (impacts, the silence,
 * note boundaries, the tail) with its own plotter. The `-db` zooms use a 90 dB logarithmic amplitude scale.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { integratedLoudness } from './loudness.ts';
import { OUT_DIR, STEMS } from './render.ts';
import { readWav } from './wav.ts';

const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'].find((p) => existsSync(p));

interface Pos {
  sample: number;
  bar: number;
  beat: number;
}
interface Cues {
  sampleRate: number;
  totalSamples: number;
  sections: { index: number; key: string; name: string; start: Pos; end: Pos }[];
  impacts: (Pos & { kind: string })[];
  silences: { start: Pos; end: Pos }[];
}

// ---------------------------------------------------------------- FFT

export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] += xr;
        im[a] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** Mean power spectrum (both channels) over [from, to), Hann window. */
export function spectrum(ch: Float32Array[], from: number, to: number, size = 8192): Float64Array {
  const p = new Float64Array(size / 2 + 1);
  const w = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const wsum = w.reduce((s, x) => s + x * x, 0);
  let frames = 0;
  for (let s = from; s + size <= to; s += size / 2) {
    for (const x of ch) {
      const re = new Float64Array(size);
      const im = new Float64Array(size);
      for (let i = 0; i < size; i++) re[i] = x[s + i]! * w[i]!;
      fft(re, im);
      for (let k = 0; k <= size / 2; k++) p[k] += (re[k]! ** 2 + im[k]! ** 2) / wsum;
    }
    frames++;
  }
  for (let k = 0; k < p.length; k++) p[k] /= Math.max(1, frames);
  return p;
}

export const BANDS: [string, number, number][] = [
  ['<40', 0, 40],
  ['40-80', 40, 80],
  ['80-160', 80, 160],
  ['160-315', 160, 315],
  ['315-630', 315, 630],
  ['.63-1.25k', 630, 1250],
  ['1.25-2.5k', 1250, 2500],
  ['2.5-5k', 2500, 5000],
  ['5-10k', 5000, 10000],
  ['10-19k', 10000, 19000],
  ['>19k', 19000, 24001],
];

export function bandsDb(p: Float64Array, sr: number, size: number): number[] {
  const tot = p.reduce((s, x) => s + x, 0);
  return BANDS.map(([, lo, hi]) => {
    let e = 0;
    for (let k = 0; k < p.length; k++) {
      const f = (k * sr) / size;
      if (f >= lo && f < hi) e += p[k]!;
    }
    return 10 * Math.log10(Math.max(e, 1e-30) / Math.max(tot, 1e-30));
  });
}

export function correlation(L: Float32Array, R: Float32Array, from: number, to: number): number {
  let lr = 0;
  let ll = 0;
  let rr = 0;
  for (let i = from; i < to; i++) {
    lr += L[i]! * R[i]!;
    ll += L[i]! * L[i]!;
    rr += R[i]! * R[i]!;
  }
  return ll > 0 && rr > 0 ? lr / Math.sqrt(ll * rr) : 1;
}

/**
 * Discontinuities (clicks): a click is an isolated spike in the 4th difference of the waveform. For each 0.5 ms
 * frame the peak |4th difference| is compared with the largest peak in the surrounding +-20 ms (excluding +-1 ms):
 * periodic edges of a bright oscillator and the attack of a note repeat within that window, a discontinuity does not.
 * Reported when the ratio exceeds `ratio` and the spike could be audible (a step of about -75 dBFS).
 */
export function clicks(ch: Float32Array[], sr: number, ratio = 6): number[] {
  const n = ch[0]!.length;
  const d = new Float64Array(n);
  for (const x of ch) {
    for (let i = 4; i < n; i++) {
      const v = x[i]! - 4 * x[i - 1]! + 6 * x[i - 2]! - 4 * x[i - 3]! + x[i - 4]!;
      d[i] = Math.max(d[i]!, Math.abs(v));
    }
  }
  const frame = Math.round(sr / 2000);
  const frames = Math.floor(n / frame);
  const peak = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let p = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) p = Math.max(p, d[i]!);
    peak[f] = p;
  }
  const out: number[] = [];
  const W = 40;
  for (let f = W; f < frames - W; f++) {
    if (peak[f]! < 1e-3) continue;
    let around = 0;
    for (let k = f - W; k <= f + W; k++) if (Math.abs(k - f) > 2) around = Math.max(around, peak[k]!);
    if (peak[f]! > ratio * around) out.push(f * frame);
  }
  return out;
}

/** The 1 ms frame within +-20 ms of a cue where short-time energy rises the most, as an offset in samples. */
export function onsetNear(ch: Float32Array[], cue: number, sr: number): number {
  const frame = Math.round(sr / 1000);
  let best = 0;
  let bestOff = 0;
  const energy = (s: number): number => {
    let e = 0;
    for (const x of ch) for (let i = s; i < s + frame; i++) e += (x[i] ?? 0) ** 2;
    return e;
  };
  for (let off = -20 * frame; off <= 20 * frame; off += 24) {
    const before = energy(cue + off - frame);
    const after = energy(cue + off);
    const rise = 10 * Math.log10((after + 1e-12) / (before + 1e-12));
    if (rise > best) {
      best = rise;
      bestOff = off;
    }
  }
  return bestOff;
}

/**
 * Sample-accurate waveform plot (both channels, min/max per pixel column, polyline when zoomed in past one sample
 * per pixel) with red markers at given samples. Written as PPM and converted to PNG with ffmpeg.
 */
function plot(ch: Float32Array[], from: number, to: number, markers: number[], file: string, ffmpeg: string, dB = false): void {
  const W = 1200;
  const H = 360;
  const img = Buffer.alloc(W * H * 3, 16);
  const set = (x: number, y: number, r: number, g: number, b: number): void => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const o = (y * W + x) * 3;
    img[o] = r;
    img[o + 1] = g;
    img[o + 2] = b;
  };
  const span = to - from;
  let peak = 1e-9;
  for (const c of ch) for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(c[i] ?? 0));
  const lane = H / ch.length;
  const colours: [number, number, number][] = [
    [127, 178, 255],
    [255, 178, 127],
  ];
  const yOf = (v: number, k: number): number => {
    let u = v / peak;
    if (dB) u = Math.sign(v) * Math.max(0, 1 + (20 * Math.log10(Math.abs(v) / peak + 1e-12)) / 90);
    return Math.round(lane * k + lane / 2 - (u * (lane / 2 - 6)));
  };
  ch.forEach((c, k) => {
    for (let x = 0; x < W; x++) set(x, Math.round(lane * k + lane / 2), 60, 60, 70);
    let prevY = yOf(c[from] ?? 0, k);
    for (let x = 0; x < W; x++) {
      const a = from + Math.floor((x * span) / W);
      const b = Math.max(a + 1, from + Math.floor(((x + 1) * span) / W));
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = a; i < b; i++) {
        const v = c[i] ?? 0;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      let y0 = yOf(hi, k);
      let y1 = yOf(lo, k);
      if (span < W) {
        y0 = Math.min(y0, prevY);
        y1 = Math.max(y1, prevY);
        prevY = yOf(c[a] ?? 0, k);
      }
      for (let y = y0; y <= y1; y++) set(x, y, ...colours[k % 2]!);
    }
  });
  for (const m of markers) {
    const x = Math.round(((m - from) / span) * W);
    for (let y = 0; y < H; y += 2) set(x, y, 255, 60, 60);
  }
  const ppm = Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), img]);
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'ppm', '-i', '-', file], { input: ppm });
}

const fmt = (x: number, w = 7, d = 1): string => (Number.isFinite(x) ? x.toFixed(d) : '-inf').padStart(w);

function sectionLoudness(ch: Float32Array[], from: number, to: number, sr: number): number {
  return integratedLoudness(
    ch.map((c) => c.subarray(from, to)),
    sr,
  );
}

function main(): void {
  const imagesDir = process.argv[2];
  const cues = JSON.parse(readFileSync(join(OUT_DIR, 'cues.json'), 'utf8')) as Cues;
  const master = readWav(join(OUT_DIR, 'score.wav'));
  const [L, R] = master.channels as [Float32Array, Float32Array];
  const sr = master.sampleRate;
  const n = L.length;
  console.log(`score.wav: ${sr} Hz, ${master.bitsPerSample}-bit, ${master.channels.length} ch, ${n} samples = ${n / sr} s`);

  let nan = 0;
  let clip = 0;
  let dcL = 0;
  let dcR = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(L[i]!) || !Number.isFinite(R[i]!)) nan++;
    if (Math.abs(L[i]!) >= 0.9999 || Math.abs(R[i]!) >= 0.9999) clip++;
    dcL += L[i]!;
    dcR += R[i]!;
  }
  let lastNonZero = -1;
  for (let i = n - 1; i >= 0; i--) {
    if (L[i] !== 0 || R[i] !== 0) {
      lastNonZero = i;
      break;
    }
  }
  console.log(`non-finite ${nan}, samples at full scale ${clip}, DC L ${(dcL / n).toExponential(2)} R ${(dcR / n).toExponential(2)}`);
  console.log(`last non-zero sample ${lastNonZero} (${(lastNonZero / sr).toFixed(4)} s); digital silence for the last ${((n - 1 - lastNonZero) / sr * 1000).toFixed(1)} ms`);
  console.log(`correlation overall ${correlation(L, R, 0, n).toFixed(3)}`);
  {
    // mono fold-down: loudness of (L+R)/2 in both channels against the stereo programme
    const M = new Float32Array(n);
    for (let i = 0; i < n; i++) M[i] = 0.5 * (L[i]! + R[i]!);
    const mono = integratedLoudness([M, M], sr);
    console.log(`mono fold-down ${mono.toFixed(2)} LUFS against stereo ${integratedLoudness([L, R], sr).toFixed(2)} LUFS`);
  }

  // per section
  const stems = Object.fromEntries(STEMS.map((s) => [s, readWav(join(OUT_DIR, 'stems', `${s}.wav`)).channels])) as Record<string, Float32Array[]>;
  console.log('\nsection                  LUFS   corr |' + BANDS.map(([b]) => b.padStart(10)).join(''));
  for (const s of cues.sections) {
    const a = s.start.sample;
    const b = s.end.sample;
    const p = spectrum([L, R], a, b);
    const bands = bandsDb(p, sr, 8192);
    console.log(
      `${`${s.index}. ${s.name}`.padEnd(22)} ${fmt(sectionLoudness([L, R], a, b, sr))} ${fmt(correlation(L, R, a, b), 6, 2)} |` +
        bands.map((d) => fmt(d, 10)).join(''),
    );
  }
  const whole = bandsDb(spectrum([L, R], 0, n), sr, 8192);
  console.log(`${'whole film'.padEnd(22)} ${fmt(integratedLoudness([L, R], sr))} ${fmt(correlation(L, R, 0, n), 6, 2)} |` + whole.map((d) => fmt(d, 10)).join(''));

  console.log('\nloudness per bar (ungated mean over the bar, LUFS), eight bars per line');
  const bars = Math.round(n / 96000);
  const row: string[] = [];
  for (let b = 0; b < bars; b++) {
    row.push(fmt(sectionLoudness([L, R], b * 96000, (b + 1) * 96000, sr), 6));
    if (b % 8 === 7 || b === bars - 1) {
      console.log(`  bars ${String(b - (b % 8) + 1).padStart(2)}-${String(b + 1).padStart(2)} ${row.join('')}`);
      row.length = 0;
    }
  }

  console.log('\nstem loudness per section (LUFS, ungated short sections may read -inf)');
  console.log('section'.padEnd(22) + STEMS.map((s) => s.padStart(8)).join(''));
  for (const s of cues.sections) {
    const row = STEMS.map((st) => fmt(sectionLoudness(stems[st]!, s.start.sample, s.end.sample, sr), 8));
    console.log(`${`${s.index}. ${s.name}`.padEnd(22)}${row.join('')}`);
  }

  console.log('\nimpact onsets: largest 1 ms energy rise within 20 ms of each cue (master and impacts stem), and the impact stem just before');
  const imp = stems['impacts']!;
  for (const im of cues.impacts) {
    let first = -1;
    for (let i = im.sample - 240; i < im.sample + 4800; i++) {
      if (imp[0]![i] !== 0 || imp[1]![i] !== 0) {
        first = i;
        break;
      }
    }
    console.log(
      `  bar ${String(im.bar).padStart(2)} ${im.kind.padEnd(8)} cue ${im.sample}  rise in master at ${onsetNear([L, R], im.sample, sr) >= 0 ? '+' : ''}${onsetNear([L, R], im.sample, sr)}  in stem at ${onsetNear(imp, im.sample, sr)}  stem first non-zero from -5 ms: ${first - im.sample}`,
    );
  }
  for (const g of cues.silences) {
    let nonzero = 0;
    for (let i = g.start.sample; i < g.end.sample; i++) if (L[i] !== 0 || R[i] !== 0) nonzero++;
    let firstAfter = -1;
    for (let i = g.start.sample; i < n; i++) {
      if (L[i] !== 0 || R[i] !== 0) {
        firstAfter = i;
        break;
      }
    }
    console.log(`silence ${g.start.sample}..${g.end.sample}: ${nonzero} non-zero samples; first sound after it at ${firstAfter} (grid ${g.end.sample})`);
  }

  console.log('\nclick candidates: isolated 4th-difference spikes (6x anything within 20 ms); drums and impacts are transients by design');
  for (const st of STEMS) {
    const c = clicks(stems[st]!, sr);
    console.log(`  ${st.padEnd(7)} ${c.length} ${c.slice(0, 8).map((s) => (s / sr).toFixed(3)).join(' ')}`);
  }

  if (imagesDir && FFMPEG) {
    mkdirSync(imagesDir, { recursive: true });
    const wav = join(OUT_DIR, 'score.wav');
    const run = (args: string[]): void => {
      execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
    };
    run(['-i', wav, '-lavfi', 'showspectrumpic=s=1600x800:legend=1:scale=log:fscale=lin:color=intensity', join(imagesDir, 'spectrogram-linear.png')]);
    run(['-i', wav, '-lavfi', 'showspectrumpic=s=1600x800:legend=1:scale=log:fscale=log:color=intensity', join(imagesDir, 'spectrogram-log.png')]);
    // the low end needs a long FFT (the picture's height sets it): 8192 rows, 0-250 Hz shown, then scaled down
    run([
      '-i',
      wav,
      '-lavfi',
      'showspectrumpic=s=1600x8192:legend=0:scale=log:fscale=lin:stop=250:color=intensity,scale=1600:600',
      join(imagesDir, 'spectrogram-low-0-250Hz.png'),
    ]);
    const wave = (input: string[], out: string, w = 1600, h = 400): void =>
      run([
        ...input,
        '-filter_complex',
        `color=c=0x101014:s=${w}x${h}[bg];[0:a]showwavespic=s=${w}x${h}:split_channels=1:colors=0x7fb2ff|0xffb27f[w];[bg][w]overlay=format=auto:shortest=1`,
        '-frames:v',
        '1',
        out,
      ]);
    wave(['-i', wav], join(imagesDir, 'waveform.png'));
    const ms = (x: number): number => Math.round((x * sr) / 1000);
    for (const im of cues.impacts) {
      plot([L, R], im.sample - ms(10), im.sample + ms(30), [im.sample], join(imagesDir, `zoom-bar${im.bar}-${im.kind}.png`), FFMPEG);
      plot(imp, im.sample - ms(2), im.sample + ms(4), [im.sample], join(imagesDir, `zoom-bar${im.bar}-${im.kind}-stem-samples.png`), FFMPEG);
    }
    for (const g of cues.silences) {
      plot([L, R], g.start.sample - ms(40), g.end.sample + ms(20), [g.start.sample, g.end.sample], join(imagesDir, 'zoom-silence.png'), FFMPEG);
      plot([L, R], g.start.sample - ms(40), g.end.sample + ms(20), [g.start.sample, g.end.sample], join(imagesDir, 'zoom-silence-db.png'), FFMPEG, true);
    }
    // note boundaries on the tonal stems: the first piano note of the motif, a pad chord change, an arp note
    const at = (bar: number, beat = 0): number => Math.round((bar - 1) * 96000 + beat * 24000);
    plot(stems['keys']!, at(7) - ms(5), at(7) + ms(40), [at(7)], join(imagesDir, 'zoom-piano-onset.png'), FFMPEG);
    plot(stems['arp']!, at(17, 0.5) - ms(5), at(17, 0.5) + ms(30), [at(17, 0.5)], join(imagesDir, 'zoom-arp-onset.png'), FFMPEG);
    plot(stems['arp']!, at(17) + ms(120), at(17) + ms(200), [], join(imagesDir, 'zoom-arp-release.png'), FFMPEG);
    plot(stems['bass']!, at(19) - ms(60), at(19) + ms(60), [at(19)], join(imagesDir, 'zoom-sub-change.png'), FFMPEG);
    plot([L, R], n - 3 * sr, n, [n - 2400], join(imagesDir, 'zoom-tail.png'), FFMPEG);
    plot([L, R], n - 3 * sr, n, [n - 2400], join(imagesDir, 'zoom-tail-db.png'), FFMPEG, true);
    console.log(`\nimages in ${imagesDir}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
