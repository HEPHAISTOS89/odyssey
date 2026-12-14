import { crc32, deflateSync } from 'node:zlib'
import { PNG } from 'pngjs'

/** Truecolour PNG (diagnostics). */
export function encodeRGB(width: number, height: number, rgb: Uint8Array) {
  const png = new PNG({ width, height, colorType: 2, inputColorType: 2, inputHasAlpha: false })
  png.data = Buffer.from(rgb)
  return PNG.sync.write(png, { colorType: 2, inputColorType: 2, inputHasAlpha: false, deflateLevel: 9 })
}

/** Indexed-colour PNG (colour type 3) after deterministic median-cut quantisation to ≤ `colors` entries.
 * A palette image is a third the size of truecolour for the same land-cover picture. */
export function encodeIndexed(width: number, height: number, rgb: Uint8Array, colors = 256) {
  const { palette, index } = quantize(rgb, colors)
  const raw = Buffer.alloc((width + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width + 1)] = 0
    for (let x = 0; x < width; x++) raw[y * (width + 1) + 1 + x] = index[y * width + x]
  }
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8)
    head.writeUInt32BE(data.length, 0)
    head.write(type, 4, 'ascii')
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0)
    return Buffer.concat([head, data, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 3, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('PLTE', Buffer.from(palette)),
    chunk('IDAT', deflateSync(raw, { level: 9, memLevel: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Median cut over a 5-bit-per-channel histogram, splitting the box with the largest weighted range. */
export function quantize(rgb: Uint8Array, colors: number) {
  const key = (i: number) => ((rgb[i] >> 3) << 10) | ((rgb[i + 1] >> 3) << 5) | (rgb[i + 2] >> 3)
  const hist = new Uint32Array(32768)
  for (let i = 0; i < rgb.length; i += 3) hist[key(i)]++
  const present: number[] = []
  for (let k = 0; k < hist.length; k++) if (hist[k]) present.push(k)
  const channel = (k: number, c: number) => (k >> (10 - 5 * c)) & 31
  type Box = { keys: number[]; score: number; axis: number }
  const measure = (keys: number[]): Box => {
    let best = -1,
      axis = 0,
      weight = 0
    for (const k of keys) weight += hist[k]
    for (let c = 0; c < 3; c++) {
      let lo = 31,
        hi = 0
      for (const k of keys) (lo = Math.min(lo, channel(k, c))), (hi = Math.max(hi, channel(k, c)))
      if (hi - lo > best) (best = hi - lo), (axis = c)
    }
    return { keys, score: keys.length > 1 ? best * Math.sqrt(weight) : -1, axis }
  }
  const boxes: Box[] = [measure(present)]
  while (boxes.length < colors) {
    let pick = 0
    for (let b = 1; b < boxes.length; b++) if (boxes[b].score > boxes[pick].score) pick = b
    const box = boxes[pick]
    if (box.score <= 0) break
    const sorted = box.keys.slice().sort((p, q) => channel(p, box.axis) - channel(q, box.axis) || p - q)
    let total = 0
    for (const k of sorted) total += hist[k]
    let acc = 0,
      cut = 1
    for (; cut < sorted.length - 1; cut++) if ((acc += hist[sorted[cut - 1]]) * 2 >= total) break
    boxes.splice(pick, 1, measure(sorted.slice(0, cut)), measure(sorted.slice(cut)))
  }
  const sums = boxes.map(() => [0, 0, 0, 0])
  const boxOf = new Int32Array(32768).fill(-1)
  boxes.forEach((b, i) => b.keys.forEach((k) => (boxOf[k] = i)))
  for (let i = 0; i < rgb.length; i += 3) {
    const s = sums[boxOf[key(i)]]
    s[0] += rgb[i]
    s[1] += rgb[i + 1]
    s[2] += rgb[i + 2]
    s[3]++
  }
  const palette = new Uint8Array(boxes.length * 3)
  sums.forEach((s, i) => palette.set([0, 1, 2].map((c) => Math.round(s[c] / s[3])), i * 3))
  const nearest = new Int16Array(32768).fill(-1)
  const index = new Uint8Array(rgb.length / 3)
  for (let i = 0, p = 0; i < rgb.length; i += 3, p++) {
    const k = key(i)
    if (nearest[k] < 0) {
      const r = (channel(k, 0) << 3) | 4,
        g = (channel(k, 1) << 3) | 4,
        b = (channel(k, 2) << 3) | 4
      let best = Infinity
      for (let e = 0; e < boxes.length; e++) {
        const d = (palette[e * 3] - r) ** 2 + (palette[e * 3 + 1] - g) ** 2 + (palette[e * 3 + 2] - b) ** 2
        if (d < best) (best = d), (nearest[k] = e)
      }
    }
    index[p] = nearest[k]
  }
  return { palette, index }
}

export function decodePNG(bytes: Uint8Array) {
  return PNG.sync.read(Buffer.from(bytes))
}
