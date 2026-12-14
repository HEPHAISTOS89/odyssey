import * as T from 'three'

let shared: T.DataTexture | null = null
let users = 0

/** 256² tiling texture, four independent smooth value-noise fields (lattice 4 texels, quintic). */
export function noiseTexture() {
  users++
  if (shared) return shared
  const n = 256,
    cell = 4,
    lattice = n / cell
  const data = new Uint8Array(n * n * 4)
  let seed = 1234567
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) % 1
  for (let ch = 0; ch < 4; ch++) {
    const grid = Float32Array.from({ length: lattice * lattice }, rand)
    const at = (i: number, j: number) => grid[((j + lattice) % lattice) * lattice + ((i + lattice) % lattice)]
    const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const fx = x / cell,
          fy = y / cell
        const i = Math.floor(fx),
          j = Math.floor(fy)
        const u = q(fx - i),
          v = q(fy - j)
        const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u
        const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u
        data[(y * n + x) * 4 + ch] = Math.round((a + (b - a) * v) * 255)
      }
  }
  shared = new T.DataTexture(data, n, n, T.RGBAFormat)
  shared.wrapS = shared.wrapT = T.RepeatWrapping
  shared.magFilter = T.LinearFilter
  shared.minFilter = T.LinearMipmapLinearFilter
  shared.generateMipmaps = true
  shared.needsUpdate = true
  return shared
}
export function releaseNoise() {
  if (--users > 0 || !shared) return
  shared.dispose()
  shared = null
}

/** Noise helpers; `noiseMap` must be bound. One unit = one lattice cell. */
export const noiseGLSL = /* glsl */ `
uniform sampler2D noiseMap;
float vnoise(vec2 p){return texture2D(noiseMap,p*(1./64.)).r;}
vec4 vnoise4(vec2 p){return texture2D(noiseMap,p*(1./64.));}
float fbm(vec2 p){
  float s=.5*texture2D(noiseMap,p*(1./64.)).r;
  s+=.25*texture2D(noiseMap,p*(2.03/64.)+.37).g;
  s+=.125*texture2D(noiseMap,p*(4.11/64.)+.71).b;
  s+=.0625*texture2D(noiseMap,p*(8.27/64.)+.13).a;
  return s/.9375;
}
float hash12(vec2 v){vec3 p=fract(vec3(v.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec2 hash22(vec2 v){vec3 p=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.xx+p.yz)*p.zy);}
float hash13(vec3 p3){p3=fract(p3*.1031);p3+=dot(p3,p3.zyx+31.32);return fract((p3.x+p3.y)*p3.z);}
`
