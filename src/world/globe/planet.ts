import * as T from 'three'
import { atmosphereGLSL, type AtmosphereTables } from './atmosphere'

/** Full-screen pass for the whole planet: every pixel casts a ray from the camera against an exact sphere, so the
 * horizon curves correctly at any altitude and nothing is tessellated. Output is HDR radiance in RGB and the
 * transmittance toward the background in alpha; blending keeps the star field behind the thin limb. */
export const vertexRay = /* glsl */ `
uniform mat4 rayProjection;
uniform mat4 rayWorld;
varying vec3 vRay;
void main(){
  vec4 v = rayProjection * vec4(position.xy, 1., 1.);
  vRay = (rayWorld * vec4(v.xyz / v.w, 0.)).xyz;
  gl_Position = vec4(position.xy, 0., 1.);
}`

export const noiseGLSL = /* glsl */ `
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float hash3(vec3 c) { return float(pcg3(uvec3(ivec3(c) + 32768)).x) * (1. / 4294967296.); }
vec3 grad3(vec3 c) { return vec3(pcg3(uvec3(ivec3(c) + 32768))) * (2. / 4294967296.) - 1.; }
// Gradient noise remapped to about 0…1: no grid-aligned blobs.
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  const vec3 X = vec3(1, 0, 0), Y = vec3(0, 1, 0), Z = vec3(0, 0, 1);
  float n = mix(
    mix(mix(dot(grad3(i), f), dot(grad3(i + X), f - X), u.x),
        mix(dot(grad3(i + Y), f - Y), dot(grad3(i + X + Y), f - X - Y), u.x), u.y),
    mix(mix(dot(grad3(i + Z), f - Z), dot(grad3(i + X + Z), f - X - Z), u.x),
        mix(dot(grad3(i + Y + Z), f - Y - Z), dot(grad3(i + X + Y + Z), f - X - Y - Z), u.x), u.y),
    u.z);
  return n * .75 + .5;
}
// Fractal noise on the unit sphere, base wavelength in km; octaves finer than two pixels fade out.
float fbm(vec3 n, float wave, float foot, int octaves) {
  float s = 0., w = .5, total = 0.;
  float f = 6360. / wave;
  for (int i = 0; i < 9; i++) {
    if (i >= octaves) break;
    float k = smoothstep(2. * foot, 4. * foot, wave);
    if (k <= 0.) break;
    s += w * k * (vnoise(n * f + float(i) * 17.31) - .5);
    total += w;
    w *= .5; f *= 2.03; wave /= 2.03;
  }
  return s / max(total, 1e-3);
}`

const fragment = /* glsl */ `
${atmosphereGLSL}
${noiseGLSL}
uniform vec3 camPos;
uniform float camC;
uniform vec3 sunDir;
uniform float sunLux;
uniform float sunDisc;
uniform sampler2D day;
uniform sampler2D relief;
uniform sampler2D lights;
uniform sampler2D clouds;
uniform float ready;
uniform int steps;
uniform float drift;
uniform float time;
uniform float lightsGain;
uniform float bump;
uniform float cloudKm;
uniform float cloudOn;
uniform float shellNear;
uniform int detail;
uniform vec4 clearing;
uniform float regionOn;
uniform vec2 rCenter;
uniform float rSpan;
uniform sampler2D rColor;
uniform sampler2D rHeight;
uniform sampler2D rMask;
uniform float rCell;
uniform float rN;
uniform float rHasColor;
uniform sampler2D rPhoto;
uniform float rHasPhoto;
varying vec3 vRay;

struct Hit { vec3 n; vec3 east; vec3 north; vec2 uv; vec2 dx; vec2 dy; vec3 px; vec3 py; float foot; };
Hit hit(vec3 p, vec3 d, float tu, vec3 ddx, vec3 ddy) {
  Hit h;
  h.n = normalize(p);
  float cl = max(length(h.n.xz), 1e-5);
  h.east = vec3(h.n.z, 0., -h.n.x) / cl;
  h.north = cross(h.n, h.east);
  h.uv = vec2(atan(-h.n.z, h.n.x) * (.5 / PI) + .5, .5 - asin(clamp(h.n.y, -1., 1.)) / PI);
  float nd = dot(h.n, d);
  nd = nd < 0. ? min(nd, -.02) : max(nd, .02);
  h.px = tu * (ddx - d * dot(h.n, ddx) / nd);
  h.py = tu * (ddy - d * dot(h.n, ddy) / nd);
  h.dx = vec2(dot(h.px, h.east) / (2. * PI * cl), -dot(h.px, h.north) / PI);
  h.dy = vec2(dot(h.py, h.east) / (2. * PI * cl), -dot(h.py, h.north) / PI);
  h.foot = max(1e-3, max(length(h.px), length(h.py)) * RG);
  return h;
}
vec3 spin(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z); }

// Clouds at a unit position: x opacity, y optical density for shading. Far away the 2002 Blue Marble cloud map is
// used as coverage directly; closer in, fractal detail decides where inside each map texel the cloud is, with the map
// value as the covered fraction, so cloud fields keep crisp cells and edges at any altitude.
vec2 cloud(vec3 n, vec2 dx, vec2 dy, float foot, int octaves) {
  vec3 m = spin(n, drift);
  vec2 uv = vec2(atan(-m.z, m.x) * (.5 / PI) + .5, .5 - asin(clamp(m.y, -1., 1.)) / PI);
  float k = detail > 0 ? smoothstep(2. * foot, 6. * foot, 24.) : 0.;
  if (detail > 0) {
    // Slow domain warp: map clouds shear and curl instead of sitting as bilinear blobs.
    vec3 q = m * 110. + vec3(time * .002, 0., 0.);
    uv += (vec2(vnoise(q), vnoise(q + 31.7)) - .5) * vec2(.0016, .0028);
  }
  float c = clamp((textureGrad(clouds, uv, dx, dy).r - .06) * 1.25, 0., 1.);
  if (clearing.w > 0.) {
    // A ragged break in the clouds over the destination, never a clean circle.
    float r = acos(clamp(dot(n, clearing.xyz), -1., 1.)) / clearing.w;
    c *= 1. - .78 * (1. - smoothstep(.35, 1.15, r + (vnoise(n * 254.) - .5) * .9));
  }
  float e = k > 0. ? fbm(m + vec3(0., time * .0004, 0.), 16., foot, octaves) : 0.;
  // Fractal erosion: edges fray and thin cloud breaks into wisps, thick decks stay whole and carry relief.
  float d = c + e * 1.9 * k;
  float soft = c * c * (3. - 2. * c) * .35 + c * .65;
  // Thin cloud stays a translucent veil; only real cover breaks into cells.
  return vec2(mix(soft, smoothstep(.2, .68, d), k * smoothstep(.08, .4, c)), d);
}

vec3 ggxSun(vec3 N, vec3 V, vec3 L, float a, float f0) {
  vec3 H = normalize(L + V);
  float NoL = max(dot(N, L), 0.), NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, H), 0.), VoH = max(dot(V, H), 0.);
  float a2 = a * a, q = NoH * NoH * (a2 - 1.) + 1.;
  float D = a2 / (PI * q * q);
  float vis = .5 / (NoL * sqrt(NoV * NoV * (1. - a2) + a2) + NoV * sqrt(NoL * NoL * (1. - a2) + a2) + 1e-5);
  float F = f0 + (1. - f0) * pow(1. - VoH, 5.);
  return vec3(D * vis * F * NoL);
}

// Integrates in-scattered light over [ta, tb], samples packed toward the lower (denser) end.
void scatter(vec3 o, vec3 d, float ta, float tb, int n, float nu, inout vec3 L, inout vec3 thr) {
  if (tb <= ta || n <= 0) return;
  bool denseEnd = length(o + d * tb) < length(o + d * ta);
  float span = tb - ta, pr = rayleighPhase(nu), pm = miePhase(nu);
  float prev = ta;
  for (int i = 0; i < 64; i++) {
    if (i >= n) break;
    float u1 = float(i + 1) / float(n), um = (float(i) + .5) / float(n);
    float t1 = denseEnd ? ta + span * (1. - (1. - u1) * (1. - u1)) : ta + span * u1 * u1;
    float tm = denseEnd ? ta + span * (1. - (1. - um) * (1. - um)) : ta + span * um * um;
    float dt = t1 - prev;
    prev = t1;
    vec3 p = o + d * tm;
    float r = length(p);
    Medium m = medium(r - RG);
    vec3 st = exp(-m.ext * dt);
    float ms = dot(p, sunDir) / r;
    vec3 S = sunLux * (sunTransmittance(r, ms) * (m.ray * pr + m.mie * pm) + multiScattering(r, ms) * (m.ray + m.mie));
    L += thr * (S - S * st) / max(m.ext, vec3(1e-9));
    thr *= st;
  }
}

vec3 cloudShade(Hit h, float d, float a, bool below) {
  float rc = RG + cloudKm, mu = dot(h.n, sunDir);
  vec3 tan_ = sunDir - h.n * mu;
  float tl = length(tan_);
  // Self-shadow from the density gradient toward the sun: cloud-top relief, long near the terminator.
  float reach = clamp(max(h.foot * 5., 2.2 * sqrt(max(0., 1. - mu * mu)) / max(mu, .05)), .25, 60.);
  // Coarser detail is enough for the shading gradient.
  float ahead = tl > 1e-4 && a > .01 ? cloud(normalize(h.n + tan_ / tl * reach / RG), h.dx, h.dy, max(h.foot * 3., .08), 5).y : d;
  float self = 1. - .65 * clamp(ahead - d + .15, 0., 1.);
  vec3 Ts = sunTransmittance(rc, mu);
  vec3 E = Ts * clamp(mu * .85 + .15, 0., 1.) * self + skyIrradiance(rc, mu);
  vec3 Lc = .86 / PI * sunLux * E * mix(.72, 1.04, smoothstep(.25, 1.1, d));
  return below ? Lc * mix(.9, .22, a) : Lc;
}

// Street lamps: one per 32 m cell in built-up land, a point of light whose cell average is 1; resolves into a mean
// once a pixel covers a whole cell, so it never aliases.
float lamps(vec2 xz, float foot) {
  vec2 g = xz / 32., c = floor(g), f = fract(g);
  vec2 o = vec2(hash3(vec3(c, 3.)), hash3(vec3(c, 5.))) * .7 + .15;
  float r = max(foot * 1.2, 2.5) / 32.;
  float lit = step(.35, hash3(vec3(c, 7.))) / .65;
  float point = lit * exp(-dot(f - o, f - o) / (r * r)) / (PI * r * r);
  return mix(min(point, 80.), 1., smoothstep(14., 40., foot));
}

vec3 regionSlope(vec2 uv) {
  vec2 e = vec2(1. / rN, 0.);
  float hx = texture2D(rHeight, uv + e.xy).r - texture2D(rHeight, uv - e.xy).r;
  float hz = texture2D(rHeight, uv + e.yx).r - texture2D(rHeight, uv - e.yx).r;
  return vec3(hx / (2. * rCell), -hz / (2. * rCell), 0.);
}

vec3 surface(Hit h, vec3 d) {
  vec3 n = h.n, V = -d;
  float mu = dot(n, sunDir);
  vec3 albedo = textureGrad(day, h.uv, h.dx, h.dy).rgb;
  vec3 rel = textureGrad(relief, h.uv, h.dx, h.dy).rgb;
  float water = smoothstep(.3, .7, rel.b);
  vec2 s = (rel.rg - 128. / 255.) / (127. / 255.);
  s = sign(s) * s * s * .6;
  float lv = textureGrad(lights, h.uv, h.dx, h.dy).r;
  float urban = 1., built = 0., lampLight = 1.;
  // Regional land cover and relief under the last part of the descent.
  if (regionOn > 0.) {
    float lon = (h.uv.x - .5) * 360., lat = (.5 - h.uv.y) * 180.;
    float dl = mod(lon - rCenter.x + 540., 360.) - 180.;
    vec2 xz = vec2(dl * 111.32 * cos(radians(rCenter.y)), (rCenter.y - lat) * 111.32);
    vec2 ruv = xz / rSpan + .5;
    float edge = length(xz) / (.5 * rSpan) + (vnoise(h.n * 900.) - .5) * .25;
    float w = regionOn * (1. - smoothstep(.55, .95, edge)) * step(max(abs(xz.x), abs(xz.y)), .5 * rSpan);
    if (w > 0.) {
      vec2 rdx = vec2(dot(h.px, h.east), -dot(h.px, h.north)) * RG / rSpan;
      vec2 rdy = vec2(dot(h.py, h.east), -dot(h.py, h.north)) * RG / rSpan;
      vec2 guv = (ruv * (rN - 1.) + .5) / rN;
      float rw = texture2D(rMask, guv).r;
      if (rHasColor > 0.) {
        vec3 rc = textureGrad(rColor, ruv, rdx, rdy).rgb;
        vec3 low = textureLod(rColor, ruv, 5.).rgb;
        vec3 ratio = clamp(rc / max(low, vec3(.004)), .3, 2.6);
        vec3 local = mix(albedo * ratio, rc, .3);
        albedo = mix(albedo, local, w * (1. - water * .6));
        if (rHasPhoto > 0.) {
          // The aerial photograph colours dry land only; classification below still reads the land-cover picture.
          vec3 pc = textureGrad(rPhoto, ruv, rdx, rdy).rgb;
          albedo = mix(albedo, pc, w * rHasPhoto * .85 * (1. - smoothstep(.2, .6, rw)));
        }
        float lum = dot(pow(rc, vec3(1. / 2.2)), vec3(.3, .55, .15));
        built = w * smoothstep(.36, .5, lum);
        // At night the land-cover picture places the light: arterials as lines, built-up land as street lamps.
        lampLight = lamps(xz * 1000., h.foot * 1000.);
        urban = mix(1., smoothstep(.6, .74, lum) * 3.2 + built * (.45 + .75 * smoothstep(.5, .58, lum)) * lampLight, w);
        vec3 wc = vec3(33., 58., 77.) / 255.;
        rw = max(rw, 1. - smoothstep(.035, .09, distance(pow(rc, vec3(1. / 2.2)), wc)));
      }
      water = mix(water, smoothstep(.35, .65, rw), w);
      s = mix(s, regionSlope(guv).xy, w);
    }
  }
  float land = 1. - water;
  vec3 N = normalize(n - bump * land * (s.x * h.east + s.y * h.north));
  float sparkle = 1.;
  if (detail > 0) {
    // Unresolved ground texture: fractal mottling everywhere, block mosaic in built-up land.
    float g = fbm(n, 1.2, h.foot, detail > 1 ? 6 : 4);
    float near = 1. - smoothstep(.012, .045, h.foot);
    float blocks = hash3(floor(n * (6360. / .11))) - .5;
    albedo *= 1. + land * (g * .9 + built * near * blocks * .35);
    // Outside the regional pack, magnified Black Marble pixels break into clusters instead of smooth blobs.
    sparkle = mix(1., max(0., 1. + g * 2.2), (1. - smoothstep(.3, 1.5, h.foot)) * (1. - regionOn));
  }
  albedo = mix(vec3(dot(albedo, vec3(.2126, .7152, .0722))), albedo, .86);
  albedo = mix(vec3(.004, .012, .03), albedo, ready);
  water = mix(1., water, ready);
  // Light reaching the ground: atmosphere, planet shadow and cloud shadow.
  vec3 Ts = sunTransmittance(RG, mu);
  float shade = 1.;
  if (cloudOn > 0. && mu > 0.) {
    float reach = min(cloudKm / max(mu, .03), 90.) / RG;
    vec3 tan_ = sunDir - n * mu;
    float tl = length(tan_);
    if (tl > 1e-4) shade = 1. - .72 * cloudOn * cloud(normalize(n + tan_ / tl * reach * sqrt(1. - mu * mu)), h.dx, h.dy, max(h.foot * 4., .25), 3).x;
  }
  vec3 Esun = sunLux * Ts * shade;
  vec3 Esky = sunLux * skyIrradiance(RG, mu) * mix(1., .6, 1. - shade);
  vec3 Lg = albedo / PI * (Esun * max(dot(N, sunDir), 0.) + Esky);
  // Open water: dark body, rough sun glint, Fresnel sky.
  float NoV = max(dot(n, V), 1e-3);
  float Fv = .02 + .98 * pow(1. - NoV, 5.);
  vec3 body = max(albedo, vec3(.0035, .011, .028));
  vec3 Lw = body / PI * (Esun * max(mu, 0.) + Esky) * (1. - Fv)
    + Esun * ggxSun(n, V, sunDir, .2, .02)
    + Fv * sunLux * skyIrradiance(RG, mu) / PI * 1.15;
  vec3 L = mix(Lg, Lw, water);
  // City lights: Black Marble radiance, sodium to LED colour, on after sunset.
  float night = 1. - smoothstep(-.09, .01, mu);
  vec3 tint = mix(vec3(1., .46, .16), vec3(1., .78, .55), smoothstep(.35, .95, lv));
  L += lightsGain * night * lv * lv * urban * sparkle * tint * land * ready;
  return L;
}

void main(){
  vec3 d = normalize(vRay);
  vec3 ddx = dFdx(d), ddy = dFdy(d);
  vec3 o = camPos * RG;
  vec3 L = vec3(0.), thr = vec3(1.);
  float b = dot(o, d), nu = dot(d, sunDir);
  float qT = b * b - (dot(o, o) - RT * RT);
  bool ground = false;
  if (qT > 0.) {
    float sT = sqrt(qT);
    float ta = max(-b - sT, 0.), tb = -b + sT;
    if (tb > 0.) {
      float cG = camC * RG * RG, qG = b * b - cG;
      float tg = qG > 0. && b < 0. ? cG / (-b + sqrt(qG)) : -1.;
      ground = tg > 0.;
      float te = ground ? tg : tb;
      float rc = RG + cloudKm, cC = dot(o, o) - rc * rc, qC = b * b - cC, tc = -1.;
      bool below = cC < 0.;
      if (qC > 0.) tc = below ? -b + sqrt(qC) : (b < 0. ? cC / (-b + sqrt(qC)) : -1.);
      bool crosses = cloudOn > 0. && tc > ta && tc < te;
      float tm = -b;
      int n0 = crosses ? steps / 2 : steps;
      float t0 = ta, t1 = crosses ? tc : te;
      if (tm > t0 && tm < t1) {
        scatter(o, d, t0, tm, n0 / 2, nu, L, thr);
        scatter(o, d, tm, t1, n0 - n0 / 2, nu, L, thr);
      } else scatter(o, d, t0, t1, n0, nu, L, thr);
      if (crosses) {
        Hit hc = hit(camPos + d * (tc / RG), d, tc / RG, ddx, ddy);
        vec2 cc = cloud(hc.n, hc.dx, hc.dy, hc.foot, detail > 1 ? 8 : 5);
        float a = cc.x * cloudOn * ready;
        L += thr * a * cloudShade(hc, cc.y, a, below);
        thr *= 1. - a;
        int n1 = steps - n0;
        if (tm > tc && tm < te) {
          scatter(o, d, tc, tm, n1 / 2, nu, L, thr);
          scatter(o, d, tm, te, n1 - n1 / 2, nu, L, thr);
        } else scatter(o, d, tc, te, n1, nu, L, thr);
      }
      // Under an opaque cloud the ground cannot be seen: skip it.
      if (ground && max(thr.r, max(thr.g, thr.b)) > .002) L += thr * surface(hit(camPos + d * (tg / RG), d, tg / RG, ddx, ddy), d);
    }
  }
  float fog = 0.;
  if (shellNear > 0. && cloudOn > 0.) {
    // Inside the cloud deck: the cloud at the camera's position wraps the view.
    vec3 nc = normalize(camPos);
    float mu = dot(nc, sunDir);
    fog = cloud(nc, vec2(0.), vec2(0.), .03, 6).x * shellNear * cloudOn;
    vec3 inside = .86 / PI * sunLux * (sunTransmittance(RG + cloudKm, mu) * max(mu, 0.) * .5 + skyIrradiance(RG + cloudKm, mu));
    L = mix(L, inside, fog);
  }
  if (!ground) {
    // Solar disc with limb darkening, seen through whatever atmosphere lies in front of it.
    float ang = sqrt(max(0., 2. * (1. - nu)));
    const float R = .00465;
    float u = clamp(ang / R, 0., 1.);
    float disc = (1. - smoothstep(.92, 1.08, ang / R)) * (.4 + .6 * sqrt(1. - u * u));
    L += thr * sunDisc * disc;
  }
  // Bright sky hides the stars behind it.
  float sky = dot(L, vec3(.2126, .7152, .0722));
  gl_FragColor = vec4(L, ground ? 0. : (1. - fog) * dot(thr, vec3(1. / 3.)) / (1. + 60. * sky));
}`

export function planetMaterial(tables: AtmosphereTables) {
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  blank.needsUpdate = true
  const uniforms = {
    rayProjection: { value: new T.Matrix4() },
    rayWorld: { value: new T.Matrix4() },
    transmittanceTable: { value: tables.transmittance },
    scatteringTable: { value: tables.scattering },
    irradianceTable: { value: tables.irradiance },
    camPos: { value: new T.Vector3(0, 0, 3) },
    camC: { value: 8 },
    sunDir: { value: new T.Vector3(1, 0, 0) },
    sunLux: { value: 10 },
    sunDisc: { value: 4000 },
    day: { value: blank as T.Texture },
    relief: { value: blank as T.Texture },
    lights: { value: blank as T.Texture },
    clouds: { value: blank as T.Texture },
    ready: { value: 0 },
    steps: { value: 24 },
    drift: { value: 0 },
    time: { value: 0 },
    lightsGain: { value: 1.7 },
    bump: { value: 9 },
    cloudKm: { value: 4.2 },
    cloudOn: { value: 0 },
    shellNear: { value: 0 },
    detail: { value: 1 },
    clearing: { value: new T.Vector4(0, 1, 0, -1) },
    regionOn: { value: 0 },
    rCenter: { value: new T.Vector2() },
    rSpan: { value: 80 },
    rColor: { value: blank as T.Texture },
    rHeight: { value: blank as T.Texture },
    rMask: { value: blank as T.Texture },
    rCell: { value: 312 },
    rN: { value: 257 },
    rHasColor: { value: 0 },
    rPhoto: { value: blank as T.Texture },
    rHasPhoto: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertexRay,
    fragmentShader: fragment,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.OneFactor,
    blendDst: T.SrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  })
  return { material, uniforms, blank }
}
export type PlanetUniforms = ReturnType<typeof planetMaterial>['uniforms']
