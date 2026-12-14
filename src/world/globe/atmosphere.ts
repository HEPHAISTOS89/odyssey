import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

/** Earth atmosphere after Bruneton (2017) and Hillaire (2020): kilometres, Rayleigh + Mie + ozone, single scattering
 * integrated per pixel against a transmittance table, higher orders from Hillaire's multiple-scattering table, and a
 * sky-irradiance table for ground and cloud ambient light. */
export const atmosphereGLSL = /* glsl */ `
#define PI 3.14159265359
#define RG 6360.
#define RT 6460.
const vec3 RAY_S = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const float MIE_S = 3.996e-3;
const float MIE_E = 4.40e-3;
const vec3 OZONE = vec3(0.650e-3, 1.881e-3, 0.085e-3);
struct Medium { vec3 ray; float mie; vec3 ext; };
Medium medium(float h) {
  float dr = exp(-max(h, 0.) / 8.), dm = exp(-max(h, 0.) / 1.2), dz = max(0., 1. - abs(h - 25.) / 15.);
  Medium m;
  m.ray = RAY_S * dr;
  m.mie = MIE_S * dm;
  m.ext = m.ray + MIE_E * dm + OZONE * dz;
  return m;
}
float rayleighPhase(float c) { return 3. / (16. * PI) * (1. + c * c); }
float miePhase(float c) {
  const float g = .8;
  float k = 3. / (8. * PI) * (1. - g * g) / (2. + g * g);
  return k * (1. + c * c) / pow(1. + g * g - 2. * g * c, 1.5);
}
// Far intersection with a sphere centred at the origin, or -1.
float sphereFar(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c;
  return q < 0. ? -1. : -b + sqrt(q);
}
float sphereNear(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c;
  if (q < 0.) return -1.;
  float s = sqrt(q);
  return c > 0. ? (b < 0. ? c / (-b + s) : -1.) : -b + s;
}
vec2 transmittanceUv(float r, float mu) {
  float H = sqrt(RT * RT - RG * RG);
  float rho = sqrt(max(0., r * r - RG * RG));
  float q = r * r * (mu * mu - 1.) + RT * RT;
  float d = max(0., -r * mu + sqrt(max(q, 0.)));
  float dmin = RT - r, dmax = rho + H;
  vec2 uv = vec2((d - dmin) / max(dmax - dmin, 1e-4), rho / H);
  return vec2(.5 / 256., .5 / 64.) + uv * vec2(255. / 256., 63. / 64.);
}
uniform sampler2D transmittanceTable;
uniform sampler2D scatteringTable;
uniform sampler2D irradianceTable;
// Sun visibility over the planet's edge, softened across the solar disc.
float horizonShade(float r, float mu) {
  float h = -sqrt(max(0., 1. - (RG / r) * (RG / r)));
  return smoothstep(h - .0047, h + .0047, mu);
}
vec3 sunTransmittance(float r, float mu) {
  return texture2D(transmittanceTable, transmittanceUv(r, mu)).rgb * horizonShade(r, mu);
}
vec2 tableUv(float r, float mu, vec2 size) {
  vec2 uv = vec2(mu * .5 + .5, clamp((r - RG) / (RT - RG), 0., 1.));
  return (.5 + uv * (size - 1.)) / size;
}
vec3 multiScattering(float r, float mu) { return texture2D(scatteringTable, tableUv(r, mu, vec2(32.))).rgb; }
vec3 skyIrradiance(float r, float mu) { return texture2D(irradianceTable, tableUv(r, mu, vec2(64., 16.))).rgb; }
`

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

const transmittanceShader = /* glsl */ `
${atmosphereGLSL}
varying vec2 vUv;
void main(){
  vec2 uv = (vUv - vec2(.5 / 256., .5 / 64.)) / vec2(255. / 256., 63. / 64.);
  float H = sqrt(RT * RT - RG * RG), rho = H * uv.y;
  float r = sqrt(rho * rho + RG * RG);
  float dmin = RT - r, dmax = rho + H, d = dmin + uv.x * (dmax - dmin);
  float mu = d == 0. ? 1. : clamp((H * H - rho * rho - d * d) / (2. * r * d), -1., 1.);
  vec3 o = vec3(0., r, 0.), dir = vec3(sqrt(1. - mu * mu), mu, 0.);
  float t = max(0., sphereFar(o, dir, RT));
  vec3 depth = vec3(0.);
  for (int i = 0; i < 64; i++) {
    float s = (float(i) + .5) / 64. * t;
    depth += medium(length(o + dir * s) - RG).ext * t / 64.;
  }
  gl_FragColor = vec4(exp(-depth), 1.);
}`

// Hillaire (2020) §5.5: second-order isotropic scattering summed as a geometric series.
const scatteringShader = /* glsl */ `
${atmosphereGLSL}
varying vec2 vUv;
uniform float albedo;
void main(){
  vec2 uv = clamp((vUv * 32. - .5) / 31., 0., 1.);
  float muS = uv.x * 2. - 1.;
  float r = RG + max(uv.y, .002) * (RT - RG);
  vec3 o = vec3(0., r, 0.), sun = vec3(0., muS, sqrt(1. - muS * muS));
  vec3 lum = vec3(0.), fms = vec3(0.);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) {
    float ct = 1. - 2. * (float(i) + .5) / 8., st = sqrt(1. - ct * ct), ph = 2. * PI * (float(j) + .5) / 8.;
    vec3 d = vec3(st * cos(ph), ct, st * sin(ph));
    float tg = sphereNear(o, d, RG);
    float tmax = tg > 0. ? tg : sphereFar(o, d, RT);
    vec3 thr = vec3(1.);
    float dt = tmax / 20.;
    for (int k = 0; k < 20; k++) {
      vec3 p = o + d * (float(k) + .5) * dt;
      float pr = length(p);
      Medium m = medium(pr - RG);
      vec3 st2 = exp(-m.ext * dt);
      vec3 sc = m.ray + m.mie;
      vec3 S = sunTransmittance(pr, dot(p / pr, sun)) * sc / (4. * PI);
      vec3 E = max(m.ext, vec3(1e-9));
      lum += thr * (S - S * st2) / E;
      fms += thr * (sc - sc * st2) / E;
      thr *= st2;
    }
    if (tg > 0.) {
      vec3 p = o + d * tg, n = normalize(p);
      float ms = dot(n, sun);
      lum += thr * sunTransmittance(RG, ms) * max(ms, 0.) * albedo / PI;
    }
  }
  lum /= 64.;
  fms /= 64.;
  gl_FragColor = vec4(lum / (1. - fms), 1.);
}`

// Irradiance on a horizontal surface from the whole sky (single + multiple scattering), per unit sun illuminance.
const irradianceShader = /* glsl */ `
${atmosphereGLSL}
varying vec2 vUv;
void main(){
  vec2 uv = clamp((vUv * vec2(64., 16.) - .5) / vec2(63., 15.), 0., 1.);
  float muS = uv.x * 2. - 1.;
  float r = RG + max(uv.y, .001) * (RT - RG);
  vec3 o = vec3(0., r, 0.), sun = vec3(0., muS, sqrt(1. - muS * muS));
  vec3 E = vec3(0.);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 16; j++) {
    // Cosine-weighted hemisphere: each direction carries pi / count.
    float u = (float(i) + .5) / 8., ph = 2. * PI * (float(j) + .5) / 16.;
    float ct = sqrt(1. - u), st = sqrt(u);
    vec3 d = vec3(st * cos(ph), ct, st * sin(ph));
    float tg = sphereNear(o, d, RG);
    float tmax = tg > 0. ? tg : sphereFar(o, d, RT);
    float nu = dot(d, sun);
    vec3 thr = vec3(1.), L = vec3(0.);
    float dt = tmax / 16.;
    for (int k = 0; k < 16; k++) {
      vec3 p = o + d * (float(k) + .5) * dt;
      float pr = length(p);
      Medium m = medium(pr - RG);
      vec3 st2 = exp(-m.ext * dt);
      float ms = dot(p / pr, sun);
      vec3 S = sunTransmittance(pr, ms) * (m.ray * rayleighPhase(nu) + m.mie * miePhase(nu)) + multiScattering(pr, ms) * (m.ray + m.mie);
      L += thr * (S - S * st2) / max(m.ext, vec3(1e-9));
      thr *= st2;
    }
    E += L;
  }
  gl_FragColor = vec4(E * PI / 128., 1.);
}`

export interface AtmosphereTables {
  targets: Record<'transmittance' | 'scattering' | 'irradiance', T.WebGLRenderTarget>
  transmittance: T.Texture
  scattering: T.Texture
  irradiance: T.Texture
  dispose(): void
}
/** Bakes the three lookup tables once; a few milliseconds of GPU time. */
export function bakeAtmosphere(renderer: T.WebGLRenderer): AtmosphereTables {
  const target = (w: number, h: number) =>
    new T.WebGLRenderTarget(w, h, {
      type: T.HalfFloatType,
      format: T.RGBAFormat,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
      wrapS: T.ClampToEdgeWrapping,
      wrapT: T.ClampToEdgeWrapping,
    })
  const transmittance = target(256, 64),
    scattering = target(32, 32),
    irradiance = target(64, 16)
  // Each pass binds only the tables it reads, never the one it writes.
  const passes = [
    [transmittance, transmittanceShader, {}],
    [
      scattering,
      scatteringShader,
      { transmittanceTable: { value: transmittance.texture }, albedo: { value: 0.3 } },
    ],
    [
      irradiance,
      irradianceShader,
      {
        transmittanceTable: { value: transmittance.texture },
        scatteringTable: { value: scattering.texture },
      },
    ],
  ] as const
  const quad = new FullScreenQuad()
  const previous = renderer.getRenderTarget()
  for (const [rt, fragmentShader, uniforms] of passes) {
    const material = new T.ShaderMaterial({
      uniforms: { ...uniforms },
      vertexShader: vertex,
      fragmentShader,
      depthTest: false,
    })
    quad.material = material
    renderer.setRenderTarget(rt)
    quad.render(renderer)
    material.dispose()
  }
  renderer.setRenderTarget(previous)
  quad.dispose()
  return {
    targets: { transmittance, scattering, irradiance },
    transmittance: transmittance.texture,
    scattering: scattering.texture,
    irradiance: irradiance.texture,
    dispose() {
      transmittance.dispose()
      scattering.dispose()
      irradiance.dispose()
    },
  }
}

/** Illuminance on level sea-level ground per unit solar illuminance (luminance-weighted), as a function of the cosine of
 * the sun's zenith angle: direct sun through the transmittance table plus the sky-irradiance table. Read back from the
 * GPU once; falls back to an analytic fit if the tables cannot be read. */
export function groundLight(renderer: T.WebGLRenderer, tables: AtmosphereTables): (mu: number) => number {
  const lum = (b: Uint16Array, i: number) =>
    0.2126 * T.DataUtils.fromHalfFloat(b[i * 4]) +
    0.7152 * T.DataUtils.fromHalfFloat(b[i * 4 + 1]) +
    0.0722 * T.DataUtils.fromHalfFloat(b[i * 4 + 2])
  const fallback = (mu: number) =>
    Math.max(mu, 0) ** 1.2 * 0.9 + 0.08 * Math.min(1, Math.max(0, (mu + 0.15) / 0.45))
  try {
    const t = new Uint16Array(256 * 4),
      e = new Uint16Array(64 * 4)
    renderer.readRenderTargetPixels(tables.targets.transmittance, 0, 0, 256, 1, t)
    renderer.readRenderTargetPixels(tables.targets.irradiance, 0, 0, 64, 1, e)
    const trans = Array.from({ length: 256 }, (_, i) => lum(t, i)),
      sky = Array.from({ length: 64 }, (_, i) => lum(e, i))
    if (!(trans[0] > 0.5 && sky[63] > 0.01) || trans.some(Number.isNaN)) return fallback
    const RG = 6360,
      RT = 6460,
      H = Math.sqrt(RT * RT - RG * RG)
    const at = (a: number[], x: number) => {
      const i = Math.min(a.length - 2, Math.max(0, Math.floor(x)))
      const f = Math.min(1, Math.max(0, x - i))
      return a[i] * (1 - f) + a[i + 1] * f
    }
    return (mu: number) => {
      const d = -RG * mu + Math.sqrt(RG * RG * (mu * mu - 1) + RT * RT)
      const direct = at(trans, ((d - (RT - RG)) / (H - (RT - RG))) * 255) * Math.max(mu, 0)
      const shade = Math.min(1, Math.max(0, (mu + 0.0047) / 0.0094))
      return direct * shade + at(sky, (mu * 0.5 + 0.5) * 63)
    }
  } catch {
    return fallback
  }
}
