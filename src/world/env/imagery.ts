import * as T from 'three'
import type { World } from '../../model/world'
import type { EnvUniforms } from './patch'

/** Aerial imagery draped on the city (contract: docs/REACH_SPEC.md, wave 3). `orthoColor` returns the linear RGB of
 * the photograph at a world position and a coverage alpha: 0 where there is no imagery, while textures are still
 * loading, and in a city without a pack. Consumers blend by the alpha and must look right at 0.
 *
 * Three nested levels centred on the city (5.7, 22.8 and 80 km in the shipped packs), each fading out over the rim
 * of its square into the next, composited front to back by coverage, sampled with analytic gradients so the level
 * switch never upsets the mip selection. `orthoColor` and `orthoBlur` take derivatives: call them in uniform control
 * flow, or take the footprint there and call `orthoColorAt` / `orthoBlurAt` anywhere. `orthoTone` turns
 * a photograph colour into an albedo for the dynamic sun: baked shadows lifted, contrast eased. */
export const orthoGLSL = /* glsl */ `
uniform float orthoOn;
uniform sampler2D orthoMap0;
uniform sampler2D orthoMap1;
uniform sampler2D orthoMap2;
uniform sampler2D orthoMask;
uniform vec3 orthoSpan;
uniform vec3 orthoFade;
uniform vec3 orthoMean;
// exposure normalisation: photographs of pale cities (San Francisco, Dallas) are brought down toward a common albedo
uniform float orthoGain;
// per level: 1 when its coverage mask must be read (the level has holes), 0 when it is complete
uniform vec3 orthoHoles;
float orthoRim(vec2 uv){
  vec2 e=abs(uv-.5)*2.;
  return 1.-smoothstep(.9,.995,max(e.x,e.y));
}
// gx, gy: world-space footprint of the pixel (dFdx, dFdy of worldXZ); the coverage composite of the three levels
vec4 orthoColorAt(vec2 worldXZ,vec2 gx,vec2 gy){
  if(orthoOn<.5)return vec4(0.);
  vec2 u0=worldXZ/orthoSpan.x+.5,u1=worldXZ/orthoSpan.y+.5,u2=worldXZ/orthoSpan.z+.5;
  float a0=orthoFade.x*orthoRim(u0),a1=orthoFade.y*orthoRim(u1),a2=orthoFade.z*orthoRim(u2);
  vec3 c=vec3(0.);
  float a=0.;
  if(a0>0.){
    if(orthoHoles.x>.5)a0*=textureLod(orthoMask,u0,0.).r;
    c=textureGrad(orthoMap0,u0,gx/orthoSpan.x,gy/orthoSpan.x).rgb*a0;
    a=a0;
  }
  if(a1>0.&&a<.999){
    if(orthoHoles.y>.5)a1*=textureLod(orthoMask,u1,0.).g;
    c+=(1.-a)*a1*textureGrad(orthoMap1,u1,gx/orthoSpan.y,gy/orthoSpan.y).rgb;
    a+=(1.-a)*a1;
  }
  if(a2>0.&&a<.999){
    if(orthoHoles.z>.5)a2*=textureLod(orthoMask,u2,0.).b;
    c+=(1.-a)*a2*textureGrad(orthoMap2,u2,gx/orthoSpan.z,gy/orthoSpan.z).rgb;
    a+=(1.-a)*a2;
  }
  return a>1e-4?vec4(c/a*orthoGain,a):vec4(0.);
}
vec4 orthoColor(vec2 worldXZ){
  return orthoColorAt(worldXZ,dFdx(worldXZ),dFdy(worldXZ));
}
// the photograph averaged over at least 'metres' (a coarser mip), e.g. the neighbourhood tone around a pixel; the At
// form takes the footprint (dFdx, dFdy of worldXZ, taken in uniform control flow) and may be called anywhere
vec4 orthoBlurAt(vec2 worldXZ,float metres,vec2 gx,vec2 gy){
  float f=max(1.,metres/max(1e-3,max(length(gx),length(gy))));
  return orthoColorAt(worldXZ,gx*f,gy*f);
}
vec4 orthoBlur(vec2 worldXZ,float metres){
  return orthoBlurAt(worldXZ,metres,dFdx(worldXZ),dFdy(worldXZ));
}
// Photograph to albedo under a dynamic sun. Baked shadows are dark, neutral-to-blue and sit beside brighter ground:
// lift them toward the local mean; ease the photo's contrast and saturation a little so the renderer's own light
// and shadow carry the form. 'local' is a blurred photo colour (a coarse mip) at the same place.
vec3 orthoTone(vec3 c,vec3 local){
  float l=dot(c,vec3(.2126,.7152,.0722)),m=dot(local,vec3(.2126,.7152,.0722));
  float blue=smoothstep(-.01,.04,c.b-c.r);
  float shade=(1.-smoothstep(.025,.09,l))*smoothstep(.0,.04,m-l)*(.45+.55*blue);
  // a lifted shadow takes the neighbourhood's colour: sky-lit shade is blue, the ground under it is not
  float lt=mix(l,max(l,m*.8),shade*.75);
  vec3 lifted=mix(c*(lt/max(l,.003)),local*(lt/max(m,.003)),shade*.7);
  float L=dot(lifted,vec3(.2126,.7152,.0722));
  return mix(vec3(L),lifted,.92)*.88;
}
`

export interface Imagery {
  dispose(): void
}

const blank = (rgba: number[]) => {
  const t = new T.DataTexture(new Uint8Array(rgba), 1, 1, T.RGBAFormat)
  t.needsUpdate = true
  return t
}

/** Start loading the city's imagery and add its uniforms (all prefixed `ortho`) to the shared `env` record. Call
 * before any material that includes `orthoGLSL` is built. Levels stream in coarse to fine after the first frame and
 * fade in over ~0.8 s each; compact views decode every level at half size. */
export function imagery(world: World | null, env: EnvUniforms, compact: boolean): Imagery {
  const ortho = world?.ortho ?? null
  const spans = ortho?.levels.map((l) => l.span) ?? [5700, 22800, 80000]
  env.orthoOn ??= { value: 0 }
  env.orthoMap0 ??= { value: blank([0, 0, 0, 255]) }
  env.orthoMap1 ??= { value: blank([0, 0, 0, 255]) }
  env.orthoMap2 ??= { value: blank([0, 0, 0, 255]) }
  env.orthoMask ??= { value: blank([255, 255, 255, 255]) }
  env.orthoSpan ??= { value: new T.Vector3(spans[0], spans[1] ?? spans[0] * 4, spans[2] ?? spans[0] * 14) }
  env.orthoFade ??= { value: new T.Vector3() }
  env.orthoMean ??= { value: new T.Vector3(0.05, 0.055, 0.045) }
  env.orthoHoles ??= { value: new T.Vector3(0, 0, 0) }
  env.orthoGain ??= { value: 1 }
  const owned: T.Texture[] = [env.orthoMap0.value, env.orthoMap1.value, env.orthoMap2.value, env.orthoMask.value]
  const handle: Imagery = { dispose }
  if (!ortho || ortho.levels.length !== 3 || typeof createImageBitmap !== 'function') return handle
  env.orthoOn.value = 1
  ;(env.orthoHoles.value as T.Vector3).set(...(ortho.levels.map((l) => (ortho.mask && l.coverage < 0.9995 ? 1 : 0)) as [number, number, number]))
  const base = (import.meta.env?.BASE_URL ?? '/') + 'geo/'
  let alive = true
  const fade = env.orthoFade.value as T.Vector3
  const started: number[] = [Infinity, Infinity, Infinity]
  let frame = 0
  const tick = () => {
    frame = 0
    if (!alive) return
    const now = performance.now()
    let pending = false
    for (let k = 0; k < 3; k++) {
      const t = Math.min(1, Math.max(0, (now - started[k]) / 800))
      fade.setComponent(k, t * t * (3 - 2 * t))
      if (started[k] !== Infinity && t < 1) pending = true
    }
    if (pending) frame = requestAnimationFrame(tick)
  }
  // every download starts now; decoding goes widest level first (what the arrival sees), the local level last
  const bytes = new Map<string, Promise<Blob>>()
  const get = (file: string) => {
    let b = bytes.get(file)
    if (!b) {
      b = fetch(base + file).then((r) => (r.ok ? r.blob() : Promise.reject(Error(file))))
      b.catch(() => {})
      bytes.set(file, b)
    }
    return b
  }
  for (const file of [ortho.mask, ortho.levels[2].file, ortho.levels[1].file, ortho.levels[0].file]) if (file) get(file)
  const decode = async (file: string, size: number) => {
    const blob = await get(file)
    const options: ImageBitmapOptions = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
    if (size) Object.assign(options, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' })
    const bitmap = await createImageBitmap(blob, options)
    if (!alive) {
      bitmap.close()
      return null
    }
    return bitmap
  }
  const jobs = uploads(env)
  // a photograph goes to the GPU in strips of rows, one strip per frame (a 4096² upload in one go stalls a frame for
  // ~200 ms); mip-maps are built once, with the last strip
  const stream = (bitmap: ImageBitmap) =>
    new Promise<T.DataTexture>((resolve) => {
      const w = bitmap.width,
        h = bitmap.height
      const dst = new T.DataTexture(null, w, h, T.RGBAFormat, T.UnsignedByteType)
      dst.source.dataReady = false
      dst.colorSpace = T.SRGBColorSpace
      dst.flipY = false
      dst.wrapS = dst.wrapT = T.ClampToEdgeWrapping
      dst.magFilter = T.LinearFilter
      dst.minFilter = T.LinearMipmapLinearFilter
      dst.generateMipmaps = true
      dst.mipmapsAutoUpdate = false
      dst.anisotropy = compact ? 4 : 8
      dst.needsUpdate = true
      owned.push(dst)
      const src = new T.Texture(bitmap as unknown as HTMLImageElement)
      const rows = Math.max(64, Math.floor((2 << 20) / w))
      let y = 0
      jobs.push((renderer) => {
        if (!alive) {
          bitmap.close()
          return true
        }
        if (y === 0) renderer.initTexture(dst)
        const n = Math.min(rows, h - y)
        dst.mipmapsAutoUpdate = y + n >= h
        renderer.copyTextureToTexture(src, dst, new T.Box2(new T.Vector2(0, y), new T.Vector2(w, y + n)), new T.Vector2(0, y))
        y += n
        if (y < h) return false
        bitmap.close()
        resolve(dst)
        return true
      })
    })
  const level = async (k: number) => {
    const l = ortho.levels[k]
    const bitmap = await decode(l.file, compact ? l.size / 2 : 0)
    if (!bitmap) return
    if (k === 2) landMean(bitmap, env)
    const tex = await stream(bitmap)
    if (!alive) return
    env['orthoMap' + k].value = tex
    started[k] = performance.now() + 50
    if (!frame) frame = requestAnimationFrame(tick)
  }
  const mask = ortho.mask
    ? decode(ortho.mask, 0)
        .then((bitmap) => {
          if (!bitmap) return
          const tex = new T.Texture(bitmap as unknown as HTMLImageElement)
          tex.flipY = false
          tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping
          tex.minFilter = tex.magFilter = T.LinearFilter
          tex.generateMipmaps = false
          tex.needsUpdate = true
          tex.onUpdate = () => {
            bitmap.close()
            tex.onUpdate = null
          }
          owned.push(tex)
          env.orthoMask.value = tex
        })
        .catch(() => {})
    : Promise.resolve()
  // a level with holes waits for its mask; complete levels need none
  const after = (k: number) => (env.orthoHoles.value as T.Vector3).getComponent(k) > 0.5 ? mask : Promise.resolve()
  void Promise.allSettled([after(2).then(() => level(2)), after(1).then(() => level(1))]).then(() =>
    after(0).then(() => level(0)).catch(() => {}),
  )
  function dispose() {
    alive = false
    if (frame) cancelAnimationFrame(frame)
    env.orthoOn.value = 0
    fade.set(0, 0, 0)
    for (const t of owned) t.dispose()
  }
  return handle
}

/** Mean linear colour of the non-water pixels of a picture (water is dark and blue), into `env.orthoMean`, and the
 * exposure normalisation that follows from it into `env.orthoGain`. */
function landMean(bitmap: ImageBitmap, env: EnvUniforms) {
  try {
    const c = new OffscreenCanvas(32, 32)
    const ctx = c.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0, 32, 32)
    const d = ctx.getImageData(0, 0, 32, 32).data
    const lin = (v: number) => {
      const s = v / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    let r = 0,
      g = 0,
      b = 0,
      n = 0
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
      if (l < 45 && d[i + 2] >= d[i]) continue
      r += lin(d[i])
      g += lin(d[i + 1])
      b += lin(d[i + 2])
      n++
    }
    if (!n) return
    ;(env.orthoMean.value as T.Vector3).set(r / n, g / n, b / n)
    // Aerial photographs are exposed per flight, not per albedo: a pale city comes out nearly white under the
    // renderer's sun. Pull bright packs toward a common land luminance (never brighten: dark packs are forest).
    const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / n
    if (env.orthoGain) env.orthoGain.value = Math.min(1, Math.max(0.62, (0.12 / Math.max(luma, 1e-3)) ** 0.7))
  } catch {
    // no OffscreenCanvas: the defaults stand
  }
}

type Job = (renderer: T.WebGLRenderer) => boolean
const queues = new WeakMap<EnvUniforms, Job[]>()
const uploads = (env: EnvUniforms) => {
  let q = queues.get(env)
  if (!q) queues.set(env, (q = []))
  return q
}

/** The view's imagery agent in the scene: an empty mesh (nothing is drawn) whose `onBeforeRender` hands the GPU one
 * strip of a photograph per frame, and whose `uniforms` list the imagery textures so a scene-wide dispose
 * (disposeTree) frees them. Add it to the scene once per view. */
export function imageryHolder(env: EnvUniforms) {
  const material = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })
  Object.defineProperty(material, 'uniforms', {
    get: () => ({ a: env.orthoMap0, b: env.orthoMap1, c: env.orthoMap2, d: env.orthoMask }),
  })
  const mesh = new T.Mesh(new T.BufferGeometry(), material)
  mesh.frustumCulled = false
  mesh.name = 'imagery'
  let last = -1
  mesh.onBeforeRender = (renderer) => {
    const q = queues.get(env)
    if (!q?.length) return
    // a frame can render the scene more than once (reflections, cascades): one strip per frame
    const now = performance.now()
    if (now - last < 8) return
    last = now
    if (q[0](renderer)) q.shift()
  }
  return mesh
}
