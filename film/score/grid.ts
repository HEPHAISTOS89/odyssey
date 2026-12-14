/**
 * The bar grid of the Odyssey film score: the contract between picture and music (film/STORYBOARD.md).
 *
 * 120 BPM in 4/4, so one bar is exactly 2 s, 96 000 samples at 48 kHz and 120 frames at 60 fps; a beat is
 * 24 000 samples and a sixteenth 6 000, so every grid position is a whole sample.
 *
 * Sections are a table. Change a section's `bars` (whole bars) and re-render: every part of the score is written
 * relative to the section it lives in (its first bar, its last bars), never at an absolute time.
 */

export const SAMPLE_RATE = 48_000;
export const BPM = 120;
export const BEATS_PER_BAR = 4;
export const SAMPLES_PER_BEAT = (SAMPLE_RATE * 60) / BPM; // 24 000
export const SAMPLES_PER_BAR = SAMPLES_PER_BEAT * BEATS_PER_BAR; // 96 000
export const SAMPLES_PER_STEP = SAMPLES_PER_BEAT / 4; // a sixteenth: 6 000
export const FPS = 60;

export type SectionKey =
  | 'cold'
  | 'title'
  | 'descent'
  | 'city'
  | 'life'
  | 'decision'
  | 'recovery'
  | 'parallel'
  | 'end';

export interface SectionSpec {
  readonly key: SectionKey;
  readonly name: string;
  readonly bars: number;
  readonly music: string;
}

/** The storyboard, in order. Lengthen or shorten a section here by whole bars. */
export const SECTIONS: readonly SectionSpec[] = [
  { key: 'cold', name: 'Cold open', bars: 4, music: 'A single sustained note, felt more than heard. Air.' },
  { key: 'title', name: 'Title', bars: 6, music: 'A warm pad opens. A slow four-note motif states the theme once.' },
  {
    key: 'descent',
    name: 'Descent',
    bars: 6,
    music: 'Pulse enters, a riser builds through the last two bars, silence on the last half beat.',
  },
  {
    key: 'city',
    name: 'The city lives',
    bars: 8,
    music: 'Downbeat impact. Full groove: kick, sub, plucked arpeggio of the motif.',
  },
  { key: 'life', name: 'The life', bars: 8, music: 'Groove continues, one new layer every two bars.' },
  { key: 'decision', name: 'The decision', bars: 6, music: 'Arpeggio doubles in rate, harmony lifts a third.' },
  {
    key: 'recovery',
    name: 'Recovery',
    bars: 5,
    music: 'Break on the first bar: drums out, filtered pad, a low pulse. Rebuild from the third bar.',
  },
  { key: 'parallel', name: 'Parallel lives', bars: 6, music: 'Climax: everything in, the motif an octave up.' },
  {
    key: 'end',
    name: 'Proof and end card',
    bars: 5,
    music: 'Drums out. Motif alone, ritardando feel on the grid, last chord rings and fades to digital silence.',
  },
];

export interface Section extends SectionSpec {
  /** 1-based position in the film. */
  readonly index: number;
  /** First bar, 1-based. */
  readonly startBar: number;
  /** Last bar, inclusive. */
  readonly endBar: number;
  readonly startSample: number;
  /** Exclusive. */
  readonly endSample: number;
}

const ORDER: readonly SectionKey[] = ['cold', 'title', 'descent', 'city', 'life', 'decision', 'recovery', 'parallel', 'end'];

export class Grid {
  readonly sections: readonly Section[];
  readonly totalBars: number;
  readonly totalSamples: number;

  constructor(specs: readonly SectionSpec[] = SECTIONS) {
    if (specs.length !== ORDER.length || specs.some((s, i) => s.key !== ORDER[i])) {
      throw new Error(`sections must be, in order: ${ORDER.join(', ')}`);
    }
    let bar = 1;
    this.sections = specs.map((spec, i) => {
      if (!Number.isInteger(spec.bars) || spec.bars < 1) throw new Error(`${spec.key}: bars must be a whole number >= 1`);
      const startBar = bar;
      bar += spec.bars;
      return {
        ...spec,
        index: i + 1,
        startBar,
        endBar: bar - 1,
        startSample: (startBar - 1) * SAMPLES_PER_BAR,
        endSample: (bar - 1) * SAMPLES_PER_BAR,
      };
    });
    this.totalBars = bar - 1;
    this.totalSamples = this.totalBars * SAMPLES_PER_BAR;
  }

  /** Sample of a bar (1-based) plus a beat offset (0-based, on the sixteenth grid or finer). */
  at(bar: number, beat = 0): number {
    return Math.round((bar - 1) * SAMPLES_PER_BAR + beat * SAMPLES_PER_BEAT);
  }

  section(key: SectionKey): Section {
    const s = this.sections.find((x) => x.key === key);
    if (!s) throw new Error(`no section ${key}`);
    return s;
  }

  /** Section containing a sample. */
  sectionAt(sample: number): Section {
    for (const s of this.sections) if (sample < s.endSample) return s;
    return this.sections[this.sections.length - 1]!;
  }

  /** Bar (1-based) and beat (1-based, fractional) of a sample, for humans. */
  position(sample: number): { bar: number; beat: number } {
    const bar = Math.floor(sample / SAMPLES_PER_BAR) + 1;
    const beat = (sample - (bar - 1) * SAMPLES_PER_BAR) / SAMPLES_PER_BEAT + 1;
    return { bar, beat: Math.round(beat * 1e6) / 1e6 };
  }
}

export const seconds = (sample: number): number => sample / SAMPLE_RATE;
export const frame60 = (sample: number): number => (sample * FPS) / SAMPLE_RATE;
