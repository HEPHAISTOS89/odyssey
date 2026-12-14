/**
 * The music itself, written on the bar grid.
 *
 * Key plan. The cold open is a lone F#. It becomes the third of D major when the pad opens (title to the life),
 * the harmony lifts a major third to F# major for the decision (D -> E -> F#: bVI -> bVII -> I of the new key), the
 * break bends to the minor iv (B minor) and recovers to B major, and the film ends on F# major: the note that
 * opened the film is now its home.
 *
 * Motif. Four notes, 1-5-4-3 of the key (D A G F#), rhythm dotted-quarter, long, quarter, long over two bars,
 * harmonised I -> vi so the 4 lands as an appoggiatura on the vi's fifth (a sigh). It is stated on the piano in the
 * title, inverted and sequenced in the descent, becomes the shape of the plucked arpeggio, is sequenced through the
 * progression as a counter-line in the life and twisted upward into the lift, restated in F# in the decision,
 * carries the rebuild, flies an octave up in the climax (with a sequence and an answer), and closes the film alone,
 * spaced out on the grid like a ritardando.
 *
 * Everything below is placed relative to its section (first bar, last bars) so the grid can be re-cut.
 */
import { Curve, Rng, clamp, seedOf } from './dsp.ts';
import { Grid, SAMPLES_PER_BAR, SAMPLES_PER_BEAT, SAMPLES_PER_STEP, type Section, type SectionKey } from './grid.ts';

export interface Note {
  start: number;
  dur: number;
  midi: number;
  vel: number;
  pan?: number;
  /** Absolute sample by which the sound must have stopped (fades to zero before it). */
  choke?: number;
  /** Per-note envelope overrides, seconds. */
  attack?: number;
  release?: number;
}

export interface Hit {
  start: number;
  vel: number;
  /** Decay (hats) or pitch (toms). */
  len?: number;
  pan?: number;
  choke?: number;
}

export type ImpactKind = 'landing' | 'lift' | 'break' | 'climax' | 'end' | 'crash';
export interface Impact {
  start: number;
  kind: ImpactKind;
  vel: number;
  label: string;
}

export type RiserKind = 'noise' | 'uplifter' | 'reverse' | 'downlifter';
export interface Riser {
  start: number;
  end: number;
  kind: RiserKind;
  vel: number;
  midi?: number;
  choke?: number;
  label: string;
}

export interface Gap {
  start: number;
  end: number;
  label: string;
}

export interface Cue {
  sample: number;
  kind: string;
  label: string;
}

export interface Key {
  readonly tonic: number;
  readonly name: string;
}

export interface ChordEvent {
  start: number;
  end: number;
  symbol: string;
  section: SectionKey;
  key: Key;
  root: number;
  tones: readonly number[];
  bassPc: number;
  /** Upper voices (MIDI), voice-led from the previous chord. */
  voicing: number[];
  /** Sub note (MIDI 29..40, 43.7..82.4 Hz). */
  bass: number;
}

export interface Score {
  readonly grid: Grid;
  readonly chords: readonly ChordEvent[];
  readonly notes: Record<'drone' | 'pad' | 'body' | 'shimmer' | 'piano' | 'arp' | 'lead' | 'bell' | 'sub' | 'pulse', Note[]>;
  readonly hits: Record<'kick' | 'clap' | 'hat' | 'shaker' | 'tom' | 'rim', Hit[]>;
  readonly risers: Riser[];
  readonly impacts: Impact[];
  readonly curves: { padCutoff: Curve; padLevel: Curve; pulseCutoff: Curve; air: Curve };
  readonly gaps: Gap[];
  readonly fade: { start: number; end: number };
  readonly cues: Cue[];
}

// ---------------------------------------------------------------- harmony

const D_MAJOR: Key = { tonic: 2, name: 'D major' };
const FS_MAJOR: Key = { tonic: 6, name: 'F# major' };
const KEY_OF: Record<SectionKey, Key> = {
  cold: D_MAJOR,
  title: D_MAJOR,
  descent: D_MAJOR,
  city: D_MAJOR,
  life: D_MAJOR,
  decision: FS_MAJOR,
  recovery: FS_MAJOR,
  parallel: FS_MAJOR,
  end: FS_MAJOR,
};
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const inScale = (key: Key, pc: number): boolean => MAJOR.includes(mod(pc - key.tonic, 12));

/** Scale degree (0 = tonic, may be negative or above 6) to MIDI, from the tonic in a given octave. */
export function degreeMidi(deg: number, tonicMidi: number): number {
  return tonicMidi + MAJOR[mod(deg, 7)]! + 12 * Math.floor(deg / 7);
}

const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7],
  add9: [0, 4, 7, 14],
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14],
  'm(add9)': [0, 3, 7, 14],
  maj7: [0, 4, 7, 11],
  maj9: [0, 4, 7, 11, 14],
  'maj7#11': [0, 4, 7, 11, 18],
  sus4: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
};

export function parseChord(symbol: string): { root: number; tones: number[]; bassPc: number } {
  const m = /^([A-G]#?)(.*?)(?:\/([A-G]#?))?$/.exec(symbol);
  const tones = m ? QUALITY[m[2]!] : undefined;
  if (!m || !tones) throw new Error(`unknown chord ${symbol}`);
  const root = PC[m[1]!]!;
  return { root, tones, bassPc: m[3] ? PC[m[3]]! : root };
}

type Span = readonly [symbol: string, bars: number];
interface Plan {
  readonly head?: readonly Span[];
  readonly loop: readonly Span[];
  readonly cadence?: readonly Span[];
}

/**
 * Harmony per section: a head anchored to the section's start, a cadence anchored to its end, and a loop that fills
 * whatever is in between. Lengthening a section repeats the loop; the cadence still lands on the boundary.
 */
export const HARMONY: Record<SectionKey, Plan> = {
  cold: { loop: [['N.C.', 1]] },
  title: { loop: [['Dadd9', 1]], cadence: [['Bm7', 1], ['Gmaj9', 1], ['G/A', 1]] },
  descent: { loop: [['Bm9', 2], ['Gmaj9', 2]], cadence: [['G/A', 2]] },
  city: { loop: [['Dadd9', 2], ['A/C#', 2], ['Bm7', 2], ['Gmaj7#11', 2]] },
  life: { loop: [['Dadd9', 2], ['A/C#', 2], ['Bm7', 2]], cadence: [['Gmaj7#11', 1], ['Eadd9', 1]] },
  decision: {
    loop: [['F#add9', 1], ['D#m7', 1], ['Bmaj9', 1], ['C#sus4', 0.5], ['C#', 0.5]],
    cadence: [['G#m7', 1], ['C#7sus4', 1]],
  },
  recovery: { head: [['D#m9', 1], ['Bm(add9)', 1]], loop: [['Bmaj9', 1], ['G#m7', 1]], cadence: [['C#sus4', 0.5], ['C#', 0.5]] },
  parallel: { loop: [['F#add9', 1], ['D#m7', 1], ['Bmaj7', 1], ['C#sus4', 0.5], ['C#', 0.5]], cadence: [['F#/A#', 1], ['D#m7', 1]] },
  end: { head: [['Bmaj9', 1], ['B/C#', 1]], loop: [['F#add9', 1]] },
};

const total = (xs: readonly Span[]): number => xs.reduce((s, x) => s + x[1], 0);

export function fitPlan(plan: Plan, bars: number): Span[] {
  let cad = [...(plan.cadence ?? [])];
  while (total(cad) > bars) cad = cad.slice(1);
  let head = [...(plan.head ?? [])];
  while (total(head) + total(cad) > bars) head = head.slice(0, -1);
  const room = bars - total(head) - total(cad);
  const loop: Span[] = [];
  for (let acc = 0, k = 0; acc < room - 1e-9; k++) {
    const [sym, b] = plan.loop[k % plan.loop.length]!;
    const take = Math.min(b, room - acc);
    loop.push([sym, take]);
    acc += take;
  }
  const merged: [string, number][] = [];
  for (const [sym, b] of [...head, ...loop, ...cad]) {
    const last = merged[merged.length - 1];
    if (last && last[0] === sym) last[1] += b;
    else merged.push([sym, b]);
  }
  return merged;
}

interface VoicingRule {
  n: number;
  lo: number;
  hi: number;
  center: number;
}
const VOICING: Record<SectionKey, VoicingRule> = {
  cold: { n: 4, lo: 55, hi: 76, center: 64 },
  title: { n: 4, lo: 55, hi: 76, center: 64 },
  descent: { n: 4, lo: 55, hi: 77, center: 65 },
  city: { n: 4, lo: 57, hi: 79, center: 67 },
  life: { n: 4, lo: 57, hi: 79, center: 67 },
  decision: { n: 5, lo: 57, hi: 81, center: 68 },
  recovery: { n: 4, lo: 53, hi: 74, center: 62 },
  parallel: { n: 5, lo: 58, hi: 84, center: 70 },
  end: { n: 4, lo: 54, hi: 76, center: 64 },
};

/** Importance of a chord tone (interval from the root) when not every tone fits in the voicing. */
function weight(interval: number): number {
  const i = mod(interval, 12);
  if (i === 3 || i === 4 || i === 5) return 14; // third, or the sus4 that replaces it
  if (i === 10 || i === 11) return 10; // seventh
  if (i === 2) return 6; // ninth
  if (i === 6) return 5; // #11
  return 0; // root and fifth: the bass and body carry them
}

/** Chooses the voicing with the smoothest voice-leading from the previous one, within the section's register. */
export function voiceLead(root: number, tones: readonly number[], prev: number[] | null, rule: VoicingRule): number[] {
  const pcs = [...new Set(tones.map((t) => mod(root + t, 12)))];
  const cand: number[] = [];
  for (let m = rule.lo; m <= rule.hi; m++) if (pcs.includes(mod(m, 12))) cand.push(m);
  const essentials = tones.filter((t) => weight(t) > 0).map((t) => ({ pc: mod(root + t, 12), w: weight(t) }));
  let best: number[] = [];
  let bestCost = Number.POSITIVE_INFINITY;
  const pick: number[] = [];
  const consider = (): void => {
    let cost = 0;
    const present = new Set(pick.map((m) => mod(m, 12)));
    for (const e of essentials) if (!present.has(e.pc)) cost += e.w;
    cost += (pick.length - present.size) * 2.5;
    for (let i = 1; i < pick.length; i++) {
      const iv = pick[i]! - pick[i - 1]!;
      if (iv === 1) cost += pick[i - 1]! < 67 ? 40 : 7;
      if (iv === 2 && pick[i - 1]! < 57) cost += 6;
      if (iv > 9 && i > 1) cost += (iv - 9) * 1.5;
      if (iv > 12) cost += 20;
    }
    const mean = pick.reduce((s, m) => s + m, 0) / pick.length;
    cost += Math.abs(mean - rule.center) * 0.35;
    if (prev) {
      for (const m of pick) cost += Math.min(...prev.map((p) => Math.abs(p - m))) * 0.9;
      for (const p of prev) cost += Math.min(...pick.map((m) => Math.abs(p - m))) * 0.3;
      cost += Math.abs(pick[pick.length - 1]! - prev[prev.length - 1]!) * 0.6;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = [...pick];
    }
  };
  const rec = (from: number): void => {
    if (pick.length === rule.n) {
      consider();
      return;
    }
    for (let i = from; i <= cand.length - (rule.n - pick.length); i++) {
      pick.push(cand[i]!);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  return best;
}

/** Sub register: the bass pitch class between F1 (43.7 Hz) and E2 (82.4 Hz). */
export const subMidi = (pc: number): number => 29 + mod(pc - 5, 12);

export function harmony(grid: Grid): ChordEvent[] {
  const out: ChordEvent[] = [];
  let prev: number[] | null = null;
  for (const s of grid.sections) {
    let pos = s.startSample;
    for (const [symbol, bars] of fitPlan(HARMONY[s.key], s.bars)) {
      const len = Math.round(bars * SAMPLES_PER_BAR);
      if (symbol !== 'N.C.') {
        const c = parseChord(symbol);
        const voicing = voiceLead(c.root, c.tones, prev, VOICING[s.key]);
        prev = voicing;
        out.push({ start: pos, end: pos + len, symbol, section: s.key, key: KEY_OF[s.key], ...c, voicing, bass: subMidi(c.bassPc) });
      }
      pos += len;
    }
  }
  return out;
}

// ---------------------------------------------------------------- motif

interface Phrase {
  readonly degrees: readonly number[];
  readonly onsets: readonly number[];
}
/** 1-5-4-3: dotted quarter, then a long note across beat 2, a quarter on the next downbeat, a long resolution. */
export const MOTIF: Phrase = { degrees: [0, 4, 3, 2], onsets: [0, 1.5, 4, 5] };
const INVERSION: Phrase = { degrees: [0, -4, -3, -2], onsets: MOTIF.onsets };
const INVERSION_SEQ: Phrase = { degrees: [-2, -6, -5, -4], onsets: MOTIF.onsets };
const SEQUENCE: Phrase = { degrees: [1, 5, 4, 3], onsets: MOTIF.onsets };
const ANSWER: Phrase = { degrees: [0, 4, 5, 4], onsets: MOTIF.onsets };
/** The last statement: the same four notes, spaced wider each time (2, 2.5, 3.5 beats) without leaving the grid. */
const RITARDANDO: Phrase = { degrees: [0, 4, 3, 2], onsets: [0, 2, 4.5, 8] };

function place(p: Phrase, start: number, tonicMidi: number, vel: number, lastDur: number): Note[] {
  return p.degrees.map((d, i) => {
    const on = start + p.onsets[i]! * SAMPLES_PER_BEAT;
    const next = i + 1 < p.onsets.length ? start + p.onsets[i + 1]! * SAMPLES_PER_BEAT : on + lastDur;
    return { start: on, dur: next - on, midi: degreeMidi(d, tonicMidi), vel: vel * (i === 1 ? 0.94 : i === 2 ? 0.9 : 0.97) };
  });
}

// ---------------------------------------------------------------- arrangement

const ARP8 = { oct: [0, 0, 0, 0, 12, 0, 0, 0], vel: [1, 0.62, 0.78, 0.66, 0.92, 0.6, 0.76, 0.64] };
const ARP16 = {
  oct: [0, 0, 0, 0, 12, 0, 0, 0, 12, 12, 12, 12, 12, 0, 0, 0],
  vel: [1, 0.5, 0.7, 0.55, 0.86, 0.5, 0.68, 0.52, 0.9, 0.5, 0.7, 0.55, 0.84, 0.5, 0.66, 0.5],
};

/** The motif's shape (root, fifth, fourth, third) on a chord: the arpeggio sings 1-5-4-3 over every harmony. */
function arpTones(c: ChordEvent): number[] {
  let r = 61 + mod(c.root - 1, 12);
  if (r - 66 > 5) r -= 12;
  const third = c.tones.includes(4) ? 4 : c.tones.includes(3) ? 3 : 2;
  const fourth = inScale(c.key, c.root + 5) ? 5 : 6;
  return [r, r + 7, r + fourth, r + third];
}

/** Section dynamics: the arc of the film lives here as much as in the arrangement. */
const PAD_VEL: Record<SectionKey, number> = {
  cold: 0,
  title: 0.27,
  descent: 0.42,
  city: 0.5,
  life: 0.52,
  decision: 0.6,
  recovery: 0.6,
  parallel: 0.62,
  end: 0.25,
};
const SUB_VEL: Record<SectionKey, number> = {
  cold: 0,
  title: 0.25,
  descent: 0.45,
  city: 0.78,
  life: 0.8,
  decision: 0.88,
  recovery: 0.8,
  parallel: 0.92,
  end: 0.3,
};

export function compose(grid: Grid): Score {
  const at = (bar: number, beat = 0): number => grid.at(bar, beat);
  const sec = (k: SectionKey): Section => grid.section(k);
  const rng = new Rng(seedOf('humanise'));
  const hv = (v: number, spread = 0.06): number => clamp(v * (1 + spread * rng.bipolar()), 0, 1);

  const notes: Score['notes'] = { drone: [], pad: [], body: [], shimmer: [], piano: [], arp: [], lead: [], bell: [], sub: [], pulse: [] };
  const hits: Score['hits'] = { kick: [], clap: [], hat: [], shaker: [], tom: [], rim: [] };
  const risers: Riser[] = [];
  const impacts: Impact[] = [];
  const cues: Cue[] = [];
  const padCut: [number, number][] = [];
  const pulseCut: [number, number][] = [];
  const airLvl: [number, number][] = [];
  const padLvl: [number, number][] = [[0, 1]];
  const cue = (sample: number, kind: string, label: string): void => {
    cues.push({ sample, kind, label });
  };
  const impact = (start: number, kind: ImpactKind, vel: number, label: string): void => {
    impacts.push({ start, kind, vel, label });
    cue(start, 'impact', `${kind}: ${label}`);
  };
  const riser = (r: Riser): void => {
    risers.push(r);
    cue(r.start, 'riser-start', `${r.kind}: ${r.label}`);
    cue(r.end, 'riser-end', `${r.kind}: ${r.label}`);
  };

  const cold = sec('cold');
  const title = sec('title');
  const descent = sec('descent');
  const city = sec('city');
  const life = sec('life');
  const decision = sec('decision');
  const recovery = sec('recovery');
  const parallel = sec('parallel');
  const end = sec('end');

  for (const s of grid.sections) cue(s.startSample, 'section', `${s.index}. ${s.name}`);

  // The silence on the last half beat of the descent. Everything that starts before it is choked at it.
  const gap: Gap = { start: at(descent.endBar, 3.5), end: at(descent.endBar + 1), label: 'silence before the landing' };
  const gaps = [gap];
  cue(gap.start, 'silence-start', gap.label);
  cue(gap.end, 'silence-end', gap.label);

  const chords = harmony(grid);
  const chordAt = (sample: number): ChordEvent => {
    const c = chords.find((x) => x.start <= sample && sample < x.end);
    if (!c) throw new Error(`no chord at ${sample}`);
    return c;
  };
  const crossesGap = (a: number, b: number): boolean => gaps.some((g) => g.start > a && g.start <= b);
  for (const c of chords) {
    if (c.section === 'decision' && c.start === decision.startSample) cue(c.start, 'key-change', 'harmony lifts a major third: D major to F# major');
  }

  // ---- sustained layers from the harmony: pad, body, sub, shimmer (common tones are tied, never re-struck)
  const tieOrAdd = (list: Note[], open: Map<number, Note>, next: Map<number, Note>, c: ChordEvent, midi: number, vel: number, extra: Partial<Note> = {}): void => {
    const held = open.get(midi);
    if (held && !crossesGap(held.start, c.start) && held.start + held.dur === c.start) {
      held.dur = c.end - held.start;
      next.set(midi, held);
      return;
    }
    const n: Note = { start: c.start, dur: c.end - c.start, midi, vel, ...extra };
    list.push(n);
    next.set(midi, n);
  };
  let openPad = new Map<number, Note>();
  let openBody = new Map<number, Note>();
  let openSub = new Map<number, Note>();
  let openShim = new Map<number, Note>();
  const breakBars = Math.min(2, recovery.bars - 1);
  const rebuildBar = recovery.startBar + breakBars;
  for (const c of chords) {
    const firstOfTitle = c.start === title.startSample;
    const nextPad = new Map<number, Note>();
    for (const m of c.voicing) {
      tieOrAdd(notes.pad, openPad, nextPad, c, m, PAD_VEL[c.section], firstOfTitle ? { attack: 3.2 } : {});
    }
    openPad = nextPad;

    const nextBody = new Map<number, Note>();
    const pcs = c.tones.map((t) => mod(c.root + t, 12));
    const low = c.bass + 12;
    let fifth = low + 7;
    for (let d = 0; d <= 6; d++) {
      if (pcs.includes(mod(low + 7 + d, 12))) {
        fifth = low + 7 + d;
        break;
      }
      if (pcs.includes(mod(low + 7 - d, 12))) {
        fifth = low + 7 - d;
        break;
      }
    }
    for (const m of [low, fifth]) tieOrAdd(notes.body, openBody, nextBody, c, m, PAD_VEL[c.section] * 0.9, firstOfTitle ? { attack: 3.6 } : {});
    openBody = nextBody;

    const nextSub = new Map<number, Note>();
    const inBreak = c.section === 'recovery' && c.start < at(rebuildBar);
    if (inBreak) {
      // the low pulse of the break: the sub itself breathes in eighths
      for (let p = c.start; p < c.end; p += 2 * SAMPLES_PER_STEP) {
        const onBeat = (p - c.start) % SAMPLES_PER_BEAT === 0;
        notes.sub.push({ start: p, dur: Math.round(0.16 * 48000), midi: c.bass, vel: onBeat ? 0.62 : 0.4, attack: 0.006, release: 0.07 });
      }
    } else {
      tieOrAdd(notes.sub, openSub, nextSub, c, c.bass, SUB_VEL[c.section], firstOfTitle ? { attack: 1.6 } : {});
    }
    openSub = nextSub;

    const nextShim = new Map<number, Note>();
    const shimmerOn =
      c.section === 'decision' || c.section === 'parallel' || (c.section === 'life' && c.start >= at(life.startBar + 6));
    if (shimmerOn) for (const m of c.voicing.slice(-2)) tieOrAdd(notes.shimmer, openShim, nextShim, c, m + 12, 0.5);
    openShim = nextShim;
  }

  // ---- helpers for grooves
  const eachBar = (s: Section, from: number, to: number, f: (bar: number, i: number) => void): void => {
    for (let b = Math.max(s.startBar, from); b <= Math.min(s.endBar, to); b++) f(b, b - s.startBar);
  };
  const steps = (bar: number, list: readonly number[], f: (sample: number, step: number) => void): void => {
    for (const st of list) f(at(bar) + st * SAMPLES_PER_STEP, st);
  };
  const arpBar = (bar: number, rate: 8 | 16, scale: number): void => {
    const pat = rate === 8 ? ARP8 : ARP16;
    const stepLen = (rate === 8 ? 2 : 1) * SAMPLES_PER_STEP;
    for (let k = 0; k < rate; k++) {
      const s = at(bar) + k * stepLen;
      const tones = arpTones(chordAt(s));
      notes.arp.push({
        start: s,
        dur: Math.round(stepLen * (rate === 8 ? 0.45 : 0.55)),
        midi: tones[k % 4]! + pat.oct[k]!,
        vel: hv(pat.vel[k]! * scale, 0.05),
        pan: k % 2 === 0 ? -0.18 : 0.18,
      });
    }
  };
  const pulseBar = (bar: number, vel: number): void => {
    for (let k = 0; k < 8; k++) {
      const s = at(bar) + k * 2 * SAMPLES_PER_STEP;
      notes.pulse.push({ start: s, dur: Math.round(2 * SAMPLES_PER_STEP * 0.7), midi: chordAt(s).bass + 12, vel: hv(vel * (k % 2 === 0 ? 1 : 0.72), 0.04) });
    }
  };
  const hatBar = (bar: number, sixteenths: boolean, scale: number): void => {
    for (let st = 0; st < 16; st++) {
      const off8 = st % 4 === 2;
      if (!off8 && !sixteenths) continue;
      const v = off8 ? 0.5 : st % 2 === 1 ? 0.16 : 0.24;
      hits.hat.push({ start: at(bar) + st * SAMPLES_PER_STEP, vel: hv(v * scale, 0.1), len: 0.028 });
    }
  };
  const shakerBar = (bar: number, scale: number): void => {
    const v = [0.4, 0.2, 0.62, 0.24];
    for (let st = 0; st < 16; st++) hits.shaker.push({ start: at(bar) + st * SAMPLES_PER_STEP, vel: hv(v[st % 4]! * scale, 0.1) });
  };
  const sparkle = (bar: number, density: number, vel: number): void => {
    for (let st = 0; st < 16; st++) {
      if (rng.next() > density) continue;
      const s = at(bar) + st * SAMPLES_PER_STEP;
      const c = chordAt(s);
      const pool = c.voicing.flatMap((m) => [m + 12, m + 24]).filter((m) => m >= 79 && m <= 96);
      if (pool.length === 0) continue;
      notes.bell.push({ start: s, dur: SAMPLES_PER_STEP, midi: pool[Math.floor(rng.next() * pool.length)]!, vel: vel * (0.6 + 0.4 * rng.next()), pan: rng.bipolar() * 0.6 });
    }
  };

  // ---- 1. Cold open: one F#, the lowest octave felt more than heard, and air.
  notes.drone.push({ start: cold.startSample, dur: title.startSample + 2 * SAMPLES_PER_BAR - cold.startSample, midi: 30, vel: 1, attack: 4.5, release: 5 });
  airLvl.push([cold.startSample, 0], [cold.startSample + 3 * 48000, 1], [title.startSample, 0.85], [title.endSample, 0.45]);
  padCut.push([cold.startSample, 300]);
  riser({ start: at(cold.endBar, 1), end: title.startSample, kind: 'reverse', vel: 0.22, label: 'breath into the title' });

  // ---- 2. Title: the pad opens; the motif, once, on the felt piano with a glass bell above it.
  padCut.push([title.startSample, 300], [title.startSample + 2 * SAMPLES_PER_BAR, 2400], [title.endSample, 3000]);
  for (const c of chords.filter((x) => x.section === 'title')) {
    notes.piano.push({ start: c.start, dur: c.end - c.start, midi: c.bass + 12, vel: hv(0.22) });
  }
  const motifBar = Math.max(title.startBar, title.endBar - 3);
  const statement = place(MOTIF, at(motifBar), 62, 0.5, Math.max(3 * SAMPLES_PER_BEAT, title.endSample - at(motifBar, 5)));
  notes.piano.push(...statement);
  notes.bell.push(...statement.map((n) => ({ ...n, midi: n.midi + 12, vel: n.vel * 0.32, pan: 0.2 })));
  cue(at(motifBar), 'motif', 'motif stated: D A G F# (felt piano, glass bell an octave above)');

  // ---- 3. Descent: the pulse enters, the motif turns upside down, a riser, then silence.
  pulseCut.push([descent.startSample, 240], [at(descent.endBar - 1), 800], [gap.start, 2200]);
  padCut.push([descent.startSample, 3000], [at(descent.endBar - 1), 3400], [gap.start, 6500]);
  airLvl.push([descent.startSample, 0.45], [gap.start - 4800, 1.0], [gap.start, 1.0], [gap.start, 0], [city.startSample + 4 * SAMPLES_PER_BAR, 0.2]);
  cue(descent.startSample, 'layer-in', 'pulse enters');
  for (let s = descent.startSample; s < gap.start; s += 2 * SAMPLES_PER_STEP) {
    const u = (s - descent.startSample) / (gap.start - descent.startSample);
    const onBeat = (s - descent.startSample) % SAMPLES_PER_BEAT === 0;
    notes.pulse.push({ start: s, dur: Math.round(2 * SAMPLES_PER_STEP * 0.7), midi: chordAt(s).bass + 12, vel: hv((0.34 + 0.62 * u) * (onBeat ? 1 : 0.72), 0.04) });
  }
  eachBar(descent, descent.startBar + 2, descent.endBar - 2, (bar) => {
    hits.kick.push({ start: at(bar), vel: 0.42 });
    for (let st = 0; st < 16; st++) hits.hat.push({ start: at(bar) + st * SAMPLES_PER_STEP, vel: hv(st % 4 === 2 ? 0.2 : 0.08, 0.15), len: 0.016, pan: 0.35 });
  });
  if (descent.bars >= 4) {
    notes.piano.push(...place(INVERSION, at(descent.startBar), 62, 0.38, SAMPLES_PER_BAR));
    notes.piano.push(...place(INVERSION_SEQ, at(descent.startBar + 2), 62, 0.4, SAMPLES_PER_BAR));
    cue(at(descent.startBar), 'motif', 'motif inverted (D G A B), then sequenced (B E F# G)');
  }
  const riseFrom = at(Math.max(descent.startBar, descent.endBar - 1));
  eachBar(descent, descent.endBar - 1, descent.endBar, (bar) => {
    const last = bar === descent.endBar;
    const every = last ? 2 : 4;
    for (let st = 0; st < 16; st += every) {
      const s = at(bar) + st * SAMPLES_PER_STEP;
      if (s >= gap.start) continue;
      const u = (s - riseFrom) / (gap.start - riseFrom);
      hits.tom.push({ start: s, vel: 0.45 + 0.55 * u, len: st % 8 === 0 ? 70 : 92, pan: st % 8 === 0 ? -0.15 : 0.15 });
    }
    for (let st = 0; st < 16; st++) {
      const s = at(bar) + st * SAMPLES_PER_STEP;
      if (s >= gap.start) continue;
      const u = (s - riseFrom) / (gap.start - riseFrom);
      hits.hat.push({ start: s, vel: hv((st % 4 === 2 ? 0.3 : 0.12) * (0.5 + u), 0.1), len: 0.02, pan: 0.3 });
    }
    hits.kick.push({ start: at(bar), vel: 0.55 });
  });
  riser({ start: riseFrom, end: gap.start, kind: 'noise', vel: 0.75, label: 'descent riser' });
  riser({ start: riseFrom, end: gap.start, kind: 'uplifter', vel: 0.42, midi: 57, label: 'descent uplifter' });
  padLvl.push([title.endSample, 1], [descent.startSample + 4800, 0.82], [gap.start, 1.35], [city.startSample, 1]);

  // ---- 4. The city lives: landing, then kick, sub and the plucked motif-arpeggio.
  impact(city.startSample, 'landing', 1, 'the landing');
  {
    const c = chordAt(city.startSample);
    for (const m of [c.bass + 12, c.bass + 24, ...c.voicing]) notes.piano.push({ start: city.startSample, dur: 2 * SAMPLES_PER_BAR, midi: m, vel: 0.42 });
  }
  padCut.push([city.startSample, 4600], [city.endSample, 5200]);
  pulseCut.push([city.startSample, 700]);
  cue(city.startSample, 'drums-in', 'full groove: kick, sub, plucked arpeggio of the motif');
  const groove = (s: Section, from: number, to: number, fourOnFloor: boolean, scale: number): void => {
    eachBar(s, from, to, (bar, i) => {
      const pattern = fourOnFloor ? [0, 4, 8, 12] : [0, 8];
      const extra = (i % 2 === 1 ? [10] : []).concat(bar === s.endBar ? [14] : []);
      steps(bar, pattern, (smp, st) => hits.kick.push({ start: smp, vel: hv((st === 0 ? 0.95 : st === 8 ? 0.86 : 0.72) * scale, 0.03) }));
      steps(bar, extra, (smp) => hits.kick.push({ start: smp, vel: hv(0.55 * scale, 0.05) }));
    });
  };
  groove(city, city.startBar, city.endBar, false, 0.93);
  eachBar(city, city.startBar, city.endBar, (bar, i) => {
    hatBar(bar, false, 0.9);
    arpBar(bar, 8, 0.74 + (0.1 * i) / Math.max(1, city.bars - 1));
  });

  // ---- 5. The life: the groove continues and a layer enters every two bars.
  padCut.push([life.startSample, 5000], [life.endSample, 6200]);
  padLvl.push([life.startSample, 0.9], [life.endSample, 1.14], [decision.endSample, 1.16]);
  groove(life, life.startBar, life.endBar, false, 0.95);
  eachBar(life, life.startBar, life.endBar, (bar, i) => {
    hatBar(bar, i >= 2, 0.95);
    arpBar(bar, 8, 0.72 + (0.16 * i) / Math.max(1, life.bars - 1));
    steps(bar, [4, 12], (s) => hits.clap.push({ start: s, vel: hv(0.78, 0.04) }));
    if (i >= 4) {
      shakerBar(bar, 1.1);
      pulseBar(bar, 0.58);
    }
    if (i >= 6) hits.hat.push({ start: at(bar) + 14 * SAMPLES_PER_STEP, vel: 0.36, len: 0.16 });
  });
  cue(life.startSample, 'layer-in', 'clap on two and four');
  if (life.bars > 2) cue(at(life.startBar + 2), 'layer-in', 'felt piano counter-line (the motif sequenced through the chords) and sixteenth hats');
  if (life.bars > 4) cue(at(life.startBar + 4), 'layer-in', 'shaker and bass pulse');
  if (life.bars > 6) cue(at(life.startBar + 6), 'layer-in', 'shimmer pad and open hat, reverse cymbal into the lift');
  for (let b = life.startBar + 2; b + 1 <= life.endBar; b += 2) {
    const c1 = chordAt(at(b));
    const c2 = chordAt(at(b + 1));
    let r = 66 + mod(c1.root - 66, 12);
    if (r - 71 > 5) r -= 12;
    const cadence = b + 1 === life.endBar;
    const ms = cadence
      ? (() => {
          // twisted upward into the lift: the ninth and the third of the last chord, rising to the new key's third
          const ninth = r + 7 + mod(c2.root + 2 - (r + 7), 12);
          const third = ninth + mod(c2.root + (c2.tones.includes(4) ? 4 : 3) - ninth, 12);
          return [r, r + 7, ninth, third];
        })()
      : [r, r + 7, r + (inScale(c1.key, c1.root + 5) ? 5 : 6), r + (c1.tones.includes(4) ? 4 : 3)];
    ms.forEach((m, k) => {
      const on = at(b) + MOTIF.onsets[k]! * SAMPLES_PER_BEAT;
      const next = k < 3 ? at(b) + MOTIF.onsets[k + 1]! * SAMPLES_PER_BEAT : at(b + 2);
      notes.piano.push({ start: on, dur: next - on, midi: m, vel: hv(0.5 - 0.02 * k) });
    });
  }
  riser({ start: at(life.endBar, 2), end: life.endSample, kind: 'reverse', vel: 0.42, label: 'reverse cymbal into the lift' });

  // ---- 6. The decision: harmony up a third, the arpeggio doubles in rate, data sparkles.
  impact(decision.startSample, 'lift', 0.85, 'the lift to F# major');
  padCut.push([decision.startSample, 6500], [decision.endSample, 7000]);
  pulseCut.push([decision.startSample, 1100]);
  cue(decision.startSample, 'layer-in', 'arpeggio doubles to sixteenths, four on the floor');
  groove(decision, decision.startBar, decision.endBar, true, 1);
  eachBar(decision, decision.startBar, decision.endBar, (bar, i) => {
    arpBar(bar, 16, 0.74);
    hatBar(bar, true, 1);
    shakerBar(bar, 1);
    pulseBar(bar, 0.55);
    steps(bar, [4, 12], (s) => hits.clap.push({ start: s, vel: hv(0.74, 0.04) }));
    if (i % 2 === 1) hits.hat.push({ start: at(bar) + 14 * SAMPLES_PER_STEP, vel: 0.4, len: 0.16 });
    sparkle(bar, 0.07 + (0.12 * i) / decision.bars, 0.3);
  });
  // the counter-line of the life rose F# G#: it resolves to A#, the third of the new key, as the lift lands
  if (life.bars >= 4) notes.piano.push({ start: decision.startSample, dur: SAMPLES_PER_BAR, midi: 82, vel: 0.46 });
  notes.piano.push(...place(MOTIF, at(decision.startBar), 66, 0.55, SAMPLES_PER_BAR));
  cue(decision.startSample, 'motif', 'motif in F#: F# C# B A#');
  if (decision.bars >= 4) notes.piano.push(...place(SEQUENCE, at(decision.startBar + 2), 66, 0.53, SAMPLES_PER_BAR));

  // ---- 7. Recovery: the break, a low pulse, the bend to B minor and back to B major, the rebuild.
  impact(recovery.startSample, 'break', 0.75, 'the plan breaks');
  cue(recovery.startSample, 'drums-out', 'break: drums out, filtered pad, low pulse');
  riser({ start: recovery.startSample, end: recovery.startSample + Math.round(1.5 * SAMPLES_PER_BAR), kind: 'downlifter', vel: 0.4, label: 'break downlifter' });
  padCut.push([recovery.startSample, 6500], [recovery.startSample + Math.round(0.15 * 48000), 520], [at(rebuildBar), 560], [recovery.endSample, 6000]);
  pulseCut.push([recovery.startSample, 230], [at(rebuildBar), 260], [recovery.endSample, 1300]);
  padLvl.push([recovery.startSample + Math.round(0.15 * 48000), 1], [at(rebuildBar), 1], [recovery.endSample, 1.22], [parallel.endSample, 1.22], [end.startSample + Math.round(0.6 * 48000), 1]);
  airLvl.push([recovery.startSample, 0.2], [recovery.startSample + 24000, 0.6], [at(rebuildBar), 0.5], [recovery.endSample, 0.25]);
  {
    const c = chordAt(recovery.startSample);
    for (const m of [c.bass + 12, c.bass + 24]) notes.piano.push({ start: recovery.startSample, dur: breakBars * SAMPLES_PER_BAR, midi: m, vel: 0.4 });
  }
  eachBar(recovery, recovery.startBar, rebuildBar - 1, (bar) => {
    for (let k = 0; k < 8; k++) {
      const s = at(bar) + k * 2 * SAMPLES_PER_STEP;
      notes.pulse.push({ start: s, dur: Math.round(2 * SAMPLES_PER_STEP * 0.6), midi: chordAt(s).bass + 12, vel: hv(k % 2 === 0 ? 0.75 : 0.5, 0.03) });
    }
  });
  cue(at(rebuildBar), 'drums-in', 'rebuild');
  eachBar(recovery, rebuildBar, recovery.endBar, (bar) => {
    const last = bar === recovery.endBar;
    const first = bar === rebuildBar;
    steps(bar, first ? [0, 8] : [0, 4, 8, 12], (s, st) => hits.kick.push({ start: s, vel: first ? 0.62 : st === 0 ? 0.88 : 0.78 }));
    pulseBar(bar, first ? 0.45 : 0.55);
    if (!first) hatBar(bar, last, 0.75);
    if (last) {
      for (let st = 8; st < 16; st++) hits.rim.push({ start: at(bar) + st * SAMPLES_PER_STEP, vel: 0.25 + (0.55 * (st - 8)) / 7, pan: st % 2 ? 0.2 : -0.1 });
      arpBar(bar, 16, 0.62);
    } else if (!first) arpBar(bar, 8, 0.55);
  });
  if (recovery.bars - breakBars >= 2) {
    notes.piano.push(...place(MOTIF, at(rebuildBar), 66, 0.5, SAMPLES_PER_BAR));
    cue(at(rebuildBar), 'motif', 'the motif finds the way back (over B major and G# minor)');
  }
  riser({ start: at(rebuildBar), end: recovery.endSample, kind: 'noise', vel: 0.55, label: 'rebuild riser' });
  riser({ start: at(recovery.endBar), end: recovery.endSample, kind: 'uplifter', vel: 0.36, midi: 61, label: 'rebuild uplifter' });
  riser({ start: at(recovery.endBar, 2), end: recovery.endSample, kind: 'reverse', vel: 0.45, label: 'reverse cymbal into the climax' });

  // ---- 8. Parallel lives: the climax, the motif an octave up, its sequence, its answer.
  impact(parallel.startSample, 'climax', 1, 'the climax');
  if (parallel.bars >= 6) impact(at(parallel.startBar + 4), 'crash', 0.75, 'second wave of the climax');
  padCut.push([parallel.startSample, 7500], [parallel.endSample, 8000]);
  pulseCut.push([parallel.startSample, 1500]);
  airLvl.push([parallel.startSample, 0.2]);
  groove(parallel, parallel.startBar, parallel.endBar, true, 1);
  eachBar(parallel, parallel.startBar, parallel.endBar, (bar, i) => {
    arpBar(bar, 16, 0.8);
    hatBar(bar, true, 1.05);
    shakerBar(bar, 1);
    pulseBar(bar, 0.6);
    steps(bar, [4, 12], (s) => hits.clap.push({ start: s, vel: hv(0.78, 0.04) }));
    hits.hat.push({ start: at(bar) + 14 * SAMPLES_PER_STEP, vel: 0.42, len: 0.16 });
    sparkle(bar, 0.06, 0.24);
    if (i === 0) cue(at(bar), 'drums-in', 'everything in');
  });
  const climaxPhrases: Phrase[] = [];
  for (let b = parallel.startBar, k = 0; b + 1 <= parallel.endBar; b += 2, k++) {
    const lastPair = b + 3 > parallel.endBar;
    climaxPhrases.push(lastPair && k > 0 ? ANSWER : k % 2 === 0 ? MOTIF : SEQUENCE);
  }
  climaxPhrases.forEach((p, k) => {
    const b = parallel.startBar + 2 * k;
    const lead = place(p, at(b), 78, 0.78, 3 * SAMPLES_PER_BEAT);
    notes.lead.push(...lead);
    notes.piano.push(...lead.map((n) => ({ ...n, midi: n.midi - 12, vel: n.vel * 0.62 })));
    notes.bell.push({ ...lead[0]!, midi: lead[0]!.midi + 12, vel: 0.22, pan: -0.3 });
  });
  cue(parallel.startSample, 'motif', 'motif an octave up (lead, piano below), then its sequence and its answer');
  riser({ start: at(parallel.endBar, 2), end: parallel.endSample, kind: 'reverse', vel: 0.28, label: 'breath into the end card' });

  // ---- 9. Proof and end card: drums out, the motif alone and spaced out, the last chord rings and fades.
  impact(end.startSample, 'end', 0.7, 'end card');
  cue(end.startSample, 'drums-out', 'drums out: the motif alone');
  padCut.push([end.startSample, 8000], [end.startSample + 0.6 * 48000, 2600], [end.endSample, 900]);
  airLvl.push([end.startSample, 0.35], [end.endSample - 3 * 48000, 0.5], [end.endSample, 0]);
  const finalChord = chords[chords.length - 1]!;
  const rit = place(RITARDANDO, end.startSample, 66, 0.45, end.endSample - (end.startSample + 8 * SAMPLES_PER_BEAT));
  // pedalled like a pianist would: notes of the final chord ring to the end, the others are damped when it arrives
  const finalPcs = finalChord.tones.map((t) => mod(finalChord.root + t, 12));
  for (const n of rit) {
    if (n.start >= end.endSample) continue; // a very short end card keeps only what fits
    const keep = finalPcs.includes(mod(n.midi, 12));
    notes.piano.push({ ...n, dur: keep ? end.endSample - n.start : Math.max(n.dur, finalChord.start - n.start) });
  }
  cue(end.startSample, 'motif', 'motif alone, spaced 2, 2.5, 3.5 beats apart');
  const chordStart = finalChord.start;
  const ring = end.endSample - chordStart;
  const top = rit[rit.length - 1]!.midi;
  const ringing = new Set(notes.piano.filter((n) => n.start < chordStart && n.start + n.dur >= end.endSample).map((n) => n.midi));
  for (const m of [finalChord.bass + 12, finalChord.bass + 19, ...finalChord.voicing.filter((m) => m < top - 2 && !ringing.has(m))]) {
    notes.piano.push({ start: chordStart, dur: ring, midi: m, vel: 0.3 });
  }
  notes.bell.push({ start: chordStart, dur: ring, midi: top + 12, vel: 0.2, pan: 0.25 });
  cue(chordStart, 'final-chord', `${finalChord.symbol} rings to the end`);
  const fade = { start: at(end.endBar - 1), end: grid.totalSamples - 2400 };
  cue(fade.start, 'fade-start', 'master fade begins');
  cue(fade.end, 'digital-silence', 'digital silence to the last sample');

  // ---- the silence: choke everything that starts before it.
  const chokeAll = (list: { start: number; choke?: number }[]): void => {
    for (const e of list) {
      if (e.start >= gap.start && e.start < gap.end) throw new Error(`event inside the silence at ${e.start}`);
      if (e.start < gap.start) e.choke = Math.min(e.choke ?? Number.POSITIVE_INFINITY, gap.start);
    }
  };
  for (const list of Object.values(notes)) chokeAll(list);
  for (const list of Object.values(hits)) chokeAll(list);
  chokeAll(risers);

  const sortByStart = <T extends { start: number }>(xs: T[]): void => {
    xs.sort((a, b) => a.start - b.start);
  };
  for (const list of Object.values(notes)) sortByStart(list);
  for (const list of Object.values(hits)) sortByStart(list);
  cues.sort((a, b) => a.sample - b.sample);

  return {
    grid,
    chords,
    notes,
    hits,
    risers,
    impacts,
    curves: { padCutoff: new Curve(padCut, true), padLevel: new Curve(padLvl), pulseCutoff: new Curve(pulseCut, true), air: new Curve(airLvl) },
    gaps,
    fade,
    cues,
  };
}
