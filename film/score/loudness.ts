/**
 * ITU-R BS.1770-4 loudness (K-weighting, 400 ms blocks with 75 % overlap, absolute and relative gates), EBU Tech
 * 3342 loudness range, and true peak by 4x windowed-sinc oversampling. Used to normalise the master and in tests;
 * ffmpeg's ebur128 filter is the independent referee.
 */
import { fractionalKernel } from './dsp.ts';

type Channel = ArrayLike<number>;

// K-weighting at 48 kHz (BS.1770-4, table 1 and 2).
const PRE = { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 };
const RLB = { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 };

function biquad(x: Channel, c: typeof PRE, out: Float64Array): void {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]!;
    const y = c.b0 * xi + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
}

/** Prefix sums of the K-weighted power summed over channels. prefix[i] = Σ_{j<i} z[j]. */
function weightedPowerPrefix(channels: readonly Channel[]): Float64Array {
  const n = channels[0]!.length;
  const prefix = new Float64Array(n + 1);
  const a = new Float64Array(n);
  const b = new Float64Array(n);
  const z = new Float64Array(n);
  for (const ch of channels) {
    biquad(ch, PRE, a);
    biquad(a, RLB, b);
    for (let i = 0; i < n; i++) z[i] += b[i]! * b[i]!;
  }
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + z[i]!;
  return prefix;
}

const lufs = (power: number): number => -0.691 + 10 * Math.log10(Math.max(power, 1e-30));

function blocks(prefix: Float64Array, sampleRate: number, windowS: number, hopS: number): Float64Array {
  const n = prefix.length - 1;
  const w = Math.round(windowS * sampleRate);
  const h = Math.round(hopS * sampleRate);
  const count = n >= w ? Math.floor((n - w) / h) + 1 : 0;
  const out = new Float64Array(count);
  for (let j = 0; j < count; j++) out[j] = (prefix[j * h + w]! - prefix[j * h]!) / w;
  return out;
}

export function integratedFromPrefix(prefix: Float64Array, sampleRate: number): number {
  const p = blocks(prefix, sampleRate, 0.4, 0.1);
  const abs = Array.from(p).filter((e) => lufs(e) > -70);
  if (abs.length === 0) return -Infinity;
  const rel = lufs(abs.reduce((s, e) => s + e, 0) / abs.length) - 10;
  const gated = abs.filter((e) => lufs(e) > rel);
  return lufs(gated.reduce((s, e) => s + e, 0) / gated.length);
}

export function integratedLoudness(channels: readonly Channel[], sampleRate: number): number {
  return integratedFromPrefix(weightedPowerPrefix(channels), sampleRate);
}

export interface LoudnessReport {
  integrated: number;
  range: number;
  shortTermMax: number;
  momentaryMax: number;
  truePeakDb: number;
  samplePeakDb: number;
  /** Short-term loudness (3 s) every 100 ms, for plots and per-section checks. */
  shortTerm: Float64Array;
}

export function measure(channels: readonly Channel[], sampleRate: number): LoudnessReport {
  const prefix = weightedPowerPrefix(channels);
  const integrated = integratedFromPrefix(prefix, sampleRate);
  const st = blocks(prefix, sampleRate, 3, 0.1);
  const stL = Float64Array.from(st, lufs);
  const mom = blocks(prefix, sampleRate, 0.4, 0.1);
  // EBU Tech 3342: short-term values above -70 LUFS and above (power mean - 20 LU); LRA = P95 - P10.
  const abs = Array.from(st).filter((e) => lufs(e) > -70);
  let range = 0;
  if (abs.length > 0) {
    const rel = lufs(abs.reduce((s, e) => s + e, 0) / abs.length) - 20;
    const kept = abs
      .map(lufs)
      .filter((l) => l > rel)
      .sort((a, b) => a - b);
    const pct = (q: number): number => kept[Math.min(kept.length - 1, Math.max(0, Math.round(q * (kept.length - 1))))]!;
    range = pct(0.95) - pct(0.1);
  }
  let samplePeak = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) samplePeak = Math.max(samplePeak, Math.abs(ch[i]!));
  const tp = truePeak(channels);
  return {
    integrated,
    range,
    shortTermMax: Math.max(...stL),
    momentaryMax: Math.max(...Array.from(mom, lufs)),
    truePeakDb: 20 * Math.log10(Math.max(tp, 1e-30)),
    samplePeakDb: 20 * Math.log10(Math.max(samplePeak, 1e-30)),
    shortTerm: stL,
  };
}

// ---------------------------------------------------------------- true peak

const TP_HALF = 16;
const TP_KERNELS = [0.25, 0.5, 0.75].map((f) => fractionalKernel(f, TP_HALF, 0.48, 9));

/**
 * Per-sample true-peak envelope: for each sample n, the largest magnitude of the 4x oversampled signal over
 * [n - 3/4, n + 3/4] across all channels. A gain applied at n that keeps peak[n] under a ceiling keeps the
 * reconstructed waveform under it too.
 */
export function truePeakEnvelope(channels: readonly Channel[]): Float32Array {
  const n = channels[0]!.length;
  const env = new Float32Array(n);
  for (const x of channels) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(x[i]!);
      if (m > env[i]!) env[i] = m;
      if (i + TP_HALF >= n || i - TP_HALF + 1 < 0) continue;
      for (const k of TP_KERNELS) {
        let s = 0;
        for (let j = 0; j < k.length; j++) s += k[j]! * x[i - TP_HALF + 1 + j]!;
        m = Math.abs(s);
        // the interpolated point lies between i and i+1: it constrains both neighbours
        if (m > env[i]!) env[i] = m;
        if (m > env[i + 1]!) env[i + 1] = m;
      }
    }
  }
  return env;
}

export function truePeak(channels: readonly Channel[]): number {
  const env = truePeakEnvelope(channels);
  let m = 0;
  for (let i = 0; i < env.length; i++) if (env[i]! > m) m = env[i]!;
  return m;
}
