/** Minimal RIFF/WAVE PCM writer and reader. 24-bit output is rounded, not dithered: deterministic, and exact zeros stay zero. */
import { readFileSync } from 'node:fs';

export function encodeWav24(channels: readonly ArrayLike<number>[], sampleRate: number): Buffer {
  const nCh = channels.length;
  const n = channels[0]!.length;
  const blockAlign = nCh * 3;
  const dataBytes = n * blockAlign;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(nCh, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * blockAlign, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(24, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nCh; c++) {
      const x = channels[c]![i]!;
      if (!Number.isFinite(x)) throw new Error(`non-finite sample ${x} at ${i} (channel ${c})`);
      let v = Math.round(x * 8388608);
      if (v > 8388607) v = 8388607;
      else if (v < -8388608) v = -8388608;
      buf[o] = v & 255;
      buf[o + 1] = (v >> 8) & 255;
      buf[o + 2] = (v >> 16) & 255;
      o += 3;
    }
  }
  return buf;
}

export interface WavData {
  sampleRate: number;
  bitsPerSample: number;
  format: number;
  channels: Float32Array[];
}

/** Reads PCM 16/24/32-bit integer or 32-bit float WAV files (any chunk order). */
export function readWav(path: string): WavData {
  return parseWav(readFileSync(path), path);
}

export function parseWav(b: Buffer, path = 'buffer'): WavData {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${path}: not a WAV file`);
  let o = 12;
  let fmt: { format: number; nCh: number; sampleRate: number; bits: number } | undefined;
  while (o + 8 <= b.length) {
    const id = b.toString('ascii', o, o + 4);
    const size = b.readUInt32LE(o + 4);
    const body = o + 8;
    if (id === 'fmt ') {
      let format = b.readUInt16LE(body);
      if (format === 0xfffe) format = b.readUInt16LE(body + 24);
      fmt = { format, nCh: b.readUInt16LE(body + 2), sampleRate: b.readUInt32LE(body + 4), bits: b.readUInt16LE(body + 14) };
    } else if (id === 'data') {
      if (!fmt) throw new Error(`${path}: data before fmt`);
      const bytes = fmt.bits / 8;
      const n = Math.floor(size / (bytes * fmt.nCh));
      const channels = Array.from({ length: fmt.nCh }, () => new Float32Array(n));
      let p = body;
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < fmt.nCh; c++) {
          let v: number;
          if (fmt.format === 3) v = b.readFloatLE(p);
          else if (fmt.bits === 16) v = b.readInt16LE(p) / 32768;
          else if (fmt.bits === 24) v = b.readIntLE(p, 3) / 8388608;
          else v = b.readInt32LE(p) / 2147483648;
          channels[c]![i] = v;
          p += bytes;
        }
      }
      return { sampleRate: fmt.sampleRate, bitsPerSample: fmt.bits, format: fmt.format, channels };
    }
    o = body + size + (size & 1);
  }
  throw new Error(`${path}: no data chunk`);
}
