/**
 * What can be asserted about the score without ears.
 *
 *   npx tsx --test film/score/score.test.ts
 *
 * Renders the score once in this process (about 30 s) and once more in a fresh process for the determinism check.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { clicks, fft } from './analyze.ts';
import { compose, type Note } from './composition.ts';
import { SAW, SQUARE, SR, WARM_SAW, WT_SIZE, envelope, makeStereo } from './dsp.ts';
import { Grid, SAMPLES_PER_BAR, SAMPLES_PER_BEAT, SAMPLE_RATE, SECTIONS, type SectionSpec } from './grid.ts';
import * as I from './instruments.ts';
import { measure } from './loudness.ts';
import { STEMS, TARGET_LUFS, renderScore } from './render.ts';
import { encodeWav24, parseWav } from './wav.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'].find((p) => existsSync(p));

const result = renderScore();
const wav = encodeWav24(result.master, SAMPLE_RATE);
const decoded = parseWav(wav);
const [L, R] = decoded.channels as [Float32Array, Float32Array];
const total = result.grid.totalSamples;

test('the master is 48 kHz, stereo, 24-bit and exactly 54 bars = 108 s long', () => {
  assert.equal(decoded.sampleRate, 48_000);
  assert.equal(decoded.bitsPerSample, 24);
  assert.equal(decoded.channels.length, 2);
  assert.equal(result.grid.totalBars, 54);
  assert.equal(L.length, 108 * 48_000);
  assert.equal(R.length, 108 * 48_000);
  for (const stem of STEMS) assert.equal(result.stems[stem].L.length, total, stem);
});

test('rendering is deterministic: a fresh process produces the same bytes', () => {
  const hash = createHash('sha256').update(wav).digest('hex');
  const tsx = join(root, 'node_modules', '.bin', 'tsx');
  const out = execFileSync(existsSync(tsx) ? tsx : 'npx', [...(existsSync(tsx) ? [] : ['tsx']), join(here, 'render.ts'), '--hash'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 600_000,
  });
  assert.equal(out.trim(), hash);
});

test('integrated loudness is -14 LUFS and true peak is at most -1 dBTP (own BS.1770 meter)', () => {
  const m = measure([L, R], SR);
  assert.ok(Math.abs(m.integrated - TARGET_LUFS) <= 0.1, `integrated ${m.integrated}`);
  assert.ok(m.truePeakDb <= -1, `true peak ${m.truePeakDb}`);
  assert.ok(m.range >= 6, `loudness range ${m.range} LU: the film should have an arc`);
});

test('ffmpeg ebur128 agrees: -14 LUFS integrated, true peak at most -1 dBTP', { skip: FFMPEG ? false : 'ffmpeg not found' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'odyssey-score-'));
  try {
    const file = join(dir, 'score.wav');
    writeFileSync(file, wav);
    // ffmpeg prints its summary on stderr
    const r = spawnSync(FFMPEG!, ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
    const summary = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
    const integrated = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]);
    const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1]);
    assert.ok(Math.abs(integrated - TARGET_LUFS) <= 0.2, `ffmpeg integrated ${integrated}`);
    assert.ok(peak <= -1, `ffmpeg true peak ${peak}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('no NaN or infinity, no clipping, no DC offset, in the master and every stem', () => {
  const check = (name: string, chs: Float32Array[]): void => {
    for (const ch of chs) {
      let dc = 0;
      for (let i = 0; i < ch.length; i++) {
        const v = ch[i]!;
        if (!Number.isFinite(v)) assert.fail(`${name}: non-finite sample at ${i}`);
        if (Math.abs(v) >= 1) assert.fail(`${name}: clipped sample at ${i}`);
        dc += v;
      }
      assert.ok(Math.abs(dc / ch.length) < 1e-4, `${name}: DC ${dc / ch.length}`);
    }
  };
  check('master', [L, R]);
  for (const stem of STEMS) check(stem, [result.stems[stem].L, result.stems[stem].R]);
});

test('impacts sit on the storyboard bars and each starts on its exact sample', () => {
  const bars = result.score.impacts.map((im) => im.start / SAMPLES_PER_BAR + 1);
  assert.deepEqual(bars, [17, 33, 39, 44, 48, 50]);
  for (const im of result.score.impacts) {
    assert.equal(im.start % SAMPLES_PER_BAR, 0, `${im.kind} is not on a downbeat`);
    const alone = makeStereo(im.start + SAMPLES_PER_BAR);
    I.impacts(alone, [im], 'test');
    let first = -1;
    for (let i = 0; i < alone.L.length; i++) {
      if (alone.L[i] !== 0 || alone.R[i] !== 0) {
        first = i;
        break;
      }
    }
    assert.equal(first, im.start, `${im.kind} first sound`);
  }
});

test('the last half beat before the landing is digital silence and the landing sounds on its first sample', () => {
  const gap = result.score.gaps[0]!;
  assert.equal(gap.end, SAMPLES_PER_BAR * 16);
  assert.equal(gap.end - gap.start, SAMPLES_PER_BEAT / 2);
  for (let i = gap.start; i < gap.end; i++) if (L[i] !== 0 || R[i] !== 0) assert.fail(`sound at ${i} inside the silence`);
  assert.ok(L[gap.end] !== 0 || R[gap.end] !== 0, 'the landing does not sound on bar 17, sample 0');
});

test('the last chord fades to digital silence before 1:48', () => {
  for (let i = total - 2400; i < total; i++) if (L[i] !== 0 || R[i] !== 0) assert.fail(`sound at ${i} in the final 50 ms`);
  let ring = 0;
  for (let i = total - 4 * SR; i < total - 2 * SR; i++) ring = Math.max(ring, Math.abs(L[i]!));
  assert.ok(ring > 1e-3, 'the last chord should still ring two seconds before the end');
});

test('stereo folds down to mono without loss beyond 1 LU', () => {
  const M = new Float32Array(total);
  for (let i = 0; i < total; i++) M[i] = 0.5 * (L[i]! + R[i]!);
  const stereo = measure([L, R], SR).integrated;
  const mono = measure([M, M], SR).integrated;
  assert.ok(stereo - mono < 1, `mono ${mono} vs stereo ${stereo}`);
});

test('no clicks at note boundaries on the tonal stems', () => {
  for (const stem of ['atmos', 'pads', 'keys', 'arp', 'lead', 'bass'] as const) {
    const st = result.stems[stem];
    assert.deepEqual(clicks([st.L, st.R], SR), [], stem);
  }
});

test('envelopes start near zero and end exactly at zero; a choked note is silent from its choke on', () => {
  const env = envelope(96, 4800, 0.7, 2400, 24_000);
  assert.ok(env[0]! > 0 && env[0]! < 1e-3);
  assert.equal(env[env.length - 1], 0);
  let step = 0;
  for (let i = 1; i < env.length; i++) step = Math.max(step, Math.abs(env[i]! - env[i - 1]!));
  assert.ok(step < 0.02, `largest envelope step ${step}`);

  const out = makeStereo(SR);
  const note: Note = { start: 0, dur: SR, midi: 57, vel: 1, choke: SR / 2 };
  I.pad(out, [note], { table: WARM_SAW, unison: 3, detuneCents: 10, width: 0.5, attack: 0.01, decay: 1, sustain: 1, release: 0.5, driftCents: 2 }, 't');
  let peak = 0;
  for (let i = 0; i < SR / 2; i++) peak = Math.max(peak, Math.abs(out.L[i]!));
  for (let i = SR / 2; i < SR; i++) assert.equal(out.L[i], 0, `sound after the choke at ${i}`);
  assert.ok(Math.abs(out.L[SR / 2 - 1]!) < peak * 0.01, 'the choke fades to zero');
});

test('oscillators are band-limited: no partial above 18 kHz and no alias, from the bass to the top', () => {
  // coherent sampling: each fundamental sits exactly on an FFT bin, so a rectangular window has no leakage and
  // every bin off the harmonics measures interpolation error or aliasing only. The worst case is the lowest
  // wavetable level (about 200 partials), where linear interpolation leaves about -81 dB.
  const N = 1 << 15;
  for (const [name, wt] of [
    ['saw', SAW],
    ['square', SQUARE],
  ] as const) {
    for (const bin of [61, 223, 1603, 9001]) {
      const f0 = (bin * SR) / N;
      const table = wt.forFrequency(f0);
      const re = new Float64Array(N);
      const im = new Float64Array(N);
      let phase = 0;
      for (let i = 0; i < N; i++) {
        const x = phase * WT_SIZE;
        const k = x | 0;
        re[i] = table[k]! + (x - k) * (table[k + 1]! - table[k]!);
        phase += bin / N;
        if (phase >= 1) phase -= 1;
      }
      fft(re, im);
      let harmonic = 0;
      let other = 0;
      let above = 0;
      for (let k = 1; k < N / 2; k++) {
        const p = re[k]! ** 2 + im[k]! ** 2;
        if (k % bin === 0 && (k / bin) * f0 < 18_000) harmonic += p;
        else other += p;
        if ((k * SR) / N >= 18_000) above += p;
      }
      const offDb = 10 * Math.log10(other / harmonic);
      const aboveDb = 10 * Math.log10(above / harmonic + 1e-30);
      const label = `${name} at ${f0.toFixed(1)} Hz`;
      assert.ok(offDb < -75, `${label}: energy off the harmonics ${offDb.toFixed(1)} dB`);
      assert.ok(aboveDb < -80, `${label}: energy above 18 kHz ${aboveDb.toFixed(1)} dB`);
      if (f0 > 300) assert.ok(offDb < -95, `${label}: energy off the harmonics ${offDb.toFixed(1)} dB`);
    }
  }
});

test('the cue sheet carries bars, beats, sections and impacts consistent with the grid', () => {
  const c = result.cueSheet as {
    totalSamples: number;
    bars: { bar: number; sample: number; beats: number[] }[];
    sections: { startBar: number; endBar: number; start: { sample: number }; end: { sample: number } }[];
    impacts: { sample: number; bar: number; beat: number }[];
  };
  assert.equal(c.totalSamples, total);
  assert.equal(c.bars.length, 54);
  c.bars.forEach((b, i) => {
    assert.equal(b.sample, i * SAMPLES_PER_BAR);
    assert.deepEqual(b.beats, [0, 1, 2, 3].map((k) => i * SAMPLES_PER_BAR + k * SAMPLES_PER_BEAT));
  });
  let bar = 1;
  for (const s of c.sections) {
    assert.equal(s.startBar, bar);
    assert.equal(s.start.sample, (bar - 1) * SAMPLES_PER_BAR);
    bar = s.endBar + 1;
    assert.equal(s.end.sample, (bar - 1) * SAMPLES_PER_BAR);
  }
  assert.equal(bar, 55);
  for (const im of c.impacts) {
    assert.equal(im.beat, 1);
    assert.equal(im.sample, (im.bar - 1) * SAMPLES_PER_BAR);
  }
});

test('the grid can be re-cut by whole bars: the music follows the sections', () => {
  const recut: SectionSpec[] = SECTIONS.map((s) =>
    s.key === 'life' ? { ...s, bars: 10 } : s.key === 'recovery' ? { ...s, bars: 6 } : s.key === 'title' ? { ...s, bars: 5 } : s,
  );
  const g = new Grid(recut);
  const sc = compose(g);
  assert.equal(g.totalBars, 56);
  const startOf = (k: SectionSpec['key']): number => g.section(k).startSample;
  const kinds = Object.fromEntries(sc.impacts.map((im) => [im.kind, im.start]));
  assert.equal(kinds['landing'], startOf('city'));
  assert.equal(kinds['lift'], startOf('decision'));
  assert.equal(kinds['break'], startOf('recovery'));
  assert.equal(kinds['climax'], startOf('parallel'));
  assert.equal(kinds['end'], startOf('end'));
  assert.equal(sc.gaps[0]!.end, startOf('city'));
  assert.equal(sc.gaps[0]!.end - sc.gaps[0]!.start, SAMPLES_PER_BEAT / 2);
  // cadences still land on the section boundaries
  const lastChordOf = (k: SectionSpec['key']): string => sc.chords.filter((c) => c.section === k).at(-1)!.symbol;
  assert.equal(lastChordOf('title'), 'G/A');
  assert.equal(lastChordOf('descent'), 'G/A');
  assert.equal(lastChordOf('life'), 'Eadd9');
  assert.equal(lastChordOf('recovery'), 'C#');
  assert.equal(sc.chords.filter((c) => c.section === 'life').at(-1)!.start, g.at(g.section('life').endBar));
  // nothing starts inside the silence or after the end, and the risers end on their targets
  for (const list of [...Object.values(sc.notes), ...Object.values(sc.hits), sc.risers]) {
    for (const e of list) {
      assert.ok(e.start < g.totalSamples);
      assert.ok(!(e.start >= sc.gaps[0]!.start && e.start < sc.gaps[0]!.end));
    }
  }
  assert.ok(sc.risers.some((r) => r.end === startOf('parallel') && r.kind === 'noise'));
  assert.equal(sc.fade.end, g.totalSamples - 2400);
});
