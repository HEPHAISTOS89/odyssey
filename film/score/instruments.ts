/**
 * The instruments. Each renders a list of events into a stereo buffer. Oscillators are band-limited wavetables or
 * additive sines whose partials stop below BAND_LIMIT; every envelope starts and ends at zero; every event that the
 * score chokes (the silence before the landing) fades to exactly zero by its choke sample.
 */
import {
  BAND_LIMIT,
  Biquad,
  Curve,
  FADE,
  Noise,
  Rng,
  SAW,
  SQUARE,
  SR,
  Svf,
  TAU,
  TRIANGLE,
  WARM_SAW,
  WT_SIZE,
  clamp,
  envelope,
  midiToHz,
  panGain,
  seedOf,
  type Stereo,
  type Wavetable,
} from './dsp.ts';
import type { Hit, Impact, Note, Riser } from './composition.ts';

const BLOCK = 32;

function stopOf(natural: number, total: number, choke?: number): number {
  return Math.min(natural, total, choke ?? Number.POSITIVE_INFINITY);
}

/** Linear fade to zero over the last FADE samples before `stop` when the sound is cut short. */
function chokeGain(i: number, stop: number, cut: boolean): number {
  return cut && stop - i < FADE ? (stop - i) / FADE : 1;
}

/** Adds a mono note buffer into the output with a pan. */
function addMono(out: Stereo, buf: Float64Array, start: number, len: number, pan: number, gain: number): void {
  const [gl, gr] = panGain(pan);
  const end = Math.min(out.L.length, start + len);
  for (let i = start; i < end; i++) {
    const v = buf[i - start]! * gain;
    out.L[i] += v * gl;
    out.R[i] += v * gr;
  }
}

/** One band-limited wavetable voice into a mono buffer, with a pitch curve evaluated per block. */
function wavetableVoice(
  buf: Float64Array,
  len: number,
  table: Wavetable,
  hz: (t: number) => number,
  maxHz: number,
  phase0: number,
  gain: number,
): void {
  const t0 = table.forFrequency(maxHz);
  let phase = phase0;
  for (let b = 0; b < len; b += BLOCK) {
    const inc = hz(b / SR) / SR;
    const e = Math.min(len, b + BLOCK);
    for (let i = b; i < e; i++) {
      const x = phase * WT_SIZE;
      const k = x | 0;
      buf[i] += gain * (t0[k]! + (x - k) * (t0[k + 1]! - t0[k]!));
      phase += inc;
      if (phase >= 1) phase -= 1;
    }
  }
}

// ---------------------------------------------------------------- pads

export interface PadPatch {
  readonly table: Wavetable;
  readonly unison: number;
  readonly detuneCents: number;
  readonly width: number;
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
  readonly driftCents: number;
}

/** Detuned unison voices spread across the stereo field, each drifting slowly: the warm moving pad. */
export function pad(out: Stereo, notes: readonly Note[], p: PadPatch, seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  const voiceGain = 1 / Math.sqrt(p.unison);
  for (const n of notes) {
    const env = envelope((n.attack ?? p.attack) * SR, p.decay * SR, p.sustain, (n.release ?? p.release) * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    if (stop <= n.start) continue;
    const cut = stop < natural;
    const f0 = midiToHz(n.midi);
    for (let u = 0; u < p.unison; u++) {
      const pos = p.unison === 1 ? 0 : (2 * u) / (p.unison - 1) - 1;
      const cents = pos * p.detuneCents * (0.8 + 0.4 * rng.next());
      const [gl, gr] = panGain(clamp(pos * p.width + (n.pan ?? 0), -1, 1));
      const rate = 0.05 + 0.2 * rng.next();
      const ph0 = rng.next() * TAU;
      let phase = rng.next();
      const table = p.table.forFrequency(f0 * 2 ** ((Math.abs(cents) + p.driftCents + 3) / 1200));
      for (let b = n.start; b < stop; b += BLOCK) {
        const t = (b - n.start) / SR;
        const inc = (f0 * 2 ** ((cents + p.driftCents * Math.sin(TAU * rate * t + ph0)) / 1200)) / SR;
        const e = Math.min(stop, b + BLOCK);
        for (let i = b; i < e; i++) {
          const x = phase * WT_SIZE;
          const k = x | 0;
          const s = table[k]! + (x - k) * (table[k + 1]! - table[k]!);
          phase += inc;
          if (phase >= 1) phase -= 1;
          const g = env[i - n.start]! * n.vel * voiceGain * chokeGain(i, stop, cut);
          out.L[i] += s * g * gl;
          out.R[i] += s * g * gr;
        }
      }
    }
  }
}

// ---------------------------------------------------------------- felt piano

export interface PianoPatch {
  /** Scales the felt's spectral roll-off: 1 = a soft upright with felt. */
  readonly brightness: number;
  /** Damper decay after key-up, seconds. */
  readonly damper: number;
}

/**
 * Additive felt piano: inharmonic partials (stiff string), a hammer-position comb, a felt low-pass that opens with
 * velocity, two-stage decay that is faster for high partials, two detuned strings on the low partials (beating),
 * and a soft hammer thump. Recursive sine oscillators keep it fast and exact.
 */
export function piano(out: Stereo, notes: readonly Note[], p: PianoPatch, seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const v = clamp(n.vel, 0.05, 1);
    const B = 0.00018 * 2 ** ((n.midi - 48) / 20);
    const tau1 = clamp(3.4 * (261.6 / f0) ** 0.6, 0.9, 11);
    const felt = (420 + 1500 * v ** 1.5) * p.brightness;
    const damperLen = Math.round(p.damper * 4 * SR);
    const ringLen = Math.round(tau1 * 8 * SR);
    const len0 = Math.min(n.dur + damperLen, ringLen);
    const natural = n.start + len0;
    const stop = stopOf(natural, total, n.choke);
    const len = stop - n.start;
    if (len <= 0) continue;
    const buf = new Float64Array(len);
    for (let h = 1; h <= 32; h++) {
      const fh = h * f0 * Math.sqrt(1 + B * h * h);
      if (fh > Math.min(BAND_LIMIT, 12_000)) break;
      const strike = Math.abs(Math.sin(Math.PI * h * 0.118));
      // felt: a soft third-order roll-off above the felt frequency
      const a = (0.06 + strike) / h ** 0.95 / Math.sqrt(1 + (fh / felt) ** 6);
      if (a < 2e-4) continue;
      const tau = tau1 / (1 + 0.16 * (h - 1) + 0.01 * (h - 1) ** 2);
      const strings = h <= 8 ? [-1, 1] : [0];
      for (const s of strings) {
        const cents = s * (0.25 + 0.06 * h) * (0.7 + 0.6 * rng.next());
        const w = (TAU * fh * 2 ** (cents / 1200)) / SR;
        const cw = Math.cos(w);
        const sw = Math.sin(w);
        let c = 1;
        let sn = 0;
        const amp = a * (s === 0 ? 1 : 0.5);
        let ef = amp * 0.55;
        let es = amp * 0.45;
        const rf = Math.exp(-1 / (tau * 0.2 * SR));
        const rs = Math.exp(-1 / (tau * SR));
        for (let i = 0; i < len; i++) {
          buf[i] += sn * (ef + es);
          const c2 = c * cw - sn * sw;
          sn = c * sw + sn * cw;
          c = c2;
          ef *= rf;
          es *= rs;
          if ((i & 2047) === 2047) {
            const m = 1 / Math.sqrt(c * c + sn * sn);
            c *= m;
            sn *= m;
            if (ef + es < 1e-6 * amp) break;
          }
        }
      }
    }
    // hammer thump: a short low-passed noise burst
    const thump = Biquad.lowpass(500 + 1400 * v, 0.7);
    const tl = Math.min(len, Math.round(0.03 * SR));
    const tn = new Noise(seedOf(`${seed}:thump:${n.start}:${n.midi}`));
    for (let i = 0; i < tl; i++) buf[i] += thump.process(tn.next()) * 0.05 * v * Math.exp(-i / (0.006 * SR));
    // felt attack, damper release, choke
    const attack = Math.round((0.0025 + 0.004 * (1 - v)) * SR);
    for (let i = 0; i < len; i++) {
      let g = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / attack) : 1;
      if (i >= n.dur) {
        const u = (i - n.dur) / damperLen;
        g *= u >= 1 ? 0 : (1 - u) * Math.exp(-4 * u);
      }
      if (len0 === ringLen && i > len0 - 4800) g *= (len0 - i) / 4800;
      buf[i] *= g * chokeGain(n.start + i, stop, stop < natural);
    }
    addMono(out, buf, n.start, len, n.pan ?? clamp((n.midi - 62) / 40, -0.45, 0.45), v * 0.32);
  }
}

// ---------------------------------------------------------------- pluck

export interface PluckPatch {
  readonly decay: number;
  readonly release: number;
  /** Filter cut-off as a multiple of the fundamental: base, plus envelope amount at full velocity. */
  readonly cutoffBase: number;
  readonly cutoffEnv: number;
  readonly cutoffDecay: number;
  readonly detuneCents: number;
}

/** Two detuned saws and a square an octave down through a low-pass whose envelope snaps shut: a soft synth pluck. */
export function pluck(out: Stereo, notes: readonly Note[], p: PluckPatch, seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const env = envelope(0.002 * SR, p.decay * SR, 0, p.release * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    const len = stop - n.start;
    if (len <= 0) continue;
    const buf = new Float64Array(len);
    const d = 2 ** (p.detuneCents / 1200);
    wavetableVoice(buf, len, WARM_SAW, () => f0 * d, f0 * d, rng.next(), 0.5);
    wavetableVoice(buf, len, WARM_SAW, () => f0 / d, f0, rng.next(), 0.5);
    wavetableVoice(buf, len, SQUARE, () => f0 / 2, f0 / 2, rng.next(), 0.22);
    const f = new Svf();
    const v = clamp(n.vel, 0, 1);
    for (let b = 0; b < len; b += 16) {
      const t = b / SR;
      f.set(Math.min(11_000, f0 * (p.cutoffBase + p.cutoffEnv * v * Math.exp(-t / p.cutoffDecay))), 0.85);
      const e = Math.min(len, b + 16);
      for (let i = b; i < e; i++) buf[i] = f.lp(buf[i]!) * env[i]! * chokeGain(n.start + i, stop, stop < natural);
    }
    addMono(out, buf, n.start, len, n.pan ?? 0, v);
  }
}

// ---------------------------------------------------------------- lead

/** A soft lead for the climax: two detuned warm saws and a triangle an octave down, filtered, with delayed vibrato. */
export function lead(out: Stereo, notes: readonly Note[], seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const env = envelope(0.03 * SR, 0.6 * SR, 0.72, 0.45 * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    const len = stop - n.start;
    if (len <= 0) continue;
    const vib = (t: number): number => 2 ** ((9 * clamp((t - 0.35) / 0.6, 0, 1) * Math.sin(TAU * 5.1 * t)) / 1200);
    const voices: [number, number][] = [
      [-0.35, 2 ** (-5 / 1200)],
      [0.35, 2 ** (5 / 1200)],
    ];
    const v = clamp(n.vel, 0, 1);
    for (const [pan, det] of voices) {
      const buf = new Float64Array(len);
      wavetableVoice(buf, len, WARM_SAW, (t) => f0 * det * vib(t), f0 * det * 1.01, rng.next(), 0.6);
      wavetableVoice(buf, len, TRIANGLE, (t) => (f0 / 2) * vib(t), f0 / 2, rng.next(), 0.35);
      const f = new Svf();
      for (let b = 0; b < len; b += 16) {
        const t = b / SR;
        f.set(Math.min(9000, 1700 + 2600 * v + 1800 * Math.exp(-t / 0.15)), 0.7);
        const e = Math.min(len, b + 16);
        for (let i = b; i < e; i++) buf[i] = f.lp(buf[i]!) * env[i]! * chokeGain(n.start + i, stop, stop < natural);
      }
      addMono(out, buf, n.start, len, pan, v * 0.7);
    }
  }
}

// ---------------------------------------------------------------- bell

const BELL_PARTIALS: readonly [number, number, number][] = [
  // ratio, amplitude, decay (relative)
  [1, 1, 1],
  [2.0, 0.18, 0.55],
  [3.0, 0.3, 0.42],
  [4.16, 0.12, 0.26],
  [5.43, 0.1, 0.18],
  [6.79, 0.05, 0.12],
];

/** A glassy additive bell (inharmonic partials, all below the band limit). */
export function bell(out: Stereo, notes: readonly Note[], decay: number, seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const tau = decay * (523 / f0) ** 0.35;
    const natural = n.start + Math.round(tau * 7 * SR);
    const stop = stopOf(natural, total, n.choke);
    const len = stop - n.start;
    if (len <= 0) continue;
    const buf = new Float64Array(len);
    for (const [ratio, amp, dk] of BELL_PARTIALS) {
      const f = f0 * ratio * (1 + 0.0006 * rng.bipolar());
      if (f > 10_000) continue;
      const w = (TAU * f) / SR;
      const r = Math.exp(-1 / (tau * dk * SR));
      let e = amp;
      for (let i = 0; i < len; i++) {
        buf[i] += e * Math.sin(w * i);
        e *= r;
        if (e < 1e-6) break;
      }
    }
    const attack = Math.round(0.0015 * SR);
    for (let i = 0; i < len; i++) {
      let g = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / attack) : 1;
      if (i > len - 2400) g *= (len - i) / 2400;
      buf[i] *= g * chokeGain(n.start + i, stop, stop < natural);
    }
    addMono(out, buf, n.start, len, n.pan ?? 0, clamp(n.vel, 0, 1) * 0.5);
  }
}

// ---------------------------------------------------------------- bass

/** A clean sub: a sine with a little second and third harmonic so it reads on small speakers. Mono. */
export function sub(out: Stereo, notes: readonly Note[]): void {
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const env = envelope((n.attack ?? 0.04) * SR, 0, 1, (n.release ?? 0.25) * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    const w = (TAU * f0) / SR;
    const v = clamp(n.vel, 0, 1);
    for (let i = n.start; i < stop; i++) {
      const ph = w * (i - n.start);
      const s = Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.05 * Math.sin(3 * ph);
      const g = env[i - n.start]! * v * chokeGain(i, stop, stop < natural);
      out.L[i] += s * g;
      out.R[i] += s * g;
    }
  }
}

/** The pulse: a saw an octave above the sub, low-passed by an automation curve, short envelopes. Mono. */
export function pulse(out: Stereo, notes: readonly Note[], cutoff: Curve, seed: string): void {
  const rng = new Rng(seedOf(seed));
  const total = out.L.length;
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const env = envelope(0.003 * SR, 0.11 * SR, 0.25, 0.05 * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    const len = stop - n.start;
    if (len <= 0) continue;
    const buf = new Float64Array(len);
    wavetableVoice(buf, len, SAW, () => f0, f0, rng.next(), 0.7);
    wavetableVoice(buf, len, TRIANGLE, () => f0 / 2, f0 / 2, 0, 0.5);
    const f = new Svf();
    const f2 = new Svf();
    for (let b = 0; b < len; b += 16) {
      const t = b / SR;
      const fc = cutoff.value(n.start + b) * (1 + 1.2 * Math.exp(-t / 0.04));
      f.set(fc, 0.8);
      f2.set(fc, 0.6);
      const e = Math.min(len, b + 16);
      for (let i = b; i < e; i++) buf[i] = f2.lp(f.lp(buf[i]!)) * env[i]! * chokeGain(n.start + i, stop, stop < natural);
    }
    addMono(out, buf, n.start, len, 0, clamp(n.vel, 0, 1));
  }
}

// ---------------------------------------------------------------- atmosphere

/** The cold-open note: octaves of one pitch, the lowest felt more than heard, a slow breath in the upper ones. */
export function drone(out: Stereo, notes: readonly Note[]): void {
  const total = out.L.length;
  const partials: [number, number, number, number][] = [
    // ratio, amplitude, tremolo rate, pan
    [1, 1, 0, 0],
    [2, 0.5, 0.11, -0.1],
    [4, 0.14, 0.17, 0.25],
    [8, 0.035, 0.13, -0.35],
    [12, 0.012, 0.09, 0.4],
  ];
  for (const n of notes) {
    const f0 = midiToHz(n.midi);
    const env = envelope((n.attack ?? 4) * SR, 0, 1, (n.release ?? 5) * SR, n.dur);
    const natural = n.start + env.length;
    const stop = stopOf(natural, total, n.choke);
    for (const [ratio, amp, trem, pan] of partials) {
      if (f0 * ratio > BAND_LIMIT) continue;
      const [gl, gr] = panGain(pan);
      const w = (TAU * f0 * ratio) / SR;
      for (let i = n.start; i < stop; i++) {
        const t = (i - n.start) / SR;
        const tr = trem > 0 ? 1 + 0.3 * Math.sin(TAU * trem * t) : 1;
        const g = env[i - n.start]! * n.vel * amp * tr * chokeGain(i, stop, stop < natural);
        const s = Math.sin(w * (i - n.start)) * g;
        out.L[i] += s * gl;
        out.R[i] += s * gr;
      }
    }
  }
}

/** Air: two independent band-passed noises (left and right) whose colour drifts, shaped by a level curve. */
export function air(out: Stereo, level: Curve, seed: string): void {
  const total = out.L.length;
  const rl = new Noise(seedOf(`${seed}:L`));
  const rr = new Noise(seedOf(`${seed}:R`));
  const bl = new Svf();
  const br = new Svf();
  const hl = Biquad.highpass(450);
  const hr = Biquad.highpass(450);
  for (let b = 0; b < total; b += BLOCK) {
    const g = level.value(b);
    const t = b / SR;
    const e = Math.min(total, b + BLOCK);
    if (g <= 0) {
      // keep the filters running on silence so they never jump
      for (let i = b; i < e; i++) {
        bl.bp(0);
        br.bp(0);
      }
      continue;
    }
    bl.set(2600 * 2 ** (0.9 * Math.sin(TAU * 0.031 * t)), 0.55);
    br.set(2600 * 2 ** (0.9 * Math.sin(TAU * 0.027 * t + 2)), 0.55);
    const breath = 1 + 0.35 * Math.sin(TAU * 0.07 * t + 1);
    for (let i = b; i < e; i++) {
      out.L[i] += hl.process(bl.bp(rl.next())) * g * breath;
      out.R[i] += hr.process(br.bp(rr.next())) * g * breath;
    }
  }
}

// ---------------------------------------------------------------- drums

/** A tight, round kick: a sine falling from ~165 Hz to 47 Hz, a 1.5 ms click, gentle tanh. Mono. */
export function kick(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  const len = Math.round(0.42 * SR);
  for (const h of hits) {
    const stop = stopOf(h.start + len, total, h.choke);
    const click = Biquad.bandpass(3200, 0.9);
    const v = clamp(h.vel, 0, 1);
    for (let i = h.start; i < stop; i++) {
      const t = (i - h.start) / SR;
      const ph = TAU * (47 * t + 118 * 0.032 * (1 - Math.exp(-t / 0.032)));
      const a = Math.min(1, (i - h.start + 1) / 24) * Math.exp(-t / 0.2) * (t > 0.36 ? (0.42 - t) / 0.06 : 1);
      const body = Math.sin(ph) * a;
      const c = click.process(rng.next()) * Math.exp(-t / 0.0015) * 0.35;
      const s = Math.tanh(1.6 * (body + c)) / Math.tanh(1.6) * v * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += s;
      out.R[i] += s;
    }
  }
}

/** A soft clap: four quick band-passed noise bursts and a short tail, slightly wide. */
export function clap(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  const len = Math.round(0.3 * SR);
  for (const h of hits) {
    const stop = stopOf(h.start + len, total, h.choke);
    const bpl = Biquad.bandpass(1500, 1.1);
    const bpr = Biquad.bandpass(1350, 1.1);
    const hp = Biquad.highpass(380);
    const v = clamp(h.vel, 0, 1);
    for (let i = h.start; i < stop; i++) {
      const t = i - h.start;
      let env = 0;
      for (let k = 0; k < 3; k++) {
        const tk = t - k * 0.009 * SR;
        if (tk >= 0) env = Math.max(env, Math.exp(-tk / (0.0045 * SR)));
      }
      const tail = t >= 0.027 * SR ? Math.exp(-(t - 0.027 * SR) / (0.06 * SR)) * 0.75 : 0;
      const a = Math.max(env, tail) * Math.min(1, (t + 1) / 12) * (t > len - 960 ? (len - t) / 960 : 1);
      const nz = hp.process(rng.next());
      const g = a * v * 1.6 * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += bpl.process(nz) * g;
      out.R[i] += bpr.process(nz) * g;
    }
  }
}

/** Closed (len short) or open (len long) hat: high-passed noise, rounded off above 13 kHz so it never hisses. */
export function hat(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  for (const h of hits) {
    const decay = h.len ?? 0.03;
    const len = Math.round(decay * 6 * SR);
    const stop = stopOf(h.start + len, total, h.choke);
    const hp = Biquad.highpass(7200, 0.8);
    const hp2 = Biquad.highpass(6000, 0.6);
    const lp = Biquad.lowpass(13_000, 0.7);
    const pk = Biquad.peak(9500, 1.5, 3);
    const [gl, gr] = panGain(h.pan ?? 0.22);
    const v = clamp(h.vel, 0, 1);
    for (let i = h.start; i < stop; i++) {
      const t = (i - h.start) / SR;
      const a = Math.min(1, (i - h.start + 1) / 16) * Math.exp(-t / decay) * (i > h.start + len - 480 ? (h.start + len - i) / 480 : 1);
      const s = lp.process(pk.process(hp2.process(hp.process(rng.next())))) * a * v * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += s * gl;
      out.R[i] += s * gr;
    }
  }
}

/** Shaker: band-passed noise with a soft 6 ms attack. */
export function shaker(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  const len = Math.round(0.16 * SR);
  for (const h of hits) {
    const stop = stopOf(h.start + len, total, h.choke);
    const bp = Biquad.bandpass(6200, 1.3);
    const lp = Biquad.lowpass(12_000, 0.7);
    const [gl, gr] = panGain(h.pan ?? -0.3);
    const v = clamp(h.vel, 0, 1);
    for (let i = h.start; i < stop; i++) {
      const t = (i - h.start) / SR;
      const att = Math.min(1, 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.006)));
      const a = att * Math.exp(-t / 0.04) * (i > h.start + len - 480 ? (h.start + len - i) / 480 : 1);
      const s = lp.process(bp.process(rng.next())) * a * v * 2 * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += s * gl;
      out.R[i] += s * gr;
    }
  }
}

/** A low tom used in the builds: a falling sine with a soft noise skin. */
export function tom(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  const len = Math.round(0.5 * SR);
  for (const h of hits) {
    const stop = stopOf(h.start + len, total, h.choke);
    const lp = Biquad.lowpass(900, 0.7);
    const [gl, gr] = panGain(h.pan ?? 0);
    const v = clamp(h.vel, 0, 1);
    const f0 = h.len ?? 82;
    for (let i = h.start; i < stop; i++) {
      const t = (i - h.start) / SR;
      const ph = TAU * (f0 * t + f0 * 0.6 * 0.05 * (1 - Math.exp(-t / 0.05)));
      const a = Math.min(1, (i - h.start + 1) / 48) * Math.exp(-t / 0.18) * (t > 0.44 ? (0.5 - t) / 0.06 : 1);
      const s = (Math.sin(ph) + lp.process(rng.next()) * 0.25 * Math.exp(-t / 0.02)) * a * v * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += s * gl;
      out.R[i] += s * gr;
    }
  }
}

/** Rim / tick: a short band-passed noise. */
export function rim(out: Stereo, hits: readonly Hit[], seed: string): void {
  const rng = new Noise(seedOf(seed));
  const total = out.L.length;
  const len = Math.round(0.08 * SR);
  for (const h of hits) {
    const stop = stopOf(h.start + len, total, h.choke);
    const bp = Biquad.bandpass(2100, 2.2);
    const [gl, gr] = panGain(h.pan ?? 0.1);
    const v = clamp(h.vel, 0, 1);
    for (let i = h.start; i < stop; i++) {
      const t = (i - h.start) / SR;
      const a = Math.min(1, (i - h.start + 1) / 12) * Math.exp(-t / 0.012) * (i > h.start + len - 240 ? (h.start + len - i) / 240 : 1);
      const s = bp.process(rng.next()) * a * v * 3 * chokeGain(i, stop, stop < h.start + len);
      out.L[i] += s * gl;
      out.R[i] += s * gr;
    }
  }
}

// ---------------------------------------------------------------- risers and impacts

/** Risers end exactly at their `end` sample (fading to zero over the last 4 ms). */
export function risers(out: Stereo, list: readonly Riser[], seed: string): void {
  const total = out.L.length;
  for (const [index, r] of list.entries()) {
    const rng = new Rng(seedOf(`${seed}:${index}`));
    const nz = new Noise(seedOf(`${seed}:${index}:L`));
    const nz2 = new Noise(seedOf(`${seed}:${index}:R`));
    const stop = Math.min(total, r.end, r.choke ?? Number.POSITIVE_INFINITY);
    const len = stop - r.start;
    if (len <= 0) continue;
    const dur = (r.end - r.start) / SR;
    const endFade = (i: number): number => (stop - i < FADE ? (stop - i) / FADE : 1);
    if (r.kind === 'noise') {
      const fl = new Svf();
      const fr = new Svf();
      for (let b = r.start; b < stop; b += 16) {
        const u = (b - r.start) / (r.end - r.start);
        const fc = 280 * (9000 / 280) ** (u ** 1.4);
        fl.set(fc, 0.8 + 1.6 * u);
        fr.set(fc * 1.07, 0.8 + 1.6 * u);
        const e = Math.min(stop, b + 16);
        for (let i = b; i < e; i++) {
          const uu = (i - r.start) / (r.end - r.start);
          const a = r.vel * uu ** 1.7 * Math.min(1, (i - r.start + 1) / 4800) * endFade(i);
          out.L[i] += fl.bp(nz.next()) * a;
          out.R[i] += fr.bp(nz2.next()) * a;
        }
      }
    } else if (r.kind === 'uplifter') {
      const m0 = r.midi ?? 50;
      const hz = (t: number): number => midiToHz(m0 + 12 * (t / dur) ** 1.6);
      const voices = [-0.6, 0, 0.6];
      for (const [k, pan] of voices.entries()) {
        const buf = new Float64Array(len);
        const det = 2 ** (((k - 1) * 9) / 1200);
        // the pitch rises: re-pick the band-limited table every 1/8 s
        const seg = Math.round(SR / 8);
        let phase = rng.next();
        for (let s0 = 0; s0 < len; s0 += seg) {
          const tEnd = Math.min(len, s0 + seg);
          const table = SAW.forFrequency(hz(tEnd / SR) * det * 1.01);
          for (let i = s0; i < tEnd; i++) {
            const x = phase * WT_SIZE;
            const kk = x | 0;
            buf[i] = table[kk]! + (x - kk) * (table[kk + 1]! - table[kk]!);
            phase += (hz(i / SR) * det) / SR;
            if (phase >= 1) phase -= 1;
          }
        }
        const f = new Svf();
        for (let b = 0; b < len; b += 16) {
          const u = b / (r.end - r.start);
          f.set(400 * 2 ** (4.5 * u), 1.1);
          const e = Math.min(len, b + 16);
          for (let i = b; i < e; i++) {
            const uu = i / (r.end - r.start);
            buf[i] = f.lp(buf[i]!) * r.vel * uu ** 1.8 * Math.min(1, (i + 1) / 4800) * endFade(r.start + i);
          }
        }
        addMono(out, buf, r.start, len, pan, 0.45);
      }
    } else if (r.kind === 'reverse') {
      // a reversed cymbal: high-passed noise swelling exponentially into the end
      const hl = Biquad.highpass(3500, 0.7);
      const hr = Biquad.highpass(3800, 0.7);
      const ll = Biquad.lowpass(12_500, 0.7);
      const lr = Biquad.lowpass(12_500, 0.7);
      for (let i = r.start; i < stop; i++) {
        const tToEnd = (r.end - i) / SR;
        const a = r.vel * Math.exp(-tToEnd / (dur * 0.3)) * Math.min(1, (i - r.start + 1) / 2400) * endFade(i);
        out.L[i] += ll.process(hl.process(nz.next())) * a;
        out.R[i] += lr.process(hr.process(nz2.next())) * a;
      }
    } else {
      // downlifter: noise sweeping down and a sine falling into the sub
      const fl = new Svf();
      const fr = new Svf();
      for (let b = r.start; b < stop; b += 16) {
        const u = (b - r.start) / (r.end - r.start);
        fl.set(6500 * (180 / 6500) ** u, 1.2);
        fr.set(6100 * (180 / 6100) ** u, 1.2);
        const e = Math.min(stop, b + 16);
        for (let i = b; i < e; i++) {
          const uu = (i - r.start) / (r.end - r.start);
          const a = r.vel * (1 - uu) ** 1.5 * Math.min(1, (i - r.start + 1) / 96) * endFade(i);
          out.L[i] += fl.bp(nz.next()) * a;
          out.R[i] += fr.bp(nz2.next()) * a;
        }
      }
      let ph = 0;
      for (let i = r.start; i < stop; i++) {
        const uu = (i - r.start) / (r.end - r.start);
        ph += (TAU * (190 * (46 / 190) ** uu)) / SR;
        const s = Math.sin(ph) * r.vel * 0.5 * (1 - uu) ** 2 * Math.min(1, (i - r.start + 1) / 96) * endFade(i);
        out.L[i] += s;
        out.R[i] += s;
      }
    }
  }
}

interface ImpactRecipe {
  boom: number;
  boomFrom: number;
  boomTo: number;
  boomDecay: number;
  thump: number;
  crack: number;
  crash: number;
  crashDecay: number;
}

const IMPACTS: Record<Impact['kind'], ImpactRecipe> = {
  landing: { boom: 1, boomFrom: 105, boomTo: 44, boomDecay: 0.75, thump: 0.8, crack: 0.5, crash: 0.55, crashDecay: 1.6 },
  lift: { boom: 0.45, boomFrom: 90, boomTo: 46, boomDecay: 0.5, thump: 0.35, crack: 0.3, crash: 0.5, crashDecay: 1.4 },
  break: { boom: 0.95, boomFrom: 80, boomTo: 42, boomDecay: 1.0, thump: 0.9, crack: 0.2, crash: 0, crashDecay: 1 },
  climax: { boom: 1, boomFrom: 115, boomTo: 44, boomDecay: 0.9, thump: 0.9, crack: 0.6, crash: 0.7, crashDecay: 2.0 },
  end: { boom: 0.4, boomFrom: 70, boomTo: 44, boomDecay: 1.2, thump: 0.25, crack: 0, crash: 0, crashDecay: 1 },
  crash: { boom: 0, boomFrom: 80, boomTo: 45, boomDecay: 0.5, thump: 0, crack: 0.2, crash: 0.45, crashDecay: 1.3 },
};

/**
 * Impacts start on their exact sample: a sub boom gliding down (never below 42 Hz), a body thump, a short crack that
 * defines the transient, and a wide cymbal wash made of decorrelated noise and inharmonic metal partials.
 */
export function impacts(out: Stereo, list: readonly Impact[], seed: string): void {
  const total = out.L.length;
  for (const [index, im] of list.entries()) {
    const r = IMPACTS[im.kind];
    const rng = new Rng(seedOf(`${seed}:${index}`));
    const nz = new Noise(seedOf(`${seed}:${index}:L`));
    const nz2 = new Noise(seedOf(`${seed}:${index}:R`));
    const len = Math.round(Math.max(r.boomDecay * 5, r.crashDecay * 4.5) * SR);
    const stop = Math.min(total, im.start + len);
    const thLp = Biquad.lowpass(420, 0.8);
    const crBp = Biquad.bandpass(2600, 0.9);
    const cl = Biquad.highpass(4200, 0.7);
    const cr = Biquad.highpass(4500, 0.7);
    const cll = Biquad.lowpass(13_000, 0.7);
    const crl = Biquad.lowpass(13_000, 0.7);
    const metal = Array.from({ length: 24 }, () => ({
      f: 3000 * 2 ** (rng.next() * 1.9),
      ph: 0,
      a: 0.02 + 0.03 * rng.next(),
      pan: rng.bipolar(),
    }));
    let boomPhase = 0;
    for (let i = im.start; i < stop; i++) {
      const j = i - im.start;
      const t = j / SR;
      const tail = j > len - 9600 ? (len - j) / 9600 : 1;
      const onset = Math.min(1, (j + 1) / 24);
      boomPhase += (TAU * (r.boomTo + (r.boomFrom - r.boomTo) * Math.exp(-t / 0.09))) / SR;
      const boom = r.boom * Math.sin(boomPhase) * Math.exp(-t / r.boomDecay);
      const thump = r.thump * thLp.process(nz.next()) * 2.2 * Math.exp(-t / 0.06);
      const crack = r.crack * crBp.process(nz.next()) * 1.5 * Math.exp(-t / 0.012);
      const mono = (boom + thump + crack) * onset * tail * im.vel;
      let wl = 0;
      let wr = 0;
      if (r.crash > 0) {
        const ce = r.crash * Math.exp(-t / r.crashDecay) * Math.min(1, (j + 1) / 48) * tail * im.vel;
        wl = cll.process(cl.process(nz.next())) * ce;
        wr = crl.process(cr.process(nz2.next())) * ce;
        for (const m of metal) {
          m.ph += (TAU * m.f) / SR;
          const s = Math.sin(m.ph) * m.a * ce * Math.exp(-t / (r.crashDecay * 0.5));
          wl += s * (1 - m.pan) * 0.5;
          wr += s * (1 + m.pan) * 0.5;
        }
      }
      out.L[i] += mono + wl;
      out.R[i] += mono + wr;
    }
  }
}
