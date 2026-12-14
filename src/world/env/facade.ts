import * as T from 'three'
import type { Footprint } from './buildings'
import { BRICK, CONCRETE, GLASS, HOUSE, STONE } from './profile'

/** Facade classes (the material a wall is built of); the GLSL in facadeShader.ts switches on these. */
export const CURTAIN = 0,
  BRICKWORK = 1,
  PRECAST = 2,
  ASHLAR = 3,
  SIDING = 4,
  STUCCO = 5,
  PANEL = 6
/** Ground-floor treatments. */
export const PLAIN = 0,
  SHOPS = 1,
  LOBBY = 2,
  STOOP = 3

/** Texels per building in the facade data texture, buildings per texture row. */
export const TEXELS = 6,
  PER_ROW = 512

/** Everything the facade shader needs to know about one building, decided once on the CPU. */
export interface Facade {
  cls: number
  /** Ground-floor treatment and its height above the pavement (m). */
  ground: number
  G: number
  /** Storefront bay width (m), exact in float32 so the CPU and the shader cut the same bays. */
  bay: number
  /** Height of the first upper floor's base above the footprint base (m). */
  datum: number
  wall: [number, number, number]
  trim: [number, number, number]
  glass: [number, number, number]
  /** Glass specular reflectance at normal incidence (0.04 clear float glass, up to ~0.3 for mirror coatings). */
  reflect: number
  dirt: number
  floorH: number
  colW: number
  /** Window width and height as shares of the bay and the storey. */
  wf: number
  hf: number
  /** Window reveal depth (m), mullion pattern, occupancy code, crown band height (m). */
  depth: number
  mullion: number
  occupancy: number
  crown: number
  /** Frame colour index into the shader's palette. */
  frame: number
}

const lin = (hex: number): [number, number, number] => {
  const c = new T.Color(hex)
  return [c.r, c.g, c.b]
}
const pal = (hexes: number[]) => hexes.map(lin)

/** Integer hash shared bit-for-bit with the shader (PCG output permutation). */
export function pcg(v: number) {
  const s = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0
  const w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0
  return ((w >>> 22) ^ w) >>> 0
}
export const unit = (v: number) => pcg(v) / 4294967296

/** Storefront bay kinds; must match `fcBayKind` in the shader. */
export const SHOP = 0,
  AWNING = 1,
  DOOR = 2,
  BLANK = 3
export function bayKind(bid: number, seg: number, bay: number) {
  const r = pcg((bid * 131 + seg * 17 + bay) >>> 0) % 100
  return r < 46 ? SHOP : r < 72 ? AWNING : r < 86 ? DOOR : BLANK
}

// palettes, sRGB as a surveyor would pick them from photographs
const RED_BRICK = pal([0x9a4a35, 0x8a4030, 0xa45238, 0x7e3a2c, 0xab5a40, 0x934a37])
const BROWN_BRICK = pal([0x6e4836, 0x7b543f, 0x5f3e30, 0x6a4433])
const BUFF_BRICK = pal([0xb89a6e, 0xa88a62, 0xc4a77d, 0x9f8360])
const DARK_BRICK = pal([0x3e2a24, 0x4a3028, 0x352620])
const PAINTED_BRICK = pal([0xd8d4cc, 0xb9b6ae, 0x2c2c2e, 0x6d7470])
const WHITE_BRICK = pal([0xcfc8bb, 0xd9d2c4, 0xc2bba9])
const LIMESTONE = pal([0xc9bea5, 0xbfb49a, 0xd4cbb4, 0xb3a68a, 0xcfc4ac])
const GRANITE = pal([0x8d8a86, 0x9e8a80, 0x7b5a4e, 0x6e6c69])
const BROWNSTONE = pal([0x6b4a3a, 0x5a3e31, 0x75533f])
const TERRACOTTA = pal([0xdcd2bd, 0xcdbfa6, 0xb9a58a])
const CONCRETE_C = pal([0xa7a59f, 0xb9b6ae, 0x8f8d88, 0xc4c0b6, 0x9a968d, 0xaea89c])
const STUCCO_WARM = pal([0xd2c2a4, 0xc8b48f, 0xe0d6c2, 0xcdb99a, 0xbfa27c])
const STUCCO_PASTEL = pal([0xe9e4da, 0xd9cfc0, 0xc8d3d6, 0xe3d2b4, 0xd8b9a8, 0xc9cfb2, 0xe6e1d3])
const STUCCO_GREY = pal([0xb8b6b0, 0xc9c6bd, 0x9fa09c])
const CRAFTSMAN = pal([0x5d6a5e, 0x4b5a66, 0x7a7466, 0x3d4447, 0xc9c4b8, 0x8e3b2e, 0xa39a7d, 0x6b5b4b, 0xe0ddd2])
const VICTORIAN = pal([0xe2d5b8, 0xc5d1d3, 0xd9b8b0, 0xb9c4a6, 0xe8e2d4, 0x9fb3c2, 0xd8c48f])
const PANEL_C = pal([0x6f7275, 0xa3a5a6, 0x3c3f42, 0x8b8e8f, 0x5a5f61, 0xc2c3c1])
const PANEL_ACCENT = pal([0x8a4b2f, 0x4f7270, 0xc49b3d, 0x8b6544, 0x2f3b4a, 0xb5512f])
const WHITE_TRIM = pal([0xe8e5dc, 0xf1eee6, 0xdcd8cc])
const STONE_TRIM = pal([0xc9c0aa, 0xb7ad97, 0xd6cdb8])
/** Glass: transmission tint and specular colour (the coating), with outside reflectance at normal incidence as
 * glazing makers quote it: about 0.1 for coated low-e units, 0.25 to 0.45 for reflective coatings. */
const GLASS_C: { tint: number; refl: number }[] = [
  { tint: 0x8c999c, refl: 0.13 }, // clear low-e, grey-green
  { tint: 0x5f8a93, refl: 0.19 }, // blue-green
  { tint: 0x3f5f80, refl: 0.32 }, // reflective blue
  { tint: 0x40705a, refl: 0.3 }, // reflective green
  { tint: 0x8a6c3e, refl: 0.34 }, // reflective gold / bronze
  { tint: 0x2e3236, refl: 0.18 }, // dark grey (Miesian)
  { tint: 0x9aa4ad, refl: 0.42 }, // silver mirror
  { tint: 0x6d8796, refl: 0.16 }, // light blue
]

interface CityStyle {
  /** Glass weights, by index into GLASS_C. */
  glass: number[]
  brick: [number[][], number][]
  house: (r: number) => number
  midConcrete: (r: number, h: number) => number
  midGlass: (r: number, h: number) => number
  /** Share of mid-rise brick and stone with shops at street level. */
  shops: number
  /** Night occupancy multiplier (Manhattan towers stay lit). */
  life: number
  stone: number[][][]
}
const GENERIC: CityStyle = {
  glass: [3, 3, 1, 1, 0, 1, 1, 2],
  brick: [
    [RED_BRICK, 4],
    [BROWN_BRICK, 2],
    [BUFF_BRICK, 1.5],
    [PAINTED_BRICK, 0.8],
    [DARK_BRICK, 0.6],
  ],
  house: (r) => (r < 0.75 ? SIDING : r < 0.9 ? BRICKWORK : STUCCO),
  midConcrete: (r) => (r < 0.6 ? PRECAST : r < 0.8 ? PANEL : STUCCO),
  midGlass: (r) => (r < 0.6 ? CURTAIN : PANEL),
  shops: 0.6,
  life: 1,
  stone: [LIMESTONE, LIMESTONE, GRANITE, TERRACOTTA],
}
const STYLES: Record<string, Partial<CityStyle>> = {
  seattle: {
    glass: [3, 5, 1, 0.5, 0, 1, 1, 3],
    brick: [
      [RED_BRICK, 4],
      [BROWN_BRICK, 3],
      [BUFF_BRICK, 1.2],
      [PAINTED_BRICK, 0.6],
    ],
    house: (r) => (r < 0.86 ? SIDING : r < 0.95 ? BRICKWORK : STUCCO),
    // South Lake Union and Capitol Hill: fibre-cement and metal-panel five-over-ones among the concrete
    midConcrete: (r, h) => (h < 30 && r < 0.5 ? PANEL : r < 0.85 ? PRECAST : STUCCO),
    midGlass: (r) => (r < 0.45 ? CURTAIN : PANEL),
    shops: 0.55,
  },
  dallas: {
    glass: [1, 1, 5, 3, 3, 1, 3, 1],
    brick: [
      [RED_BRICK, 5],
      [BROWN_BRICK, 1],
      [BUFF_BRICK, 2],
      [PAINTED_BRICK, 1],
    ],
    house: (r) => (r < 0.55 ? BRICKWORK : r < 0.85 ? SIDING : STUCCO),
    midConcrete: (r, h) => (h < 22 && r < 0.4 ? STUCCO : r < 0.85 ? PRECAST : PANEL),
    midGlass: (r) => (r < 0.75 ? CURTAIN : PANEL),
    shops: 0.45,
    stone: [GRANITE, GRANITE, LIMESTONE, TERRACOTTA],
  },
  nyc: {
    glass: [2, 2, 1, 0.5, 0.5, 3, 1, 2],
    brick: [
      [RED_BRICK, 4],
      [BROWN_BRICK, 3],
      [BUFF_BRICK, 1.5],
      [WHITE_BRICK, 1.5],
      [DARK_BRICK, 1],
      [PAINTED_BRICK, 0.4],
    ],
    house: (r) => (r < 0.8 ? BRICKWORK : ASHLAR),
    midConcrete: (r) => (r < 0.55 ? PRECAST : r < 0.85 ? BRICKWORK : PANEL),
    midGlass: (r) => (r < 0.75 ? CURTAIN : PANEL),
    shops: 0.82,
    life: 1.45,
    stone: [LIMESTONE, LIMESTONE, BROWNSTONE, GRANITE, TERRACOTTA],
  },
  chicago: {
    glass: [2, 1, 1, 0.5, 0.5, 4, 1, 1],
    brick: [
      [BUFF_BRICK, 3],
      [RED_BRICK, 3],
      [BROWN_BRICK, 2.5],
      [DARK_BRICK, 1],
    ],
    house: (r) => (r < 0.55 ? BRICKWORK : SIDING),
    shops: 0.65,
    life: 1.2,
    stone: [TERRACOTTA, LIMESTONE, LIMESTONE, GRANITE],
  },
  sf: {
    glass: [3, 2, 1, 0.5, 0.5, 1, 1, 2],
    house: (r) => (r < 0.55 ? STUCCO : SIDING),
    midConcrete: (r) => (r < 0.45 ? STUCCO : r < 0.85 ? PRECAST : PANEL),
    shops: 0.65,
  },
}

/** Per-building facade decisions for one city; `random` streams are keyed on the building id so a building keeps
 * its look whichever buildings around it are dropped (compact views, edge thinning). */
export function facade(f: Footprint, bid: number, city: string): Facade {
  const st: CityStyle = { ...GENERIC, ...(STYLES[city] ?? {}) }
  let k = 0
  const r = () => unit((bid * 97 + k++ * 7919 + 13) >>> 0)
  const pick = <V>(list: V[]) => list[Math.floor(r() * list.length) % list.length]
  const weighted = (w: number[]) => {
    const total = w.reduce((a, b) => a + b, 0)
    let x = r() * total
    for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0) return i
    return w.length - 1
  }
  const jitter = (c: [number, number, number], amount = 0.08): [number, number, number] => {
    const s = 1 - amount + r() * amount * 2
    return [c[0] * s * (0.97 + r() * 0.06), c[1] * s * (0.97 + r() * 0.06), c[2] * s * (0.97 + r() * 0.06)]
  }
  const h = f.h,
    family = f.type
  let cls: number
  if (family === GLASS) cls = h > 36 ? CURTAIN : st.midGlass(r(), h)
  else if (family === BRICK) cls = BRICKWORK
  else if (family === STONE) cls = ASHLAR
  else if (family === CONCRETE) cls = st.midConcrete(r(), h)
  else cls = h <= 12 ? st.house(r()) : st.midConcrete(r(), h)
  if (family === HOUSE && cls === ASHLAR && h > 14) cls = BRICKWORK
  const brick = () => {
    const set = st.brick[weighted(st.brick.map((b) => b[1]))][0]
    return jitter(pick(set) as [number, number, number], 0.1)
  }
  const out: Facade = {
    cls,
    ground: PLAIN,
    G: 0,
    bay: 5,
    datum: Math.max(0, (f.datum ?? f.base + 0.4) - f.base),
    wall: [0.3, 0.3, 0.3],
    trim: lin(0xbdb6a6),
    glass: lin(0x8c999c),
    reflect: 0.05,
    dirt: 0.3,
    floorH: 3.3,
    colW: 2.5,
    wf: 0.5,
    hf: 0.55,
    depth: 0.18,
    mullion: 0,
    occupancy: st.life,
    crown: 0.6,
    frame: 0,
  }
  const g = GLASS_C[weighted(st.glass)]
  out.glass = lin(g.tint)
  out.reflect = g.refl
  const office = (p: number) => (out.occupancy = (r() < p ? 10 : 0) + st.life)
  switch (cls) {
    case CURTAIN: {
      const residential = h < 160 && r() < 0.35
      out.wall = lin(pick([0xa8abad, 0x2b2621, 0x18191a, 0x7f8486, 0xb6a98f, 0x4a4f53]))
      out.frame = 0
      out.floorH = residential ? 3.1 + r() * 0.2 : 3.85 + r() * 0.35
      out.colW = 1.35 + r() * 0.45
      out.wf = 1
      // vision glass share of the storey: floor-to-ceiling for flats, a spandrel band for offices
      out.hf = residential ? 0.84 + r() * 0.06 : 0.6 + r() * 0.14
      out.depth = 0.03
      out.mullion = r() < 0.25 ? 2 : r() < 0.5 ? 1 : 0
      out.dirt = 0.05 + r() * 0.15
      out.crown = 0.35 + r() * 0.5
      out.trim = jitter(out.wall, 0.05)
      office(residential ? 0 : 0.95)
      if (residential) {
        out.glass = lin(pick([0x8c999c, 0x5f8a93, 0x6d8796]))
        out.reflect = 0.12
      }
      break
    }
    case BRICKWORK: {
      out.wall = brick()
      out.trim = r() < 0.65 ? jitter(pick(STONE_TRIM), 0.05) : jitter(out.wall, 0.15)
      const warehouse = h < 30 && f.area > 1400 && r() < 0.5
      out.floorH = warehouse ? 4 + r() * 0.6 : 3.05 + r() * 0.35
      out.colW = warehouse ? 3.2 + r() * 1 : 2.1 + r() * 0.8
      out.wf = warehouse ? 0.62 + r() * 0.12 : 0.4 + r() * 0.12
      out.hf = warehouse ? 0.62 : 0.52 + r() * 0.08
      out.depth = 0.17 + r() * 0.1
      out.mullion = warehouse ? 4 : r() < 0.55 ? 3 : 1
      out.frame = warehouse ? 1 : r() < 0.6 ? 2 : r() < 0.5 ? 1 : 3
      out.dirt = 0.4 + r() * 0.5
      out.crown = r() < 0.6 ? 0.9 + r() * 0.5 : 0.35
      office(warehouse ? 0.7 : 0.15)
      break
    }
    case ASHLAR: {
      const stone = st.stone ?? GENERIC.stone
      out.wall = jitter(pick(pick(stone)) as [number, number, number], 0.06)
      out.trim = jitter(out.wall, 0.06)
      out.floorH = 3.5 + r() * 0.4
      out.colW = 2.1 + r() * 0.7
      out.wf = 0.44 + r() * 0.1
      out.hf = 0.55 + r() * 0.07
      out.depth = 0.24 + r() * 0.1
      out.mullion = r() < 0.6 ? 3 : 1
      out.frame = r() < 0.5 ? 1 : r() < 0.5 ? 2 : 3
      out.dirt = 0.35 + r() * 0.5
      out.crown = 1.3 + r() * 0.7
      office(h > 30 ? 0.7 : 0.3)
      break
    }
    case PRECAST: {
      out.wall = jitter(pick(CONCRETE_C), 0.05)
      out.trim = jitter(out.wall, 0.08)
      const brutal = r() < 0.2
      out.floorH = 3.35 + r() * 0.45
      out.colW = 1.6 + r() * 1.5
      out.wf = brutal ? 0.55 : 0.58 + r() * 0.25
      out.hf = 0.45 + r() * 0.14
      out.depth = brutal ? 0.42 : 0.14 + r() * 0.14
      out.mullion = r() < 0.5 ? 1 : 0
      out.frame = r() < 0.6 ? 0 : 1
      out.dirt = 0.35 + r() * 0.5
      out.crown = 0.5 + r() * 0.4
      office(0.55)
      break
    }
    case STUCCO: {
      out.wall = jitter(pick(city === 'dallas' ? STUCCO_WARM : city === 'sf' ? STUCCO_PASTEL : r() < 0.5 ? STUCCO_GREY : STUCCO_WARM), 0.05)
      out.trim = r() < 0.5 ? jitter(pick(WHITE_TRIM), 0.03) : jitter(out.wall, 0.12)
      out.floorH = 3 + r() * 0.3
      out.colW = 2.4 + r() * 1
      out.wf = 0.36 + r() * 0.14
      out.hf = 0.45 + r() * 0.1
      out.depth = 0.1 + r() * 0.06
      out.mullion = r() < 0.5 ? 1 : 3
      out.frame = r() < 0.5 ? 2 : 0
      out.dirt = 0.2 + r() * 0.4
      out.crown = 0.45 + r() * 0.3
      office(0.25)
      break
    }
    case PANEL: {
      out.wall = jitter(pick(PANEL_C), 0.04)
      out.trim = r() < 0.6 ? jitter(pick(PANEL_ACCENT), 0.05) : jitter(pick(PANEL_C), 0.04)
      out.floorH = 3.05 + r() * 0.2
      out.colW = 1.25 + r() * 0.3
      out.wf = 0.75
      out.hf = 0.55 + r() * 0.1
      out.depth = 0.1
      out.mullion = 1
      out.frame = r() < 0.7 ? 1 : 0
      out.dirt = 0.08 + r() * 0.2
      out.crown = 0.4
      office(0.3)
      break
    }
    default: {
      // houses: lap siding, painted, with white trim
      out.wall = jitter(pick(city === 'sf' ? VICTORIAN : CRAFTSMAN), 0.05)
      out.trim = r() < 0.75 ? jitter(pick(WHITE_TRIM), 0.03) : jitter(out.wall, 0.3)
      out.floorH = 2.85 + r() * 0.2
      out.colW = 2.6 + r() * 1
      out.wf = 0.3 + r() * 0.1
      out.hf = 0.48 + r() * 0.06
      out.depth = 0.07
      out.mullion = 3
      out.frame = 2
      out.dirt = 0.2 + r() * 0.3
      out.crown = 0
      office(0)
    }
  }
  // street level: shops under mid-rise blocks, lobbies under towers, a plinth and a door elsewhere
  const urban = cls !== SIDING && h > 9
  const towerish = h > 45 && (cls === CURTAIN || cls === PRECAST || cls === ASHLAR)
  if (urban && towerish && r() < 0.8) {
    out.ground = LOBBY
    out.G = Math.min(9, 5.6 + r() * 2.6)
  } else if (urban && h < 70 && r() < (cls === BRICKWORK || cls === ASHLAR ? st.shops : cls === SIDING ? 0 : st.shops * 0.8)) {
    out.ground = SHOPS
    out.G = 4.3 + r() * 0.9
  } else if (urban && h > 7) {
    out.ground = STOOP
  }
  if (cls === STUCCO && h <= 9 && f.area > 260 && r() < 0.7) {
    // one-storey strip retail
    out.ground = SHOPS
    out.G = Math.min(h - 0.6, 4.4 + r() * 0.6)
  }
  if (out.ground === SHOPS) out.bay = Math.round((4.6 + r() * 2.2) * 16) / 16
  else if (out.ground === LOBBY) out.bay = Math.round((6 + r() * 3) * 16) / 16
  // a building too low for its ground floor plus one storey keeps only the ground floor
  if (out.G > 0 && h - out.datum < out.G + 1.2) out.G = Math.max(0, h - out.datum - out.crown - 0.4)
  return out
}

/** Pack facades into the RGBA32F data texture read by the vertex shader (TEXELS texels per building). */
export function facadeTexture(specs: Facade[], heights: number[]) {
  const rows = Math.max(1, Math.ceil(specs.length / PER_ROW))
  const width = PER_ROW * TEXELS
  const data = new Float32Array(width * rows * 4)
  specs.forEach((s, i) => {
    const o = (Math.floor(i / PER_ROW) * width + (i % PER_ROW) * TEXELS) * 4
    data.set(
      [
        heights[i], s.datum, s.G, s.cls + 16 * s.ground,
        ...s.wall, s.dirt,
        s.floorH, s.colW, s.wf, s.hf,
        ...s.glass, s.reflect,
        ...s.trim, s.bay,
        s.depth, s.mullion + 8 * s.frame, s.occupancy, s.crown,
      ],
      o,
    )
  })
  const texture = new T.DataTexture(data, width, rows, T.RGBAFormat, T.FloatType)
  texture.minFilter = texture.magFilter = T.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}
