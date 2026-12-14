import * as T from 'three'
import { Kit, place, type Finish } from './kit'
import { Lamp } from './rig'

/** Street furniture in the street-life attribute layout (see materials.ts). Origin on the ground,
 * +z faces the road unless stated. Mounted heads (signalHead, walkHead, lampHead) have their origin at
 * the mount point instead. */
export type PropKind =
  | 'lampPost'
  | 'lampHead'
  | 'signalPole'
  | 'signalHead'
  | 'walkHead'
  | 'stopSign'
  | 'hydrant'
  | 'bin'
  | 'bench'
  | 'payStation'
  | 'bollard'
  | 'newsBox'
  | 'shelter'
  | 'platform'
  | 'streetSign'
  | 'bikeRack'
  | 'planter'
  | 'signPost'
  | 'speedSign'
  | 'mailbox'
  | 'meter'

/** Where lampHead goes in lampPost space (the luminaire lens under the cobra head). */
export const lampHeadAt: [number, number, number] = [0, 8.66, 2.24]
/** Mast arm length along +z from the signal pole; heads hang from signalHeadMounts and are rotated by
 * the caller so their +z faces approaching traffic (±x in pole space). */
export const signalArm = 6.2
export const signalHeadMounts: [number, number, number][] = [
  [0, 5.96, 3.3],
  [0, 5.96, 5.75],
]
/** Pedestrian head mount on the signal pole (origin of walkHead); rotate to face the crosswalk. */
export const walkHeadAt: [number, number, number] = [0, 2.95, 0.16]

// finishes (materials.ts paint codes): −4 galvanised or bare steel, −5 painted metal
const galvanised: Finish = { color: 0x8c9196, paint: -4 }
const darkMetal: Finish = { color: 0x2b2f33, paint: -5 }
const glass: Finish = { color: 0x1b2a31, paint: -1 }
/** Clear panels read as pale tinted glass; the material is opaque. */
const clear: Finish = { color: 0x7d949c, paint: -1 }
const concrete: Finish = { color: 0xaaa69c }

function lampPost() {
  const k = new Kit()
  k.add(new T.CylinderGeometry(0.075, 0.13, 8.4, 12, 1, true), galvanised, place(0, 4.4, 0))
  // cast base with a door, anchor collar
  k.add(new T.CylinderGeometry(0.19, 0.23, 0.62, 12), { color: 0x4f5458, paint: -5 }, place(0, 0.31, 0))
  k.add(new T.CylinderGeometry(0.15, 0.19, 0.08, 12), { color: 0x4f5458, paint: -5 }, place(0, 0.66, 0))
  k.box(0.1, 0.26, 0.02, 0, 0.34, 0.2, { color: 0x3e4246, paint: -5 })
  k.rod([0, 8.3, 0], [0, 8.62, 0.95], 0.055, galvanised, 8)
  k.rod([0, 8.62, 0.95], [0, 8.76, 1.95], 0.048, galvanised, 8)
  // cobra head: a rounded housing over a flat lens
  k.box(0.36, 0.15, 0.84, 0, 8.8, 2.18, { color: 0x8a9095, paint: -5 }, 0.07, -0.07)
  k.box(0.3, 0.05, 0.62, 0, 8.715, 2.22, { color: 0x5d6266, paint: -5 }, 0.02, -0.07)
  return k.build()
}
function lampHead(lamp: readonly [number, number, number]) {
  const glow: [number, number, number] = [lamp[0] * 16, lamp[1] * 16, lamp[2] * 16]
  return new Kit().box(0.26, 0.035, 0.52, 0, 0, 0, { color: 0xeae6dc, paint: -1, glow, lamp: Lamp.night }, 0, -0.07).build()
}
function signalPole() {
  const k = new Kit()
  const pole: Finish = { color: 0x6c7276, paint: -4 }
  k.add(new T.CylinderGeometry(0.13, 0.17, 6.6, 8, 1, true), pole, place(0, 3.3, 0))
  k.add(new T.CylinderGeometry(0.11, 0.11, 0.06, 8), pole, place(0, 6.63, 0))
  k.box(0.46, 0.5, 0.46, 0, 0.25, 0, { color: 0x5d6266, paint: -5 })
  k.add(new T.CylinderGeometry(0.065, 0.11, signalArm, 6, 1, true), pole, place(0, 6.05, signalArm / 2, Math.PI / 2))
  k.rod([0, 6.55, 0], [0, 6.12, 2.6], 0.025, pole, 4)
  // Street name blade on the arm, readable by traffic travelling along x.
  k.box(0.03, 0.34, 1.5, 0, 6.42, signalArm * 0.55, { color: 0xf2f2ee })
  k.box(0.04, 0.28, 1.44, 0, 6.42, signalArm * 0.55, { color: 0x1d6a3a })
  k.box(0.045, 0.05, 1.0, 0, 6.42, signalArm * 0.55, { color: 0xf2f2ee })
  // Push button.
  k.box(0.12, 0.18, 0.08, 0, 1.12, 0.19, { color: 0xc9a623, paint: -5 })
  return k.build()
}
function signalHead() {
  const k = new Kit()
  k.box(0.68, 1.36, 0.02, 0, -0.68, -0.15, { color: 0xd6b21c, paint: -5 })
  k.box(0.6, 1.28, 0.025, 0, -0.68, -0.145, { color: 0x0c0d0e, paint: -5 })
  k.box(0.38, 1.12, 0.28, 0, -0.66, 0, { color: 0x1b1d1f, paint: -5 })
  k.rod([0, 0, 0], [0, -0.12, 0], 0.03, darkMetal, 4)
  const lenses: [number, number, number][] = [
    [0x3a0806, 9, 0.6],
    [0x3a2606, 9, 4.5],
    [0x06301e, 0.4, 9],
  ]
  lenses.forEach(([color], i) => {
    const y = -0.31 - i * 0.35
    const glow: [number, number, number] = i === 0 ? [9, 0.6, 0.25] : i === 1 ? [9, 4.5, 0.3] : [0.4, 9, 4.5]
    k.add(new T.CylinderGeometry(0.125, 0.125, 0.03, 12), { color, paint: -1, glow, lamp: Lamp.sigX + i }, place(0, y, 0.14, Math.PI / 2))
    k.box(0.3, 0.025, 0.2, 0, y + 0.15, 0.24, { color: 0x15171a }, 0, 0.25)
  })
  return k.build()
}
function walkHead() {
  const k = new Kit()
  k.box(0.44, 0.44, 0.22, 0, 0, 0.11, { color: 0x1b1d1f })
  k.box(0.38, 0.38, 0.01, 0, 0, 0.225, { color: 0x060606 })
  const hand: Finish = { color: 0x3a1d06, paint: -1, glow: [9, 3.2, 0.4], lamp: Lamp.sigX }
  const walk: Finish = { color: 0x30333a, paint: -1, glow: [7, 8, 8.5], lamp: Lamp.sigW }
  const z = 0.233
  k.box(0.09, 0.08, 0.01, -0.07, 0.06, z, hand)
  for (let i = 0; i < 4; i++) k.box(0.018, 0.06, 0.01, -0.1 + i * 0.022, 0.13, z, hand)
  k.box(0.04, 0.018, 0.01, -0.005, 0.07, z, hand, 0, 0, 0, 0.5)
  k.box(0.035, 0.035, 0.01, 0.09, 0.15, z, walk)
  k.box(0.03, 0.08, 0.01, 0.09, 0.085, z, walk, 0, 0, 0, -0.15)
  k.box(0.018, 0.08, 0.01, 0.07, 0.0, z, walk, 0, 0, 0, -0.45)
  k.box(0.018, 0.08, 0.01, 0.11, 0.0, z, walk, 0, 0, 0, 0.4)
  k.box(0.016, 0.06, 0.01, 0.066, 0.09, z, walk, 0, 0, 0, 0.7)
  k.box(0.016, 0.06, 0.01, 0.115, 0.09, z, walk, 0, 0, 0, -0.7)
  return k.build()
}
function stopSign() {
  const k = new Kit()
  k.box(0.05, 2.55, 0.05, 0, 1.28, -0.05, galvanised)
  const oct = (r: number, z: number, color: number) =>
    k.add(new T.CylinderGeometry(r, r, 0.015, 8), { color }, place(0, 2.28, z, Math.PI / 2, Math.PI / 8, 0))
  oct(0.38, -0.01, 0xf3f3f0)
  oct(0.35, 0.0, 0xb3121a)
  // "STOP" in four blocky letters.
  const s: Finish = { color: 0xf3f3f0 },
    z = 0.01,
    y = 2.28
  const bar = (x: number, dy: number, w: number, h: number) => k.box(w, h, 0.006, x, y + dy, z, s)
  const L = [-0.195, -0.065, 0.065, 0.195]
  bar(L[0], 0.06, 0.09, 0.022)
  bar(L[0], 0, 0.09, 0.022)
  bar(L[0], -0.06, 0.09, 0.022)
  bar(L[0] - 0.034, 0.03, 0.022, 0.06)
  bar(L[0] + 0.034, -0.03, 0.022, 0.06)
  bar(L[1], 0.06, 0.09, 0.022)
  bar(L[1], -0.01, 0.024, 0.13)
  bar(L[2], 0.06, 0.08, 0.022)
  bar(L[2], -0.06, 0.08, 0.022)
  bar(L[2] - 0.034, 0, 0.022, 0.12)
  bar(L[2] + 0.034, 0, 0.022, 0.12)
  bar(L[3], 0.06, 0.08, 0.022)
  bar(L[3], 0.005, 0.08, 0.022)
  bar(L[3] - 0.034, -0.005, 0.022, 0.13)
  bar(L[3] + 0.034, 0.035, 0.022, 0.05)
  return k.build()
}
function hydrant() {
  const k = new Kit()
  const body: Finish = { color: 0xd8a514, paint: -5 },
    cap: Finish = { color: 0xb8b9b4, paint: -5 }
  k.add(new T.CylinderGeometry(0.16, 0.17, 0.07, 10), body, place(0, 0.035, 0))
  k.add(new T.CylinderGeometry(0.115, 0.125, 0.52, 10, 1, true), body, place(0, 0.32, 0))
  k.add(new T.CylinderGeometry(0.05, 0.14, 0.14, 10), body, place(0, 0.65, 0))
  k.add(new T.CylinderGeometry(0.03, 0.03, 0.06, 6), cap, place(0, 0.74, 0))
  for (const x of [1, -1]) k.drum(0.045, 0.12, x * 0.15, 0.42, 0, cap, 8)
  k.add(new T.CylinderGeometry(0.065, 0.065, 0.12, 8), cap, place(0, 0.4, 0.15, Math.PI / 2))
  return k.build()
}
function bin() {
  const k = new Kit()
  const green: Finish = { color: 0x1f3a2b, paint: -5 }
  k.add(new T.CylinderGeometry(0.29, 0.27, 0.88, 12, 1, true), green, place(0, 0.46, 0))
  k.add(new T.CylinderGeometry(0.31, 0.31, 0.06, 12), green, place(0, 0.92, 0))
  k.add(new T.SphereGeometry(0.29, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2), green, place(0, 0.94, 0, 0, 0, 0, 1, 0.45, 1))
  k.box(0.26, 0.08, 0.05, 0, 0.98, 0.25, { color: 0x050606 })
  k.box(0.06, 0.06, 0.06, 0, 0.02, 0, darkMetal)
  return k.build()
}
function bench() {
  const k = new Kit()
  const wood: Finish = { color: 0x7a5232 }
  for (const x of [-0.75, 0.75]) {
    k.box(0.06, 0.45, 0.06, x, 0.225, 0.18, darkMetal)
    k.box(0.06, 0.85, 0.06, x, 0.43, -0.2, darkMetal, 0, -0.18)
    k.box(0.06, 0.05, 0.48, x, 0.42, 0, darkMetal)
  }
  for (let i = 0; i < 3; i++) k.box(1.8, 0.04, 0.12, 0, 0.46, 0.15 - i * 0.14, wood)
  for (let i = 0; i < 2; i++) k.box(1.8, 0.11, 0.035, 0, 0.66 + i * 0.16, -0.24 - i * 0.03, wood, 0, -0.18)
  return k.build()
}
function payStation() {
  const k = new Kit()
  k.box(0.34, 1.32, 0.26, 0, 0.66, 0, { color: 0x2c3135, paint: -5 })
  k.box(0.35, 0.2, 0.27, 0, 1.42, 0, { color: 0x1d5aa8, paint: -5 })
  k.box(0.2, 0.13, 0.01, 0, 1.12, 0.132, { color: 0x10202a, paint: -1, glow: [1.4, 2.0, 2.6], lamp: Lamp.night })
  k.box(0.12, 0.06, 0.02, 0, 0.92, 0.135, { color: 0x8a9095 })
  k.box(0.42, 0.02, 0.34, 0, 1.58, -0.04, { color: 0x152230, paint: -1 }, 0, -0.3)
  return k.build()
}
function bollard() {
  const k = new Kit()
  k.add(new T.CylinderGeometry(0.1, 0.11, 0.86, 12, 1, true), { color: 0x2a2d30, paint: -5 }, place(0, 0.43, 0))
  k.add(new T.CylinderGeometry(0.102, 0.102, 0.08, 12, 1, true), { color: 0xe8e6dc, paint: -5 }, place(0, 0.74, 0))
  k.add(new T.SphereGeometry(0.1, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2), { color: 0x2a2d30, paint: -5 }, place(0, 0.86, 0))
  return k.build()
}
function newsBox() {
  const k = new Kit()
  k.box(0.5, 0.62, 0.44, 0, 0.62, 0, { color: 0x8c1d1d, paint: -5 })
  k.box(0.52, 0.1, 0.46, 0, 0.98, 0, { color: 0x8c1d1d, paint: -5 })
  k.box(0.4, 0.26, 0.01, 0, 0.72, 0.222, glass)
  k.box(0.12, 0.08, 0.03, 0.12, 0.9, 0.23, { color: 0x9a9fa3 })
  for (const x of [-0.2, 0.2]) k.box(0.04, 0.32, 0.36, x, 0.16, 0, darkMetal)
  return k.build()
}
function shelter() {
  const k = new Kit()
  const frame: Finish = { color: 0x39444b, paint: -5 }
  k.box(4.3, 0.09, 1.95, 0, 2.58, -0.05, frame, 0, 0.04)
  k.box(4.3, 0.04, 0.06, 0, 2.52, 0.9, { color: 0xc9ccc9 })
  for (const [x, z] of [
    [-2.05, -0.76],
    [2.05, -0.76],
    [-2.05, 0.72],
    [2.05, 0.72],
    [0, -0.76],
  ])
    k.box(0.08, 2.56, 0.08, x, 1.28, z, frame)
  k.box(4.0, 1.9, 0.02, 0, 1.3, -0.77, clear)
  k.box(0.02, 1.9, 1.3, -2.06, 1.3, -0.05, clear)
  k.box(0.26, 1.85, 1.28, 2.06, 1.22, -0.05, { color: 0xd9d4c4, paint: -1, glow: [2.4, 2.3, 2.05], lamp: Lamp.night })
  k.box(0.3, 0.06, 1.34, 2.06, 2.17, -0.05, frame)
  k.box(2.6, 0.05, 0.36, -0.3, 0.46, -0.52, { color: 0x8f969a })
  for (const x of [-1.4, 0.8]) k.box(0.05, 0.46, 0.3, x, 0.23, -0.55, frame)
  // Route flag on its own pole at the boarding end.
  k.box(0.06, 2.9, 0.06, -2.4, 1.45, 0.85, galvanised)
  k.box(0.04, 0.6, 0.46, -2.4, 2.65, 0.85, { color: 0x1b4d86 })
  k.box(0.045, 0.16, 0.36, -2.4, 2.78, 0.85, { color: 0xf3f3f0, glow: [1.6, 1.6, 1.5], lamp: Lamp.night })
  return k.build()
}
function platform() {
  const k = new Kit()
  k.box(30, 0.3, 3, 0, 0.15, 0, concrete)
  k.box(30, 0.012, 0.6, 0, 0.306, 1.15, { color: 0xd9b02a })
  k.box(30, 0.02, 0.12, 0, 0.31, 1.44, { color: 0xe9e8e2 })
  for (const x of [-15, 15]) k.box(4, 0.08, 2.6, x + Math.sign(x) * 1.95, 0.12, -0.1, concrete, 0, 0, 0, Math.sign(x) * -0.072)
  const frame: Finish = { color: 0x37434b, paint: -5 }
  for (let i = 0; i < 4; i++) {
    const x = -9 + i * 6
    k.box(0.14, 2.7, 0.14, x, 1.65, -0.75, frame)
    k.rod([x, 2.9, -0.75], [x, 3.0, 0.9], 0.05, frame, 5)
  }
  k.box(20, 0.1, 2.5, 0, 3.05, 0.05, frame, 0, -0.05)
  for (const z of [-0.2, 0.7]) k.box(18, 0.04, 0.09, 0, 2.97, z, { color: 0xeeeae0, paint: -1, glow: [3.6, 3.3, 2.8], lamp: Lamp.night })
  for (let i = 0; i < 3; i++) k.box(5.6, 1.9, 0.02, -6 + i * 6, 1.3, -1.35, clear)
  k.box(1.8, 0.38, 0.08, 3, 2.62, 0.3, { color: 0x14181c, glow: [3, 2.9, 2.4], lamp: Lamp.marker })
  k.box(0.04, 0.4, 0.04, 3, 2.86, 0.3, frame)
  for (const x of [-5, 7]) {
    k.box(1.8, 0.05, 0.42, x, 0.76, -0.9, { color: 0x8f969a })
    for (const dx of [-0.7, 0.7]) k.box(0.05, 0.46, 0.36, x + dx, 0.53, -0.9, frame)
  }
  k.box(0.55, 1.6, 0.4, -11.5, 1.1, -0.95, { color: 0x1d5aa8 })
  k.box(0.36, 0.26, 0.01, -11.5, 1.45, -0.745, { color: 0x10202a, paint: -1, glow: [1.4, 2.0, 2.6], lamp: Lamp.night })
  return k.build()
}
function streetSign() {
  const k = new Kit()
  k.box(0.055, 3.25, 0.055, 0, 1.62, 0, galvanised)
  const blade = (y: number, along: 'x' | 'z') => {
    const box = (length: number, h: number, thick: number, color: number) =>
      along === 'x' ? k.box(length, h, thick, 0, y, 0, { color }) : k.box(thick, h, length, 0, y, 0, { color })
    box(0.98, 0.21, 0.02, 0xf2f2ee)
    box(0.95, 0.18, 0.028, 0x1d6a3a)
    box(0.62, 0.045, 0.032, 0xf2f2ee)
  }
  blade(3.0, 'x')
  blade(3.22, 'z')
  return k.build()
}

/** Two inverted-U staples in galvanised tube, parallel to the kerb (along x). */
function bikeRack() {
  const k = new Kit()
  for (const x of [-0.45, 0.45]) {
    const a = [x, 0, -0.36],
      b = [x, 0, 0.36]
    k.rod(a, [x, 0.72, -0.36], 0.024, galvanised, 8)
    k.rod(b, [x, 0.72, 0.36], 0.024, galvanised, 8)
    k.add(new T.TorusGeometry(0.36, 0.024, 6, 10, Math.PI), galvanised, place(x, 0.72, 0, 0, Math.PI / 2, 0))
  }
  return k.build()
}
function planter() {
  const k = new Kit()
  k.box(1.5, 0.55, 0.62, 0, 0.275, 0, concrete, 0.04)
  k.box(1.38, 0.04, 0.5, 0, 0.53, 0, { color: 0x2a2018, paint: -3 })
  const shrub = new T.IcosahedronGeometry(1, 1)
  const p = shrub.attributes.position
  for (let i = 0; i < p.count; i++) {
    const f = 1 + 0.18 * Math.sin(p.getX(i) * 5.1 + p.getZ(i) * 3.3) * Math.cos(p.getY(i) * 4.2)
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f)
  }
  for (const x of [-0.4, 0.38]) k.add(shrub.clone(), { color: 0x3c5a2a, paint: -3 }, place(x, 0.78, 0, 0, x, 0, 0.42, 0.34, 0.3))
  shrub.dispose()
  return k.build()
}
/** No-parking plate on a post: white with a red ring and bars, facing +z. */
function signPost() {
  const k = new Kit()
  k.box(0.05, 2.5, 0.05, 0, 1.25, -0.03, galvanised)
  k.box(0.32, 0.46, 0.012, 0, 2.2, 0, { color: 0xf1f1ec })
  k.box(0.28, 0.035, 0.006, 0, 2.38, 0.009, { color: 0xb3121a })
  for (let i = 0; i < 4; i++) k.box(0.2 - (i % 2) * 0.06, 0.022, 0.006, 0, 2.3 - i * 0.055, 0.009, { color: 0x222222 })
  k.drum(0.07, 0.006, 0, 0, 0, { color: 0xb3121a }, 12)
  k.parts[k.parts.length - 1].applyMatrix4(place(0, 2.06, 0.009, 0, Math.PI / 2, 0))
  return k.build()
}
/** Speed limit plate: white with a black frame and figures. */
function speedSign() {
  const k = new Kit()
  k.box(0.055, 2.6, 0.055, 0, 1.3, -0.035, galvanised)
  k.box(0.6, 0.76, 0.012, 0, 2.15, 0, { color: 0xf3f3ee })
  const black: Finish = { color: 0x151515 }
  for (const [w, h, x, y] of [
    [0.54, 0.018, 0, 2.51],
    [0.54, 0.018, 0, 1.79],
    [0.018, 0.7, -0.27, 2.15],
    [0.018, 0.7, 0.27, 2.15],
    [0.4, 0.04, 0, 2.4],
    [0.12, 0.02, -0.08, 2.0],
    [0.02, 0.2, -0.12, 2.08],
    [0.12, 0.02, -0.08, 2.18],
    [0.12, 0.02, 0.1, 2.18],
    [0.12, 0.02, 0.1, 1.98],
    [0.02, 0.2, 0.04, 2.08],
    [0.02, 0.2, 0.16, 2.08],
  ] as const)
    k.box(w, h, 0.006, x, y, 0.009, black)
  return k.build()
}
function mailbox() {
  const k = new Kit()
  const blue: Finish = { color: 0x1d3c78, paint: -5 }
  k.box(0.5, 0.78, 0.52, 0, 0.62, 0, blue, 0.02)
  k.add(new T.CylinderGeometry(0.26, 0.26, 0.5, 12, 1, false, 0, Math.PI), blue, place(0, 1.01, 0, 0, 0, Math.PI / 2))
  k.box(0.3, 0.05, 0.02, 0, 0.92, 0.265, { color: 0x10141c })
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) k.box(0.04, 0.24, 0.04, x, 0.12, z, darkMetal)
  return k.build()
}
function meter() {
  const k = new Kit()
  k.add(new T.CylinderGeometry(0.035, 0.04, 1.15, 8), darkMetal, place(0, 0.575, 0))
  k.box(0.2, 0.3, 0.16, 0, 1.3, 0, { color: 0x30363c, paint: -5 }, 0.03)
  k.box(0.12, 0.07, 0.01, 0, 1.36, 0.082, { color: 0x10202a, paint: -1, glow: [0.8, 1.4, 1.8], lamp: Lamp.night })
  k.box(0.08, 0.05, 0.02, 0, 1.23, 0.085, { color: 0x8a9095 })
  return k.build()
}

/** Every prop model; `lamp` is the colour of the city's street lamps (linear, luminance about 1). */
export function propModels(lamp: readonly [number, number, number] = [1, 0.84, 0.64]): Record<PropKind, T.BufferGeometry> {
  return {
    lampPost: lampPost(),
    lampHead: lampHead(lamp),
    signalPole: signalPole(),
    signalHead: signalHead(),
    walkHead: walkHead(),
    stopSign: stopSign(),
    hydrant: hydrant(),
    bin: bin(),
    bench: bench(),
    payStation: payStation(),
    bollard: bollard(),
    newsBox: newsBox(),
    shelter: shelter(),
    platform: platform(),
    streetSign: streetSign(),
    bikeRack: bikeRack(),
    planter: planter(),
    signPost: signPost(),
    speedSign: speedSign(),
    mailbox: mailbox(),
    meter: meter(),
  }
}
