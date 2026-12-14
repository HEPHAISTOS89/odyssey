/**
 * DSP primitives for the score. Everything is deterministic (seeded PRNG, fixed evaluation order) and every
 * oscillator is band-limited: wavetables are built per half-octave with only the partials that stay below
 * BAND_LIMIT for the highest fundamental the table serves, so nothing aliases.
 */
import { SAMPLE_RATE } from './grid.ts';

export const SR = SAMPLE_RATE;
export const TAU = 2 * Math.PI;
/** Highest partial any oscillator may produce. */
export const BAND_LIMIT = 18_000;
/** 4 ms: the shortest fade used wherever a sound has to stop early (a choke). */
export const FADE = 192;

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const dbToGain = (db: number): number => 10 ** (db / 20);
export const gainToDb = (g: number): number => 20 * Math.log10(Math.max(g, 1e-30));
export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

/** mulberry32: small, fast, reproducible. */
export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
  bipolar(): number {
    return this.next() * 2 - 1;
  }
}

/** FNV-1a: every voice gets its own reproducible random stream from a label. */
export function seedOf(label: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface Stereo {
  readonly L: Float32Array;
  readonly R: Float32Array;
}
export const makeStereo = (n: number): Stereo => ({ L: new Float32Array(n), R: new Float32Array(n) });

/** Equal-power pan, unity at the centre (so a centred source is identical in both channels: mono-safe). */
export function panGain(pan: number): [number, number] {
  const a = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2];
}

/** First and last non-zero sample of a stereo buffer, or [-1, -1]. */
export function activeRange(b: Stereo): [number, number] {
  const n = b.L.length;
  let first = -1;
  for (let i = 0; i < n; i++) {
    if (b.L[i] !== 0 || b.R[i] !== 0) {
      first = i;
      break;
    }
  }
  if (first < 0) return [-1, -1];
  let last = first;
  for (let i = n - 1; i >= first; i--) {
    if (b.L[i] !== 0 || b.R[i] !== 0) {
      last = i;
      break;
    }
  }
  return [first, last];
}

// ---------------------------------------------------------------- wavetables

export const WT_SIZE = 4096;
const SINE = (() => {
  const t = new Float64Array(WT_SIZE);
  for (let i = 0; i < WT_SIZE; i++) t[i] = Math.sin((TAU * i) / WT_SIZE);
  return t;
})();

/**
 * A mip-mapped single-cycle wavetable. Level i serves fundamentals up to 20 Hz * 2^((i+1)/2) and holds only the
 * harmonics that stay under the band limit there. All levels share one normalisation so the timbre is continuous.
 * Each table has WT_SIZE + 1 points (the last repeats the first) for branch-free linear interpolation.
 */
export class Wavetable {
  private readonly levels: Float64Array[] = [];
  private readonly tops: number[] = [];

  constructor(amplitude: (harmonic: number) => number, bandLimit = BAND_LIMIT) {
    for (let i = 0; ; i++) {
      const top = 20 * 2 ** ((i + 1) / 2);
      const harmonics = Math.max(1, Math.floor(bandLimit / top));
      const t = new Float64Array(WT_SIZE + 1);
      for (let h = 1; h <= harmonics; h++) {
        const a = amplitude(h);
        if (a === 0) continue;
        for (let k = 0; k < WT_SIZE; k++) t[k] += a * SINE[(h * k) & (WT_SIZE - 1)]!;
      }
      this.levels.push(t);
      this.tops.push(top);
      if (harmonics === 1) break;
    }
    let peak = 0;
    for (const v of this.levels[0]!) peak = Math.max(peak, Math.abs(v));
    for (const t of this.levels) {
      for (let k = 0; k < WT_SIZE; k++) t[k] /= peak;
      t[WT_SIZE] = t[0]!;
    }
  }

  /** The table whose partials all stay below the band limit for fundamentals up to `maxHz`. */
  forFrequency(maxHz: number): Float64Array {
    for (let i = 0; i < this.tops.length; i++) if (maxHz <= this.tops[i]!) return this.levels[i]!;
    return this.levels[this.levels.length - 1]!;
  }
}

export const SAW = new Wavetable((h) => 1 / h);
/** A saw with a gentle top-end roll-off: the warm body of the pads. */
export const WARM_SAW = new Wavetable((h) => (1 / h) * Math.exp(-h / 36));
export const SQUARE = new Wavetable((h) => (h % 2 === 1 ? 1 / h : 0));
export const TRIANGLE = new Wavetable((h) => (h % 2 === 1 ? (((h - 1) / 2) % 2 === 0 ? 1 : -1) / (h * h) : 0));

// ---------------------------------------------------------------- filters

/** Topology-preserving state-variable filter (Zavalishin / Simper): stable under fast modulation. */
export class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = Math.SQRT2;
  constructor(fc = 1000, q = Math.SQRT1_2) {
    this.set(fc, q);
  }
  set(fc: number, q: number): void {
    const g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.47)) / SR);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  private v1 = 0;
  private v2 = 0;
  private tick(v0: number): void {
    const v3 = v0 - this.ic2;
    this.v1 = this.a1 * this.ic1 + this.a2 * v3;
    this.v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * this.v1 - this.ic1;
    this.ic2 = 2 * this.v2 - this.ic2;
  }
  lp(x: number): number {
    this.tick(x);
    return this.v2;
  }
  bp(x: number): number {
    this.tick(x);
    return this.v1;
  }
  hp(x: number): number {
    this.tick(x);
    return x - this.k * this.v1 - this.v2;
  }
  reset(): void {
    this.ic1 = this.ic2 = 0;
  }
}

/** RBJ biquad, transposed direct form II. */
export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  private static coeffs(fc: number, q: number): { c: number; al: number; s: number } {
    const w = (TAU * clamp(fc, 5, SR * 0.49)) / SR;
    const s = Math.sin(w);
    return { c: Math.cos(w), s, al: s / (2 * q) };
  }
  private norm(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): this {
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }
  static lowpass(fc: number, q = Math.SQRT1_2): Biquad {
    const { c, al } = Biquad.coeffs(fc, q);
    return new Biquad().norm((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  }
  static highpass(fc: number, q = Math.SQRT1_2): Biquad {
    const { c, al } = Biquad.coeffs(fc, q);
    return new Biquad().norm((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  }
  /** Constant 0 dB peak gain. */
  static bandpass(fc: number, q: number): Biquad {
    const { c, al } = Biquad.coeffs(fc, q);
    return new Biquad().norm(al, 0, -al, 1 + al, -2 * c, 1 - al);
  }
  static peak(fc: number, q: number, db: number): Biquad {
    const { c, al } = Biquad.coeffs(fc, q);
    const A = 10 ** (db / 40);
    return new Biquad().norm(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
  }
  static highShelf(fc: number, db: number): Biquad {
    const A = 10 ** (db / 40);
    const { c, s } = Biquad.coeffs(fc, Math.SQRT1_2);
    const al = (s / 2) * Math.SQRT2;
    const r = 2 * Math.sqrt(A) * al;
    return new Biquad().norm(
      A * (A + 1 + (A - 1) * c + r),
      -2 * A * (A - 1 + (A + 1) * c),
      A * (A + 1 + (A - 1) * c - r),
      A + 1 - (A - 1) * c + r,
      2 * (A - 1 - (A + 1) * c),
      A + 1 - (A - 1) * c - r,
    );
  }
  static lowShelf(fc: number, db: number): Biquad {
    const A = 10 ** (db / 40);
    const { c, s } = Biquad.coeffs(fc, Math.SQRT1_2);
    const al = (s / 2) * Math.SQRT2;
    const r = 2 * Math.sqrt(A) * al;
    return new Biquad().norm(
      A * (A + 1 - (A - 1) * c + r),
      2 * A * (A - 1 - (A + 1) * c),
      A * (A + 1 - (A - 1) * c - r),
      A + 1 + (A - 1) * c + r,
      -2 * (A - 1 + (A + 1) * c),
      A + 1 + (A - 1) * c - r,
    );
  }
  process(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
  run(buf: Float32Array, from = 0, to = buf.length): void {
    for (let i = from; i < to; i++) buf[i] = this.process(buf[i]!);
  }
  reset(): void {
    this.z1 = this.z2 = 0;
  }
}

/**
 * White noise band-limited at 15 kHz (4th-order Butterworth), so noise sources respect the same ceiling as the
 * oscillators. Deterministic from its seed.
 */
export class Noise {
  private readonly rng: Rng;
  private readonly a = Biquad.lowpass(15_000, 0.5412);
  private readonly b = Biquad.lowpass(15_000, 1.3066);
  constructor(seed: number) {
    this.rng = new Rng(seed);
  }
  next(): number {
    return this.b.process(this.a.process(this.rng.bipolar()));
  }
}

/** 8th-order Butterworth low-pass as four biquads: the ceiling every stem goes through. */
export function brickwall(fc: number): Biquad[] {
  return [0.5098, 0.6013, 0.9, 2.5629].map((q) => Biquad.lowpass(fc, q));
}

// ---------------------------------------------------------------- envelopes

/**
 * A click-free envelope, all times in samples. Raised-cosine attack (its first sample is already non-zero, so an
 * onset lands on its own sample), exponential decay towards the sustain level, and a release that lands exactly on
 * zero. Length = gate + release.
 */
export function envelope(attack: number, decay: number, sustain: number, release: number, gate: number): Float64Array {
  const a = Math.max(1, Math.round(attack));
  const r = Math.max(1, Math.round(release));
  const g = Math.max(1, Math.round(gate));
  const out = new Float64Array(g + r);
  const dk = decay > 0 ? Math.exp(-1 / decay) : 0;
  let d = 1;
  for (let i = 0; i < g; i++) {
    if (i < a) out[i] = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / a);
    else {
      d *= dk;
      out[i] = sustain + (1 - sustain) * d;
    }
  }
  const l0 = out[g - 1]!;
  for (let j = 0; j < r; j++) {
    const u = (j + 1) / r;
    out[g + j] = l0 * (1 - u) * Math.exp(-4 * u);
  }
  return out;
}

// ---------------------------------------------------------------- automation

/** A piecewise curve over samples. Two points at the same time make a jump. Exponential curves interpolate in log. */
export class Curve {
  private readonly at: number[];
  private readonly v: number[];
  private cursor = 0;
  constructor(
    points: readonly (readonly [number, number])[],
    private readonly exponential = false,
  ) {
    const sorted = points.map((p, i) => [p[0], p[1], i] as const).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
    this.at = sorted.map((p) => p[0]);
    this.v = sorted.map((p) => p[1]);
    if (this.at.length === 0) {
      this.at.push(0);
      this.v.push(0);
    }
  }
  value(i: number): number {
    const at = this.at;
    if (i < at[this.cursor]!) this.cursor = 0;
    while (this.cursor + 1 < at.length && at[this.cursor + 1]! <= i) this.cursor++;
    const k = this.cursor;
    if (i < at[0]!) return this.v[0]!;
    if (k + 1 >= at.length) return this.v[k]!;
    const u = (i - at[k]!) / (at[k + 1]! - at[k]!);
    const a = this.v[k]!;
    const b = this.v[k + 1]!;
    return this.exponential && a > 0 && b > 0 ? a * (b / a) ** u : a + (b - a) * u;
  }
}

// ---------------------------------------------------------------- interpolation (true peak, oversampling)

function besselI0(x: number): number {
  let sum = 1;
  let term = 1;
  for (let k = 1; k < 40; k++) {
    term *= (x / (2 * k)) ** 2;
    sum += term;
    if (term < 1e-14 * sum) break;
  }
  return sum;
}

/**
 * Windowed-sinc coefficients to evaluate a band-limited signal between samples: x(n + frac) ≈ Σ c[t] x[n + t]
 * for t = -half+1 .. half. `fc` is the cut-off in cycles per sample (0.5 = Nyquist). Normalised to unity DC gain.
 */
export function fractionalKernel(frac: number, half: number, fc: number, beta: number): Float64Array {
  const c = new Float64Array(2 * half);
  const norm = besselI0(beta);
  let sum = 0;
  for (let j = 0; j < 2 * half; j++) {
    const t = j - half + 1;
    const tau = t - frac;
    const x = 2 * fc * tau;
    const sinc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const r = tau / half;
    const w = Math.abs(r) >= 1 ? 0 : besselI0(beta * Math.sqrt(1 - r * r)) / norm;
    c[j] = 2 * fc * sinc * w;
    sum += c[j]!;
  }
  for (let j = 0; j < c.length; j++) c[j] /= sum;
  return c;
}
