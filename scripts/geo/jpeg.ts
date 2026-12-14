/** Baseline JPEG (JFIF) codec in plain TypeScript: no dependency, deterministic bytes for a given input.
 * The encoder writes 4:2:0 YCbCr with the ITU-T T.81 Annex K tables scaled by quality (libjpeg convention);
 * the decoder reads baseline sequential files (any sampling factors, restart intervals), which covers what the
 * encoder writes and what ArcGIS image services return. */

const ZIGZAG = new Uint8Array([
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55,
  62, 63,
])
const LUMA_Q = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87,
  80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92,
  95, 98, 112, 100, 103, 99,
]
const CHROMA_Q = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99,
  99, 99, ...Array(32).fill(99),
]
const AC_LUMA_VALUES = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32,
  0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16,
  0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45,
  0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94,
  0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
  0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8,
  0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
]
const AC_CHROMA_VALUES = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81,
  0x08, 0x14, 0x42, 0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34,
  0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44,
  0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68,
  0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92,
  0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
  0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6,
  0xd7, 0xd8, 0xd9, 0xda, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
]
interface Spec {
  bits: number[]
  values: number[]
}
const DC_LUMA: Spec = { bits: [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
const DC_CHROMA: Spec = { bits: [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
const AC_LUMA: Spec = { bits: [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d], values: AC_LUMA_VALUES }
const AC_CHROMA: Spec = { bits: [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77], values: AC_CHROMA_VALUES }

/** Canonical Huffman codes: [code, length] by symbol. */
function codes(spec: Spec) {
  const table: [number, number][] = []
  let code = 0,
    k = 0
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < spec.bits[len - 1]; i++) table[spec.values[k++]] = [code++, len]
    code <<= 1
  }
  return table
}

/** Quantisation table in natural order for a quality 1…100 (libjpeg scaling). */
export function quantTable(base: number[], quality: number) {
  const q = Math.min(100, Math.max(1, Math.round(quality)))
  const scale = q < 50 ? 5000 / q : 200 - 2 * q
  return base.map((v) => Math.min(255, Math.max(1, Math.floor((v * scale + 50) / 100))))
}

// cos((2x+1)uπ/16)·C(u)/2, row u, column x
const DCT = new Float64Array(64)
for (let u = 0; u < 8; u++)
  for (let x = 0; x < 8; x++) DCT[u * 8 + x] = (u === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * x + 1) * u * Math.PI) / 16)

const tmp = new Float64Array(64)
/** Forward 8×8 DCT-II (orthonormal), in place. */
function fdct(b: Float64Array) {
  for (let y = 0; y < 8; y++)
    for (let u = 0; u < 8; u++) {
      let s = 0
      for (let x = 0; x < 8; x++) s += DCT[u * 8 + x] * b[y * 8 + x]
      tmp[y * 8 + u] = s
    }
  for (let u = 0; u < 8; u++)
    for (let v = 0; v < 8; v++) {
      let s = 0
      for (let y = 0; y < 8; y++) s += DCT[v * 8 + y] * tmp[y * 8 + u]
      b[v * 8 + u] = s
    }
}
/** Inverse of `fdct`, in place. */
function idct(b: Float64Array) {
  for (let v = 0; v < 8; v++)
    for (let x = 0; x < 8; x++) {
      let s = 0
      for (let u = 0; u < 8; u++) s += DCT[u * 8 + x] * b[v * 8 + u]
      tmp[v * 8 + x] = s
    }
  for (let x = 0; x < 8; x++)
    for (let y = 0; y < 8; y++) {
      let s = 0
      for (let v = 0; v < 8; v++) s += DCT[v * 8 + y] * tmp[v * 8 + x]
      b[y * 8 + x] = s
    }
}

class Bits {
  buf = new Uint8Array(1 << 20)
  len = 0
  private acc = 0
  private n = 0
  byte(v: number) {
    if (this.len >= this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2)
      next.set(this.buf)
      this.buf = next
    }
    this.buf[this.len++] = v
  }
  bytes(list: ArrayLike<number>) {
    for (let i = 0; i < list.length; i++) this.byte(list[i])
  }
  word(v: number) {
    this.byte(v >> 8)
    this.byte(v & 255)
  }
  put(code: number, length: number) {
    this.acc = (this.acc << length) | (code & ((1 << length) - 1))
    this.n += length
    while (this.n >= 8) {
      const b = (this.acc >> (this.n - 8)) & 255
      this.byte(b)
      if (b === 0xff) this.byte(0)
      this.n -= 8
    }
    this.acc &= (1 << this.n) - 1
  }
  flush() {
    if (this.n > 0) this.put(0x7f, 8 - this.n)
  }
}

/** Encode `rgb` (3 bytes per pixel, row-major, row 0 at the top) as a baseline 4:2:0 JFIF. */
export function encodeJpeg(width: number, height: number, rgb: Uint8Array, quality = 75) {
  const qy = quantTable(LUMA_Q, quality),
    qc = quantTable(CHROMA_Q, quality)
  const out = new Bits()
  out.word(0xffd8)
  out.word(0xffe0)
  out.word(16)
  out.bytes([0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0])
  for (const [id, q] of [
    [0, qy],
    [1, qc],
  ] as [number, number[]][]) {
    out.word(0xffdb)
    out.word(67)
    out.byte(id)
    for (let k = 0; k < 64; k++) out.byte(q[ZIGZAG[k]])
  }
  out.word(0xffc0)
  out.word(17)
  out.byte(8)
  out.word(height)
  out.word(width)
  out.bytes([3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1])
  for (const [cls, spec] of [
    [0x00, DC_LUMA],
    [0x10, AC_LUMA],
    [0x01, DC_CHROMA],
    [0x11, AC_CHROMA],
  ] as [number, Spec][]) {
    out.word(0xffc4)
    out.word(3 + 16 + spec.values.length)
    out.byte(cls)
    out.bytes(spec.bits)
    out.bytes(spec.values)
  }
  out.word(0xffda)
  out.word(12)
  out.bytes([3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0])

  const dcY = codes(DC_LUMA),
    acY = codes(AC_LUMA),
    dcC = codes(DC_CHROMA),
    acC = codes(AC_CHROMA)
  const block = new Float64Array(64)
  const q = new Int32Array(64)
  const pred = [0, 0, 0]
  const category = (v: number) => {
    let a = Math.abs(v),
      n = 0
    while (a) (a >>= 1), n++
    return n
  }
  const emit = (comp: number, table: number[], dc: [number, number][], ac: [number, number][]) => {
    fdct(block)
    for (let k = 0; k < 64; k++) {
      const i = ZIGZAG[k]
      q[k] = Math.round(block[i] / table[i])
    }
    const diff = q[0] - pred[comp]
    pred[comp] = q[0]
    let c = category(diff)
    out.put(dc[c][0], dc[c][1])
    if (c) out.put(diff < 0 ? diff + (1 << c) - 1 : diff, c)
    let run = 0
    for (let k = 1; k < 64; k++) {
      const v = q[k]
      if (!v) {
        run++
        continue
      }
      while (run > 15) {
        out.put(ac[0xf0][0], ac[0xf0][1])
        run -= 16
      }
      c = category(v)
      const sym = (run << 4) | c
      out.put(ac[sym][0], ac[sym][1])
      out.put(v < 0 ? v + (1 << c) - 1 : v, c)
      run = 0
    }
    if (run) out.put(ac[0][0], ac[0][1])
  }
  const px = (x: number, y: number) => (Math.min(height - 1, y) * width + Math.min(width - 1, x)) * 3
  const Y = (i: number) => 0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2]
  const Cb = (i: number) => -0.168736 * rgb[i] - 0.331264 * rgb[i + 1] + 0.5 * rgb[i + 2]
  const Cr = (i: number) => 0.5 * rgb[i] - 0.418688 * rgb[i + 1] - 0.081312 * rgb[i + 2]
  for (let my = 0; my < height; my += 16)
    for (let mx = 0; mx < width; mx += 16) {
      for (const [ox, oy] of [
        [0, 0],
        [8, 0],
        [0, 8],
        [8, 8],
      ]) {
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) block[y * 8 + x] = Y(px(mx + ox + x, my + oy + y)) - 128
        emit(0, qy, dcY, acY)
      }
      for (const [comp, f] of [
        [1, Cb],
        [2, Cr],
      ] as [number, (i: number) => number][]) {
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const sx = mx + x * 2,
              sy = my + y * 2
            block[y * 8 + x] = (f(px(sx, sy)) + f(px(sx + 1, sy)) + f(px(sx, sy + 1)) + f(px(sx + 1, sy + 1))) / 4
          }
        emit(comp, qc, dcC, acC)
      }
    }
  out.flush()
  out.word(0xffd9)
  return out.buf.slice(0, out.len)
}

/** Decode a baseline sequential JPEG to RGB (3 bytes per pixel). Throws on progressive or arithmetic files. */
export function decodeJpeg(data: Uint8Array) {
  let p = 2
  if (data[0] !== 0xff || data[1] !== 0xd8) throw Error('Not a JPEG')
  const quant: number[][] = []
  const huff = new Map<number, { lookup: Map<number, number>[] }>()
  let width = 0,
    height = 0,
    restart = 0
  let comps: { id: number; h: number; v: number; tq: number; td: number; ta: number; data: Float64Array; w: number; hgt: number }[] = []
  const word = (i: number) => (data[i] << 8) | data[i + 1]
  for (;;) {
    if (data[p] !== 0xff) throw Error('Bad marker at ' + p)
    const m = data[p + 1]
    p += 2
    if (m === 0xd9) break
    const len = word(p)
    const seg = p + 2
    if (m === 0xdb) {
      let s = seg
      while (s < p + len) {
        const pq = data[s] >> 4,
          id = data[s] & 15
        s++
        const t: number[] = []
        for (let k = 0; k < 64; k++) t[ZIGZAG[k]] = pq ? word(s + k * 2) : data[s + k]
        s += pq ? 128 : 64
        quant[id] = t
      }
    } else if (m === 0xc0 || m === 0xc1) {
      height = word(seg + 1)
      width = word(seg + 3)
      const n = data[seg + 5]
      comps = []
      for (let i = 0; i < n; i++) {
        const b = seg + 6 + i * 3
        comps.push({ id: data[b], h: data[b + 1] >> 4, v: data[b + 1] & 15, tq: data[b + 2], td: 0, ta: 0, data: new Float64Array(0), w: 0, hgt: 0 })
      }
    } else if (m === 0xc2 || m === 0xc3 || (m >= 0xc5 && m <= 0xcf && m !== 0xc8 && m !== 0xcc)) {
      throw Error('Unsupported JPEG process 0x' + m.toString(16))
    } else if (m === 0xc4) {
      let s = seg
      while (s < p + len) {
        const cls = data[s]
        const bits = Array.from(data.subarray(s + 1, s + 17))
        const count = bits.reduce((a, b) => a + b, 0)
        const values = Array.from(data.subarray(s + 17, s + 17 + count))
        const lookup: Map<number, number>[] = Array.from({ length: 17 }, () => new Map())
        codes({ bits, values }).forEach((c, sym) => c && lookup[c[1]].set(c[0], sym))
        huff.set(cls, { lookup })
        s += 17 + count
      }
    } else if (m === 0xdd) {
      restart = word(seg)
    } else if (m === 0xda) {
      const ns = data[seg]
      for (let i = 0; i < ns; i++) {
        const c = comps.find((x) => x.id === data[seg + 1 + i * 2])!
        c.td = data[seg + 2 + i * 2] >> 4
        c.ta = data[seg + 2 + i * 2] & 15
      }
      p = p + len
      p = scan(p)
      continue
    }
    p += len
  }
  function scan(start: number) {
    const hmax = Math.max(...comps.map((c) => c.h)),
      vmax = Math.max(...comps.map((c) => c.v))
    const mcux = Math.ceil(width / (8 * hmax)),
      mcuy = Math.ceil(height / (8 * vmax))
    for (const c of comps) {
      c.w = mcux * c.h * 8
      c.hgt = mcuy * c.v * 8
      c.data = new Float64Array(c.w * c.hgt)
    }
    let pos = start,
      acc = 0,
      n = 0
    const bit = () => {
      if (!n) {
        let b = data[pos++]
        if (b === 0xff) {
          const next = data[pos]
          if (next === 0) pos++
          else if (next >= 0xd0 && next <= 0xd7) b = 0
          else b = 0
        }
        acc = b
        n = 8
      }
      n--
      return (acc >> n) & 1
    }
    const receive = (len: number) => {
      let v = 0
      for (let i = 0; i < len; i++) v = (v << 1) | bit()
      return v
    }
    const extend = (v: number, len: number) => (len && v < 1 << (len - 1) ? v - (1 << len) + 1 : v)
    const decodeSym = (t: { lookup: Map<number, number>[] }) => {
      let code = 0
      for (let len = 1; len <= 16; len++) {
        code = (code << 1) | bit()
        const s = t.lookup[len].get(code)
        if (s !== undefined) return s
      }
      throw Error('Bad Huffman code')
    }
    const pred = comps.map(() => 0)
    const block = new Float64Array(64)
    let mcu = 0
    for (let my = 0; my < mcuy; my++)
      for (let mx = 0; mx < mcux; mx++) {
        if (restart && mcu && mcu % restart === 0) {
          n = 0
          while (pos < data.length - 1 && !(data[pos] === 0xff && data[pos + 1] >= 0xd0 && data[pos + 1] <= 0xd7)) pos++
          pos += 2
          pred.fill(0)
        }
        mcu++
        comps.forEach((c, ci) => {
          const q = quant[c.tq]
          for (let by = 0; by < c.v; by++)
            for (let bx = 0; bx < c.h; bx++) {
              block.fill(0)
              const t = decodeSym(huff.get(c.td)!)
              pred[ci] += t ? extend(receive(t), t) : 0
              block[0] = pred[ci] * q[0]
              for (let k = 1; k < 64; ) {
                const rs = decodeSym(huff.get(0x10 | c.ta)!)
                const r = rs >> 4,
                  s = rs & 15
                if (!s) {
                  if (r !== 15) break
                  k += 16
                  continue
                }
                k += r
                const z = ZIGZAG[k]
                block[z] = extend(receive(s), s) * q[z]
                k++
              }
              idct(block)
              const x0 = (mx * c.h + bx) * 8,
                y0 = (my * c.v + by) * 8
              for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) c.data[(y0 + y) * c.w + x0 + x] = block[y * 8 + x] + 128
            }
        })
      }
    // skip to the next marker
    while (pos < data.length - 1 && !(data[pos] === 0xff && data[pos + 1] !== 0 && !(data[pos + 1] >= 0xd0 && data[pos + 1] <= 0xd7))) pos++
    return pos
  }
  const hmax = Math.max(...comps.map((c) => c.h)),
    vmax = Math.max(...comps.map((c) => c.v))
  const rgb = new Uint8Array(width * height * 3)
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v))
  const sample = (c: (typeof comps)[0], x: number, y: number) =>
    c.data[Math.floor((y * c.v) / vmax) * c.w + Math.floor((x * c.h) / hmax)]
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 3
      if (comps.length === 1) {
        rgb[o] = rgb[o + 1] = rgb[o + 2] = clamp(sample(comps[0], x, y))
        continue
      }
      const Y = sample(comps[0], x, y),
        cb = sample(comps[1], x, y) - 128,
        cr = sample(comps[2], x, y) - 128
      rgb[o] = clamp(Y + 1.402 * cr)
      rgb[o + 1] = clamp(Y - 0.344136 * cb - 0.714136 * cr)
      rgb[o + 2] = clamp(Y + 1.772 * cb)
    }
  return { width, height, rgb }
}
