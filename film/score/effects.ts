/**
 * Effects: an 8-line feedback delay network reverb with frequency-dependent decay and modulated lines, a filtered
 * ping-pong delay, a kick-keyed sidechain curve, a glue compressor, 2x oversampled saturation, and an offline
 * true-peak limiter. All are linear-time and deterministic; the time-based ones can be "killed" (state cleared) at
 * given samples so a silence in the score is a true silence.
 */
import { Biquad, SR, TAU, activeRange, fractionalKernel, makeStereo, seedOf, Rng, type Stereo } from './dsp.ts';

// ---------------------------------------------------------------- FDN reverb

export interface ReverbSpec {
  readonly name: string;
  /** Eight delay lengths in ms; mutually incommensurate. */
  readonly delaysMs: readonly number[];
  /** Decay time (-60 dB) at low and high frequencies, seconds. */
  readonly rt60Low: number;
  readonly rt60High: number;
  readonly preDelayMs: number;
  /** Band-limit of what enters and leaves the tank: keeps the low end and the top clean. */
  readonly hp: number;
  readonly lp: number;
  /** Peak excursion of the modulated lines, samples, and their rate in Hz. */
  readonly modDepth: number;
  readonly modRate: number;
  /** Gain of the input allpass diffusers. */
  readonly diffusion: number;
  readonly gain: number;
}

export const HALL: ReverbSpec = {
  name: 'hall',
  delaysMs: [47.3, 55.9, 63.7, 71.3, 79.9, 89.1, 97.7, 107.9],
  rt60Low: 3.4,
  rt60High: 1.5,
  preDelayMs: 24,
  hp: 170,
  lp: 8500,
  modDepth: 9,
  modRate: 0.37,
  diffusion: 0.66,
  gain: 0.5,
};

export const PLATE: ReverbSpec = {
  name: 'plate',
  delaysMs: [19.1, 23.3, 27.7, 31.1, 35.9, 39.7, 44.3, 49.9],
  rt60Low: 1.25,
  rt60High: 0.7,
  preDelayMs: 8,
  hp: 260,
  lp: 10500,
  modDepth: 4,
  modRate: 0.71,
  diffusion: 0.7,
  gain: 0.55,
};

class Allpass {
  private readonly buf: Float64Array;
  private w = 0;
  constructor(
    private readonly d: number,
    private readonly g: number,
  ) {
    this.buf = new Float64Array(d);
  }
  process(x: number): number {
    const z = this.buf[this.w]!;
    const v = x + this.g * z;
    this.buf[this.w] = v;
    this.w = this.w + 1 === this.d ? 0 : this.w + 1;
    return z - this.g * v;
  }
  clear(): void {
    this.buf.fill(0);
  }
}

/**
 * Wet output of the reverb for a stereo send. Processes only the active range of the send plus the tail. `kills`
 * are samples where the whole tank is cleared (the send is already silent there).
 */
export function reverb(send: Stereo, spec: ReverbSpec, kills: readonly number[]): Stereo {
  const n = send.L.length;
  const out = makeStereo(n);
  const [first, last] = activeRange(send);
  if (first < 0) return out;
  const end = Math.min(n, last + Math.ceil(spec.rt60Low * 1.4 * SR));

  const N = 8;
  const lens = spec.delaysMs.map((ms) => Math.round((ms * SR) / 1000));
  const size = 1 << Math.ceil(Math.log2(Math.max(...lens) + spec.modDepth + 8));
  const mask = size - 1;
  const lines = Array.from({ length: N }, () => new Float64Array(size));
  // one-pole absorption per line (Jot): DC gain from rt60Low, Nyquist gain from rt60High
  const b0 = new Float64Array(N);
  const a1 = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const gdc = 10 ** ((-3 * lens[k]!) / (SR * spec.rt60Low));
    const gny = 10 ** ((-3 * lens[k]!) / (SR * spec.rt60High));
    a1[k] = (gdc - gny) / (gdc + gny);
    b0[k] = gdc * (1 - a1[k]!);
  }
  const lpState = new Float64Array(N);
  const rng = new Rng(seedOf(`reverb:${spec.name}`));
  const modPhase = Array.from({ length: N }, () => rng.next() * TAU);
  const modRate = Array.from({ length: N }, (_, k) => spec.modRate * (0.7 + 0.15 * k));
  const modulated = [true, false, true, false, false, true, false, true];
  const pre = Math.round((spec.preDelayMs * SR) / 1000);
  const preL = new Float64Array(pre + 1);
  const preR = new Float64Array(pre + 1);
  let pw = 0;
  const diffL = [142, 107, 379, 277].map((d) => new Allpass(d, spec.diffusion));
  const diffR = [151, 113, 397, 263].map((d) => new Allpass(d, spec.diffusion));
  const inHpL = Biquad.highpass(spec.hp);
  const inHpR = Biquad.highpass(spec.hp);
  const inLpL = Biquad.lowpass(spec.lp);
  const inLpR = Biquad.lowpass(spec.lp);
  const outHpL = Biquad.highpass(spec.hp * 0.8);
  const outHpR = Biquad.highpass(spec.hp * 0.8);
  const outLpL = Biquad.lowpass(spec.lp);
  const outLpR = Biquad.lowpass(spec.lp);
  // orthogonal output taps decorrelate left and right without anti-phase content
  const tapL = [1, 1, 1, 1, -1, 1, -1, 1];
  const tapR = [1, -1, 1, 1, 1, -1, 1, 1];
  const norm = 1 / Math.sqrt(N);
  const f = new Float64Array(N);
  let w = 0;
  const sortedKills = [...kills].sort((x, y) => x - y);
  let nextKill = 0;
  while (nextKill < sortedKills.length && sortedKills[nextKill]! < first) nextKill++;

  for (let i = first; i < end; i++) {
    if (nextKill < sortedKills.length && i === sortedKills[nextKill]) {
      for (const l of lines) l.fill(0);
      lpState.fill(0);
      preL.fill(0);
      preR.fill(0);
      for (const d of [...diffL, ...diffR]) d.clear();
      for (const b of [inHpL, inHpR, inLpL, inLpR, outHpL, outHpR, outLpL, outLpR]) b.reset();
      nextKill++;
    }
    // input: band-limit, pre-delay, diffuse
    preL[pw] = inLpL.process(inHpL.process(send.L[i]!));
    preR[pw] = inLpR.process(inHpR.process(send.R[i]!));
    pw = pw === pre ? 0 : pw + 1;
    let xl = preL[pw]!;
    let xr = preR[pw]!;
    for (const d of diffL) xl = d.process(xl);
    for (const d of diffR) xr = d.process(xr);

    const t = (i - first) / SR;
    for (let k = 0; k < N; k++) {
      let r: number;
      if (modulated[k]) {
        const pos = lens[k]! + spec.modDepth * (1 + Math.sin(TAU * modRate[k]! * t + modPhase[k]!)) * 0.5;
        const ip = Math.floor(pos);
        const fr = pos - ip;
        const s0 = lines[k]![(w - ip) & mask]!;
        const s1 = lines[k]![(w - ip - 1) & mask]!;
        r = s0 + fr * (s1 - s0);
      } else r = lines[k]![(w - lens[k]!) & mask]!;
      const y = b0[k]! * r + a1[k]! * lpState[k]!;
      lpState[k] = y;
      f[k] = y;
    }
    // 8x8 Hadamard feedback (lossless), then inject the input
    const a0 = f[0]! + f[1]!;
    const a1_ = f[0]! - f[1]!;
    const a2 = f[2]! + f[3]!;
    const a3 = f[2]! - f[3]!;
    const a4 = f[4]! + f[5]!;
    const a5 = f[4]! - f[5]!;
    const a6 = f[6]! + f[7]!;
    const a7 = f[6]! - f[7]!;
    const c0 = a0 + a2;
    const c2 = a0 - a2;
    const c1 = a1_ + a3;
    const c3 = a1_ - a3;
    const c4 = a4 + a6;
    const c6 = a4 - a6;
    const c5 = a5 + a7;
    const c7 = a5 - a7;
    const wi = w & mask;
    lines[0]![wi] = (c0 + c4) * norm + xl;
    lines[1]![wi] = (c1 + c5) * norm - xr;
    lines[2]![wi] = (c2 + c6) * norm + xr;
    lines[3]![wi] = (c3 + c7) * norm + xl;
    lines[4]![wi] = (c0 - c4) * norm - xl;
    lines[5]![wi] = (c1 - c5) * norm + xr;
    lines[6]![wi] = (c2 - c6) * norm + xl;
    lines[7]![wi] = (c3 - c7) * norm - xr;
    w = (w + 1) & mask;

    let ol = 0;
    let or = 0;
    for (let k = 0; k < N; k++) {
      ol += tapL[k]! * f[k]!;
      or += tapR[k]! * f[k]!;
    }
    out.L[i] = outLpL.process(outHpL.process(ol * norm * spec.gain));
    out.R[i] = outLpR.process(outHpR.process(or * norm * spec.gain));
  }
  return out;
}

// ---------------------------------------------------------------- ping-pong delay

export interface DelaySpec {
  readonly samples: number;
  readonly feedback: number;
  readonly hp: number;
  readonly lp: number;
}

/** Mono-summed input bounces left, right, left...; the loop is band-limited so repeats darken and thin out. */
export function pingPong(send: Stereo, spec: DelaySpec, kills: readonly number[]): Stereo {
  const n = send.L.length;
  const out = makeStereo(n);
  const [first, last] = activeRange(send);
  if (first < 0) return out;
  const repeats = Math.ceil(Math.log(1e-4) / Math.log(spec.feedback));
  const end = Math.min(n, last + spec.samples * (repeats + 1));
  const d = spec.samples;
  const bl = new Float64Array(d);
  const br = new Float64Array(d);
  let w = 0;
  const hpL = Biquad.highpass(spec.hp);
  const lpL = Biquad.lowpass(spec.lp);
  const hpR = Biquad.highpass(spec.hp);
  const lpR = Biquad.lowpass(spec.lp);
  const killSet = new Set(kills);
  for (let i = first; i < end; i++) {
    if (killSet.has(i)) {
      bl.fill(0);
      br.fill(0);
      for (const b of [hpL, lpL, hpR, lpR]) b.reset();
    }
    const yl = bl[w]!;
    const yr = br[w]!;
    const x = 0.5 * (send.L[i]! + send.R[i]!);
    bl[w] = lpL.process(hpL.process(x + yr * spec.feedback));
    br[w] = lpR.process(hpR.process(yl * spec.feedback));
    w = w + 1 === d ? 0 : w + 1;
    out.L[i] = yl;
    out.R[i] = yr;
  }
  return out;
}

// ---------------------------------------------------------------- sidechain

/**
 * The ducking shape keyed by the kick: 0 = no duck, 1 = full duck. An 8 ms raised-cosine dip starting on the kick,
 * a short hold, then a cosine recovery. Overlapping kicks take the maximum.
 */
export function sidechainCurve(total: number, kicks: readonly { start: number; vel: number }[]): Float32Array {
  const c = new Float32Array(total);
  const attack = Math.round(0.008 * SR);
  const hold = Math.round(0.02 * SR);
  const release = Math.round(0.2 * SR);
  for (const k of kicks) {
    const depth = Math.min(1, Math.max(0, k.vel)) ** 1.3;
    for (let j = 0; j < attack + hold + release && k.start + j < total; j++) {
      let v: number;
      if (j < attack) v = 0.5 - 0.5 * Math.cos((Math.PI * (j + 1)) / attack);
      else if (j < attack + hold) v = 1;
      else v = 0.5 + 0.5 * Math.cos((Math.PI * (j - attack - hold)) / release);
      v *= depth;
      if (v > c[k.start + j]!) c[k.start + j] = v;
    }
  }
  return c;
}

// ---------------------------------------------------------------- glue compressor

export interface GlueSpec {
  readonly thresholdDb: number;
  readonly ratio: number;
  readonly kneeDb: number;
  readonly attackMs: number;
  readonly releaseMs: number;
}

/** Stereo-linked feed-forward RMS compressor with a soft knee. Returns the gain reduction statistics. */
export function glue(L: Float64Array, R: Float64Array, s: GlueSpec): { maxGrDb: number; meanGrDb: number } {
  const n = L.length;
  const rmsCoef = Math.exp(-1 / (0.01 * SR));
  const att = Math.exp(-1 / ((s.attackMs / 1000) * SR));
  const rel = Math.exp(-1 / ((s.releaseMs / 1000) * SR));
  const scHp = Biquad.highpass(90);
  let ms = 0;
  let gr = 0;
  let maxGr = 0;
  let sumGr = 0;
  let active = 0;
  for (let i = 0; i < n; i++) {
    const x = scHp.process(0.5 * (L[i]! + R[i]!));
    const side = 0.5 * (L[i]! - R[i]!);
    ms = rmsCoef * ms + (1 - rmsCoef) * (x * x + side * side);
    const lvl = 10 * Math.log10(ms + 1e-20) + 3.01;
    const over = lvl - s.thresholdDb;
    let target: number;
    if (over <= -s.kneeDb / 2) target = 0;
    else if (over >= s.kneeDb / 2) target = over * (1 - 1 / s.ratio);
    else target = ((1 - 1 / s.ratio) * (over + s.kneeDb / 2) ** 2) / (2 * s.kneeDb);
    gr = target > gr ? att * gr + (1 - att) * target : rel * gr + (1 - rel) * target;
    const g = 10 ** (-gr / 20);
    L[i] = L[i]! * g;
    R[i] = R[i]! * g;
    if (gr > maxGr) maxGr = gr;
    if (ms > 1e-8) {
      sumGr += gr;
      active++;
    }
  }
  return { maxGrDb: maxGr, meanGrDb: active ? sumGr / active : 0 };
}

// ---------------------------------------------------------------- saturation

const OS_HALF = 16;
const HALF_SAMPLE = fractionalKernel(0.5, OS_HALF, 0.46, 8.5);
const DECIM_EVEN = (() => {
  // decimation low-pass at the 2x rate, split in its even (on-sample) and odd (half-sample) taps
  const even = new Float64Array(2 * OS_HALF + 1);
  const odd = new Float64Array(2 * OS_HALF);
  const fc = 0.46;
  const beta = 8.5;
  const i0 = (x: number): number => {
    let s = 1;
    let t = 1;
    for (let k = 1; k < 40; k++) {
      t *= (x / (2 * k)) ** 2;
      s += t;
    }
    return s;
  };
  const g = (tau: number): number => {
    const x = 2 * fc * tau;
    const sinc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const r = tau / (OS_HALF + 0.5);
    return Math.abs(r) >= 1 ? 0 : 2 * fc * sinc * (i0(beta * Math.sqrt(1 - r * r)) / i0(beta));
  };
  let sum = 0;
  for (let u = -OS_HALF; u <= OS_HALF; u++) sum += (even[u + OS_HALF] = g(u));
  for (let u = -OS_HALF; u < OS_HALF; u++) sum += (odd[u + OS_HALF] = g(u + 0.5));
  for (let j = 0; j < even.length; j++) even[j] /= sum;
  for (let j = 0; j < odd.length; j++) odd[j] /= sum;
  return { even, odd };
})();

/**
 * Gentle cubic saturation y = x - c x^3 at twice the sample rate. A cubic only creates the third harmonic, so at
 * 96 kHz nothing folds back into the audible band; the result is low-passed and decimated with zero latency.
 */
export function saturate(x: Float64Array, c: number): void {
  const n = x.length;
  const lim = 1 / Math.sqrt(3 * c);
  const sat = (v: number): number => {
    const u = v > lim ? lim : v < -lim ? -lim : v;
    return u - c * u * u * u;
  };
  const se = new Float64Array(n);
  const so = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    se[i] = sat(x[i]!);
    let s = 0;
    for (let j = 0; j < HALF_SAMPLE.length; j++) {
      const k = i - OS_HALF + 1 + j;
      if (k >= 0 && k < n) s += HALF_SAMPLE[j]! * x[k]!;
    }
    so[i] = sat(s); // value at i + 1/2
  }
  const { even, odd } = DECIM_EVEN;
  for (let i = 0; i < n; i++) {
    let y = 0;
    for (let u = -OS_HALF; u <= OS_HALF; u++) {
      const k = i - u;
      if (k >= 0 && k < n) y += even[u + OS_HALF]! * se[k]!;
    }
    // odd taps sit at i - u - 1/2, which is the half-sample value stored at index i - u - 1
    for (let u = -OS_HALF; u < OS_HALF; u++) {
      const k = i - u - 1;
      if (k >= 0 && k < n) y += odd[u + OS_HALF]! * so[k]!;
    }
    x[i] = y;
  }
}

// ---------------------------------------------------------------- limiter

/**
 * Offline look-ahead limiter on a precomputed true-peak envelope. The gain never exceeds what the ceiling requires
 * at any sample, falls linearly over `attack` samples before a peak (no latency: the curve is computed ahead of the
 * audio), and recovers exponentially. Returns the gain curve for an input pre-scaled by `inputGain`.
 */
export function limiterGain(peaks: Float32Array, inputGain: number, ceiling: number, attack: number, releaseMs: number): Float32Array {
  const n = peaks.length;
  const req = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = peaks[i]! * inputGain;
    req[i] = p > ceiling ? ceiling / p : 1;
  }
  // forward-looking minimum over [i, i + attack] (monotonic deque)
  const ahead = new Float64Array(n);
  const dq = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (tail > head && req[dq[tail - 1]!]! >= req[i]!) tail--;
    dq[tail++] = i;
    while (dq[head]! > i + attack) head++;
    ahead[i] = req[dq[head]!]!;
  }
  // release towards unity, never above the look-ahead minimum
  const rel = Math.exp(-1 / ((releaseMs / 1000) * SR));
  let e = 1;
  for (let i = 0; i < n; i++) {
    e = 1 - (1 - e) * rel;
    if (ahead[i]! < e) e = ahead[i]!;
    ahead[i] = e;
  }
  // box-smooth over the attack window: a linear ramp that reaches the requirement exactly at the peak
  const g = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += ahead[i]!;
    if (i >= attack) sum -= ahead[i - attack]!;
    g[i] = sum / Math.min(i + 1, attack);
  }
  // the smoothed curve is an average of values that are each <= req at the peak; a float rounding guard:
  for (let i = 0; i < n; i++) if (g[i]! > req[i]!) g[i] = req[i]!;
  return g;
}
