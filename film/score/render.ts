/**
 * Renders the Odyssey film score from the bar grid.
 *
 *   npx tsx film/score/render.ts
 *
 * Writes film/score/out/score.wav (48 kHz, stereo, 24-bit, -14 LUFS integrated, true peak <= -1 dBTP), one stem per
 * layer in film/score/out/stems/, and film/score/out/cues.json (bars, beats, sections, every impact to the sample).
 * No dependency beyond Node; every sound is synthesised; the output is bit-identical on every run.
 *
 * To re-cut the film, change a section's `bars` in grid.ts and run this again.
 * `--hash` renders without writing and prints the SHA-256 of the master (a determinism check).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compose, type Score } from './composition.ts';
import {
  Biquad,
  FADE,
  SAW,
  SR,
  Svf,
  TAU,
  TRIANGLE,
  WARM_SAW,
  brickwall,
  dbToGain,
  makeStereo,
  type Stereo,
} from './dsp.ts';
import { HALL, PLATE, glue, limiterGain, pingPong, reverb, saturate, sidechainCurve } from './effects.ts';
import {
  BEATS_PER_BAR,
  BPM,
  FPS,
  Grid,
  SAMPLES_PER_BAR,
  SAMPLES_PER_BEAT,
  SAMPLE_RATE,
  frame60,
  seconds,
  type SectionSpec,
} from './grid.ts';
import * as I from './instruments.ts';
import { integratedLoudness, measure, truePeakEnvelope } from './loudness.ts';
import { encodeWav24 } from './wav.ts';

export const TARGET_LUFS = -14;
export const CEILING_DBTP = -1.3;

export type StemName = 'atmos' | 'pads' | 'keys' | 'arp' | 'lead' | 'bass' | 'drums' | 'risers' | 'impacts';
export const STEMS: readonly StemName[] = ['atmos', 'pads', 'keys', 'arp', 'lead', 'bass', 'drums', 'risers', 'impacts'];

interface Layer {
  readonly name: string;
  readonly stem: StemName;
  readonly gainDb: number;
  readonly hall?: number;
  readonly plate?: number;
  readonly delay?: number;
  readonly hp?: number;
  /** Optional low-pass (12 dB/oct). */
  readonly lp?: number;
  /** Peaking EQ bands: [Hz, Q, dB]. */
  readonly eq?: readonly (readonly [number, number, number])[];
  /** Depth of the kick-keyed duck, 0..1. */
  readonly sidechain?: number;
  /** Follows the pad cut-off and level automation: 'pad' (two poles, bright) or 'body' (one pole, an octave darker). */
  readonly busFilter?: 'pad' | 'body';
  readonly render: (out: Stereo, s: Score) => void;
}

const PAD: I.PadPatch = { table: WARM_SAW, unison: 7, detuneCents: 13, width: 0.8, attack: 0.9, decay: 3, sustain: 0.85, release: 1.9, driftCents: 2.5 };
const BODY: I.PadPatch = { table: TRIANGLE, unison: 3, detuneCents: 6, width: 0.3, attack: 1.2, decay: 4, sustain: 0.9, release: 2, driftCents: 1.5 };
const SHIMMER: I.PadPatch = { table: SAW, unison: 4, detuneCents: 9, width: 0.9, attack: 1.6, decay: 4, sustain: 0.9, release: 2.6, driftCents: 3 };
const PLUCK: I.PluckPatch = { decay: 0.3, release: 0.06, cutoffBase: 1.6, cutoffEnv: 12, cutoffDecay: 0.085, detuneCents: 7 };

const LAYERS: readonly Layer[] = [
  { name: 'drone', stem: 'atmos', gainDb: -21, hall: 0.3, render: (o, s) => I.drone(o, s.notes.drone) },
  { name: 'air', stem: 'atmos', gainDb: -33, hall: 0.25, render: (o, s) => I.air(o, s.curves.air, 'air') },
  { name: 'shimmer', stem: 'atmos', gainDb: -19, hall: 0.6, hp: 900, lp: 6000, sidechain: 0.3, render: (o, s) => I.pad(o, s.notes.shimmer, SHIMMER, 'shimmer') },
  { name: 'pad', stem: 'pads', gainDb: -16, hall: 0.3, hp: 150, eq: [[380, 0.9, -3.5], [5200, 0.7, 2]], sidechain: 0.45, busFilter: 'pad', render: (o, s) => I.pad(o, s.notes.pad, PAD, 'pad') },
  { name: 'body', stem: 'pads', gainDb: -18, hall: 0.18, hp: 65, eq: [[320, 1, -2.5]], sidechain: 0.5, busFilter: 'body', render: (o, s) => I.pad(o, s.notes.body, BODY, 'body') },
  { name: 'piano', stem: 'keys', gainDb: 7, hall: 0.32, delay: 0.1, hp: 45, eq: [[350, 1, -2]], render: (o, s) => I.piano(o, s.notes.piano, { brightness: 1, damper: 0.16 }, 'piano') },
  { name: 'arp', stem: 'arp', gainDb: -8, hall: 0.16, delay: 0.3, hp: 170, sidechain: 0.3, render: (o, s) => I.pluck(o, s.notes.arp, PLUCK, 'arp') },
  { name: 'lead', stem: 'lead', gainDb: -7, hall: 0.28, delay: 0.18, hp: 160, render: (o, s) => I.lead(o, s.notes.lead, 'lead') },
  { name: 'bell', stem: 'lead', gainDb: -15, hall: 0.45, delay: 0.22, hp: 400, render: (o, s) => I.bell(o, s.notes.bell, 1.2, 'bell') },
  { name: 'sub', stem: 'bass', gainDb: -13, sidechain: 0.75, render: (o, s) => I.sub(o, s.notes.sub) },
  { name: 'pulse', stem: 'bass', gainDb: -15, hp: 40, sidechain: 0.4, render: (o, s) => I.pulse(o, s.notes.pulse, s.curves.pulseCutoff, 'pulse') },
  { name: 'kick', stem: 'drums', gainDb: -7, plate: 0.02, render: (o, s) => I.kick(o, s.hits.kick, 'kick') },
  { name: 'clap', stem: 'drums', gainDb: -17, plate: 0.22, hall: 0.06, render: (o, s) => I.clap(o, s.hits.clap, 'clap') },
  { name: 'hat', stem: 'drums', gainDb: -23, plate: 0.08, render: (o, s) => I.hat(o, s.hits.hat, 'hat') },
  { name: 'shaker', stem: 'drums', gainDb: -26, plate: 0.1, render: (o, s) => I.shaker(o, s.hits.shaker, 'shaker') },
  { name: 'tom', stem: 'drums', gainDb: -9, plate: 0.12, hall: 0.1, render: (o, s) => I.tom(o, s.hits.tom, 'tom') },
  { name: 'rim', stem: 'drums', gainDb: -23, plate: 0.18, render: (o, s) => I.rim(o, s.hits.rim, 'rim') },
  { name: 'risers', stem: 'risers', gainDb: -17, hall: 0.3, render: (o, s) => I.risers(o, s.risers, 'risers') },
  { name: 'impacts', stem: 'impacts', gainDb: -9, hall: 0.35, render: (o, s) => I.impacts(o, s.impacts, 'impacts') },
];

/** Dotted eighth at 120 BPM. */
const DELAY = { samples: (SAMPLES_PER_BEAT * 3) / 4, feedback: 0.36, hp: 300, lp: 4200 };

function busFilter(buf: Stereo, s: Score, kind: 'pad' | 'body'): void {
  const total = buf.L.length;
  const f = [new Svf(), new Svf(), new Svf(), new Svf()];
  for (let b = 0; b < total; b += 16) {
    const t = b / SR;
    const fc = s.curves.padCutoff.value(b) * 2 ** (0.28 * Math.sin(TAU * 0.06 * t)) * (kind === 'body' ? 0.5 : 1);
    const g = s.curves.padLevel.value(b);
    for (const x of f) x.set(fc, kind === 'pad' ? 0.62 : 0.7);
    const e = Math.min(total, b + 16);
    if (kind === 'pad') {
      for (let i = b; i < e; i++) {
        buf.L[i] = f[1]!.lp(f[0]!.lp(buf.L[i]!)) * g;
        buf.R[i] = f[3]!.lp(f[2]!.lp(buf.R[i]!)) * g;
      }
    } else {
      for (let i = b; i < e; i++) {
        buf.L[i] = f[0]!.lp(buf.L[i]!) * g;
        buf.R[i] = f[2]!.lp(buf.R[i]!) * g;
      }
    }
  }
}

/** Zero in the score's silences, with a 4 ms fade into them. */
function gateGaps(buf: Stereo, s: Score): void {
  for (const g of s.gaps) {
    for (let i = Math.max(0, g.start - FADE); i < g.start; i++) {
      const k = (g.start - i) / FADE;
      buf.L[i] = buf.L[i]! * k;
      buf.R[i] = buf.R[i]! * k;
    }
    buf.L.fill(0, g.start, g.end);
    buf.R.fill(0, g.start, g.end);
  }
}

/** Zero in the score's silences (with a 4 ms fade into them) and the final fade to digital silence. */
function gateAndFade(buf: { L: ArrayLike<number> & { [i: number]: number }; R: ArrayLike<number> & { [i: number]: number } }, s: Score): void {
  const total = buf.L.length;
  for (const g of s.gaps) {
    for (let i = Math.max(0, g.start - FADE); i < g.start; i++) {
      const k = (g.start - i) / FADE;
      buf.L[i] *= k;
      buf.R[i] *= k;
    }
    for (let i = g.start; i < g.end; i++) buf.L[i] = buf.R[i] = 0;
  }
  const { start, end } = s.fade;
  for (let i = start; i < total; i++) {
    const k = i >= end ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (i - start)) / (end - start));
    buf.L[i] *= k;
    buf.R[i] *= k;
  }
}

export function renderStem(stem: StemName, s: Score, duck: Float32Array, log: (m: string) => void): Stereo {
  const n = s.grid.totalSamples;
  const out = makeStereo(n);
  let hall: Stereo | undefined;
  let plate: Stereo | undefined;
  let delay: Stereo | undefined;
  for (const layer of LAYERS.filter((l) => l.stem === stem)) {
    const t0 = performance.now();
    const buf = makeStereo(n);
    layer.render(buf, s);
    if (layer.busFilter) busFilter(buf, s, layer.busFilter);
    if (layer.hp) {
      Biquad.highpass(layer.hp).run(buf.L);
      Biquad.highpass(layer.hp).run(buf.R);
    }
    if (layer.lp) {
      Biquad.lowpass(layer.lp).run(buf.L);
      Biquad.lowpass(layer.lp).run(buf.R);
    }
    for (const [fc, q, db] of layer.eq ?? []) {
      Biquad.peak(fc, q, db).run(buf.L);
      Biquad.peak(fc, q, db).run(buf.R);
    }
    // filter tails of choked notes must not reach the dry mix or re-excite a cleared reverb inside a silence
    gateGaps(buf, s);
    const g = dbToGain(layer.gainDb);
    const depth = layer.sidechain ?? 0;
    if (layer.hall) hall ??= makeStereo(n);
    if (layer.plate) plate ??= makeStereo(n);
    if (layer.delay) delay ??= makeStereo(n);
    for (let i = 0; i < n; i++) {
      const k = g * (1 - depth * duck[i]!);
      const l = buf.L[i]! * k;
      const r = buf.R[i]! * k;
      out.L[i] += l;
      out.R[i] += r;
      if (hall && layer.hall) {
        hall.L[i] += l * layer.hall;
        hall.R[i] += r * layer.hall;
      }
      if (plate && layer.plate) {
        plate.L[i] += l * layer.plate;
        plate.R[i] += r * layer.plate;
      }
      if (delay && layer.delay) {
        delay.L[i] += l * layer.delay;
        delay.R[i] += r * layer.delay;
      }
    }
    log(`  ${layer.name.padEnd(8)} ${(performance.now() - t0).toFixed(0).padStart(6)} ms`);
  }
  const kills = s.gaps.map((g) => g.start);
  const t0 = performance.now();
  const returns: Stereo[] = [];
  if (delay) {
    const d = pingPong(delay, DELAY, kills);
    returns.push(d);
    if (hall) {
      for (let i = 0; i < n; i++) {
        hall.L[i] += d.L[i]! * 0.25;
        hall.R[i] += d.R[i]! * 0.25;
      }
    }
  }
  if (hall) returns.push(reverb(hall, HALL, kills));
  if (plate) returns.push(reverb(plate, PLATE, kills));
  for (const r of returns) {
    for (let i = 0; i < n; i++) {
      out.L[i] += r.L[i]!;
      out.R[i] += r.R[i]!;
    }
  }
  // the master EQ (high-pass, a gentle tilt away from the low mids) and the 18.5 kHz ceiling live on every stem so
  // that the stems still sum to the mix
  for (const ch of [out.L, out.R]) {
    Biquad.highpass(30, 0.6).run(ch);
    Biquad.peak(420, 0.8, -1.5).run(ch);
    Biquad.highShelf(7000, 1.5).run(ch);
    for (const f of brickwall(18_500)) f.run(ch);
  }
  gateAndFade(out, s);
  log(`  ${'fx'.padEnd(8)} ${(performance.now() - t0).toFixed(0).padStart(6)} ms`);
  return out;
}

export interface RenderResult {
  grid: Grid;
  score: Score;
  master: [Float32Array, Float32Array];
  stems: Record<StemName, Stereo>;
  cueSheet: CueSheet;
}

export interface CueSheet {
  [key: string]: unknown;
}

export function renderScore(specs?: readonly SectionSpec[], log: (m: string) => void = () => {}): RenderResult {
  const grid = new Grid(specs);
  const score = compose(grid);
  const n = grid.totalSamples;
  const duck = sidechainCurve(n, score.hits.kick);

  const stems = {} as Record<StemName, Stereo>;
  const mixL = new Float64Array(n);
  const mixR = new Float64Array(n);
  for (const stem of STEMS) {
    log(`stem ${stem}`);
    const st = renderStem(stem, score, duck, log);
    stems[stem] = st;
    for (let i = 0; i < n; i++) {
      mixL[i] += st.L[i]!;
      mixR[i] += st.R[i]!;
    }
  }

  // master bus: level the mix, glue, saturate, limit to the loudness target
  const t0 = performance.now();
  const raw = integratedLoudness([mixL, mixR], SR);
  const pre = dbToGain(-17 - raw);
  for (let i = 0; i < n; i++) {
    mixL[i] *= pre;
    mixR[i] *= pre;
  }
  const glueStats = glue(mixL, mixR, { thresholdDb: -19, ratio: 1.8, kneeDb: 8, attackMs: 25, releaseMs: 280 });
  saturate(mixL, 0.05);
  saturate(mixR, 0.05);
  // the ceiling again after saturation: its third harmonics of the hats must not climb above 18.5 kHz
  for (const ch of [mixL, mixR]) {
    for (const f of brickwall(18_500)) for (let i = 0; i < n; i++) ch[i] = f.process(ch[i]!);
  }
  const peaks = truePeakEnvelope([mixL, mixR]);
  const ceiling = dbToGain(CEILING_DBTP);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const silent = new Uint8Array(n);
  for (const g of score.gaps) silent.fill(1, g.start, g.end);
  silent.fill(1, score.fade.end, n);
  let gain = dbToGain(TARGET_LUFS - integratedLoudness([mixL, mixR], SR));
  let lim: Float32Array = new Float32Array(n);
  for (let iter = 0; iter < 6; iter++) {
    lim = limiterGain(peaks, gain, ceiling, 96, 120);
    for (let i = 0; i < n; i++) {
      const k = silent[i] ? 0 : gain * lim[i]!;
      outL[i] = mixL[i]! * k;
      outR[i] = mixR[i]! * k;
    }
    const l = integratedLoudness([outL, outR], SR);
    if (Math.abs(l - TARGET_LUFS) < 0.005) break;
    gain *= dbToGain(TARGET_LUFS - l);
  }
  let maxGr = 0;
  for (let i = 0; i < n; i++) if (lim[i]! < 1) maxGr = Math.max(maxGr, -20 * Math.log10(lim[i]!));
  log(`master bus ${(performance.now() - t0).toFixed(0)} ms`);

  // stems at the master's gain (before glue, saturation and limiting); a common trim only if one would clip
  let stemGain = pre * gain;
  let stemPeak = 0;
  for (const st of Object.values(stems)) for (const ch of [st.L, st.R]) for (let i = 0; i < n; i++) stemPeak = Math.max(stemPeak, Math.abs(ch[i]!) * stemGain);
  const stemTrim = stemPeak > 0.89 ? 0.89 / stemPeak : 1;
  stemGain *= stemTrim;
  for (const st of Object.values(stems)) {
    for (const ch of [st.L, st.R]) for (let i = 0; i < n; i++) ch[i] = ch[i]! * stemGain;
  }

  const report = measure([outL, outR], SR);
  const cueSheet = buildCueSheet(grid, score, {
    integratedLufs: round(report.integrated, 2),
    loudnessRangeLu: round(report.range, 2),
    truePeakDbtp: round(report.truePeakDb, 2),
    samplePeakDbfs: round(report.samplePeakDb, 2),
    shortTermMaxLufs: round(report.shortTermMax, 2),
    limiterMaxReductionDb: round(maxGr, 2),
    glueMaxReductionDb: round(glueStats.maxGrDb, 2),
    glueMeanReductionDb: round(glueStats.meanGrDb, 2),
    stemsTrimDb: round(20 * Math.log10(stemTrim), 2),
  });
  return { grid, score, master: [outL, outR], stems, cueSheet };
}

const round = (x: number, d = 3): number => Math.round(x * 10 ** d) / 10 ** d;

function buildCueSheet(grid: Grid, score: Score, loudness: Record<string, number>): CueSheet {
  const pos = (sample: number): Record<string, number> => {
    const p = grid.position(sample);
    return { sample, seconds: round(seconds(sample), 6), frame60: round(frame60(sample), 3), bar: p.bar, beat: p.beat };
  };
  return {
    title: 'Odyssey × REACH — original score',
    note: 'Positions: sample at 48 kHz, seconds, frame at 60 fps, bar (1-based) and beat (1-based). Every impact starts on its sample.',
    sampleRate: SAMPLE_RATE,
    bpm: BPM,
    beatsPerBar: BEATS_PER_BAR,
    samplesPerBeat: SAMPLES_PER_BEAT,
    samplesPerBar: SAMPLES_PER_BAR,
    framesPerBar: (SAMPLES_PER_BAR / SAMPLE_RATE) * FPS,
    totalBars: grid.totalBars,
    totalSamples: grid.totalSamples,
    durationSeconds: seconds(grid.totalSamples),
    loudness,
    stems: STEMS.map((s) => `stems/${s}.wav`),
    stemsNote: 'Stems are printed at the master gain before glue compression, saturation and limiting; they sum to the pre-bus mix.',
    sections: grid.sections.map((s) => ({
      index: s.index,
      key: s.key,
      name: s.name,
      bars: s.bars,
      startBar: s.startBar,
      endBar: s.endBar,
      start: pos(s.startSample),
      end: pos(s.endSample),
      music: s.music,
    })),
    impacts: score.impacts.map((im) => ({ ...pos(im.start), kind: im.kind, label: im.label })),
    silences: score.gaps.map((g) => ({ label: g.label, start: pos(g.start), end: pos(g.end) })),
    chords: score.chords.map((c) => ({ ...pos(c.start), symbol: c.symbol, key: c.key.name, voicing: c.voicing, sub: c.bass })),
    cues: score.cues.map((c) => ({ ...pos(c.sample), kind: c.kind, label: c.label })),
    bars: Array.from({ length: grid.totalBars }, (_, b) => ({
      bar: b + 1,
      section: grid.sectionAt(grid.at(b + 1)).key,
      sample: grid.at(b + 1),
      seconds: seconds(grid.at(b + 1)),
      frame60: frame60(grid.at(b + 1)),
      beats: Array.from({ length: BEATS_PER_BAR }, (_, k) => grid.at(b + 1, k)),
    })),
  };
}

export function writeOutputs(result: RenderResult, dir: string): { master: string; sha256: string } {
  mkdirSync(join(dir, 'stems'), { recursive: true });
  const wav = encodeWav24(result.master, SAMPLE_RATE);
  const master = join(dir, 'score.wav');
  writeFileSync(master, wav);
  for (const stem of STEMS) {
    const st = result.stems[stem];
    writeFileSync(join(dir, 'stems', `${stem}.wav`), encodeWav24([st.L, st.R], SAMPLE_RATE));
  }
  writeFileSync(join(dir, 'cues.json'), `${JSON.stringify(result.cueSheet, null, 2)}\n`);
  return { master, sha256: createHash('sha256').update(wav).digest('hex') };
}

export const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'out');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--hash')) {
    // render without writing anything and print the SHA-256 of the master WAV (used to check determinism)
    const r = renderScore();
    process.stdout.write(`${createHash('sha256').update(encodeWav24(r.master, SAMPLE_RATE)).digest('hex')}\n`);
    process.exit(0);
  }
  const t0 = performance.now();
  const result = renderScore(undefined, (m) => process.stderr.write(`${m}\n`));
  const { master, sha256 } = writeOutputs(result, OUT_DIR);
  const l = result.cueSheet['loudness'] as Record<string, number>;
  process.stdout.write(
    [
      `wrote ${master}`,
      `  ${result.grid.totalBars} bars, ${seconds(result.grid.totalSamples)} s, ${result.grid.totalSamples} samples`,
      `  integrated ${l['integratedLufs']} LUFS, LRA ${l['loudnessRangeLu']} LU, true peak ${l['truePeakDbtp']} dBTP, limiter max ${l['limiterMaxReductionDb']} dB`,
      `  sha256 ${sha256}`,
      `  ${((performance.now() - t0) / 1000).toFixed(1)} s`,
      '',
    ].join('\n'),
  );
}
