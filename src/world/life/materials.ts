import * as T from 'three'
import { patch, type Patch } from '../env/patch'
import { noiseGLSL, noiseTexture } from '../env/noise'
import { LAMPS, type LifeUniforms } from './uniforms'

/** Street-life shading. Every material is a three lit material extended through the same hook points as
 * `patch()` (env/patch.ts); with the city's environment uniforms it goes through `patch()` itself, without them
 * (dev harnesses, a caller that does not pass them) through the local equivalent below, which keeps three's own fog
 * and shadows. Either way it reads `scene.environment` for reflections. */

let liteNoise: T.Texture | null = null
const fallback = {
  lifeField: { value: null } as T.IUniform<T.Texture | null>,
  lifeFieldBox: { value: new T.Vector4() },
  lifeLampColor: { value: new T.Color(1, 0.84, 0.64) },
}
const lifeRecord = (u: LifeUniforms) => ({
  lifeTime: u.lifeTime,
  lifeNight: u.lifeNight,
  lifeWet: u.lifeWet,
  lifeLamp: u.lifeLamp,
  lifeBeam: u.lifeBeam,
  lifeField: u.lifeField ?? fallback.lifeField,
  lifeFieldBox: u.lifeFieldBox ?? fallback.lifeFieldBox,
  lifeLampColor: u.lifeLampColor ?? fallback.lifeLampColor,
})

/** Street lamp photometry, shared by the per-pixel lamps (lampGLSL) and the light field (streetscape.ts) so a lamp
 * handed from one to the other does not change what it lights. A full cut-off cobra head: intensity by the cosine
 * of the angle from the nadir, wider than a Lambert lobe so the light is thrown along the street (a bright pool
 * under the head, a fifth of it 20 m away), nothing above about 80°; and the reach (m²) beyond which a lamp no longer counts. */
export const lampPhotometryGLSL = /* glsl */ `
float lifeLampI(float c){ return ( .45 + 1.1 * ( 1. - c * c ) ) * smoothstep( .15, .35, c ); }
float lifeLampWin(float d2){ return 1. - smoothstep( 1000., 2025., d2 ); }
`

/** Light from street lamps and shopfronts after dark, and from the traveler's headlights, added as radiance in the
 * emissive hook. The nearest lamps (lifeLamp) are evaluated in full: Lambert diffuse plus a microfacet highlight
 * stretched toward the viewer, so wet asphalt shows the long streak under each lamp; every other lamp and the
 * shopfront spill come from the light field as diffuse light, full on surfaces facing up and half on walls. Uses
 * the material's diffuse colour, roughness and metalness. */
export const lampGLSL = /* glsl */ `
uniform vec4 lifeLamp[${LAMPS}];
uniform vec4 lifeBeam[4];
uniform sampler2D lifeField;
uniform vec4 lifeFieldBox;
uniform vec3 lifeLampColor;
${lampPhotometryGLSL}
vec3 lifeLamps(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float metal){
  vec3 sum = vec3(0.);
  vec3 kd = albedo * (1. - metal) * .3183099;
  vec3 f0 = mix(vec3(.04), albedo, metal);
  float nv = max(dot(N, V), .06);
  vec3 tv = V - N * dot(V, N);
  vec3 tt = dot(tv, tv) > 1e-6 ? normalize(tv) : normalize(cross(N, vec3(.37, .41, .83)));
  vec3 tb = cross(N, tt);
  float al = max(rough * rough, .002);
  float at = al * 4. + .08, ab = al * .3 + .005;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 l = lifeLamp[i];
    if (l.w <= 0.) continue;
    vec3 L = l.xyz - P;
    float d2 = max(dot(L, L), .04);
    L *= inversesqrt(d2);
    float E = l.w * lifeLampI(L.y) * lifeLampWin(d2) / d2;
    if (E <= 0.) continue;
    float nl = dot(N, L);
    vec3 H = normalize(L + V);
    float hn = max(dot(H, N), .05);
    float x = dot(H, tt) / at, y = dot(H, tb) / ab;
    float D = min(exp(-(x * x + y * y) / (hn * hn)) / (3.14159 * at * ab * hn * hn * hn * hn), 60.);
    vec3 F = f0 + (1. - f0) * pow(1. - clamp(dot(V, H), 0., 1.), 5.);
    sum += lifeLampColor * E * (kd * max(nl, 0.) + F * D * smoothstep(0., .12, nl) / (4. * nv));
  }
  vec2 fu = (P.xz - lifeFieldBox.xy) * lifeFieldBox.z;
  vec2 fe = smoothstep(0., .04, fu) * smoothstep(0., .04, 1. - fu);
  vec3 field = textureLod(lifeField, clamp(fu, 0., 1.), 0.).rgb * (lifeFieldBox.w * fe.x * fe.y);
  sum += field * kd * clamp(.5 + .5 * N.y, 0., 1.);
  for (int i = 0; i < 2; i++) {
    vec4 a = lifeBeam[i * 2], b = lifeBeam[i * 2 + 1];
    if (a.w <= 0.) continue;
    vec3 L = a.xyz - P;
    float d2 = dot(L, L);
    L *= inversesqrt(d2);
    float cone = smoothstep(b.w, b.w + .08, dot(-L, b.xyz));
    float att = a.w * cone / (d2 + 1.) * (1. - smoothstep(1600., 2500., d2));
    float nl = max(dot(N, L), 0.);
    vec3 H = normalize(L + V);
    float shin = min(2. / max(1e-3, pow(max(rough, .04), 4.)), 4000.);
    float spec = pow(max(dot(N, H), 0.), shin) * (shin + 8.) / 25.13;
    sum += vec3(1., .97, .92) * att * nl * (albedo / 3.14159 + vec3(.04) * spec);
  }
  return sum;
}
`

/** Apply a Patch to a material, plus optional raw edits before (`pre`) and after (`post`) the hook replacements. */
export function lifeShade<M extends T.MeshStandardMaterial>(
  material: M,
  u: LifeUniforms,
  p: Patch & { lamps?: boolean },
  edit: { pre?: (s: T.WebGLProgramParametersWithUniforms) => void; post?: (s: T.WebGLProgramParametersWithUniforms) => void } = {},
): M {
  const uniforms = { ...lifeRecord(u), ...(p.uniforms ?? {}) }
  if (p.lamps !== false)
    p = {
      ...p,
      fragmentPars: (p.fragmentPars ?? '') + lampGLSL,
      emissive:
        (p.emissive ?? '') +
        `\ntotalEmissiveRadiance += lifeLamps( vWorld, normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ), eyeDir, diffuseColor.rgb, roughnessFactor, metalnessFactor );`,
    }
  if (u.env) {
    patch(material, u.env, { ...p, uniforms })
    const inner = material.onBeforeCompile
    material.onBeforeCompile = (s, r) => {
      edit.pre?.(s)
      inner.call(material, s, r)
      edit.post?.(s)
    }
    return material
  }
  liteNoise ??= noiseTexture()
  material.onBeforeCompile = (shader) => {
    edit.pre?.(shader)
    Object.assign(shader.uniforms, uniforms, { noiseMap: { value: liteNoise } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWorldNormal;\n${p.vertexPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${p.preVertex ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.displace ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
{
  vec4 ww=vec4(transformed,1.);
  vec3 nn=objectNormal;
  #ifdef USE_INSTANCING
  ww=instanceMatrix*ww;
  nn=mat3(instanceMatrix)*nn;
  #endif
  vWorld=(modelMatrix*ww).xyz;
  vWorldNormal=normalize(mat3(modelMatrix)*nn);
}
${p.vertex ?? ''}`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWorldNormal;\n${noiseGLSL}\n${p.fragmentPars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 eyeDir=normalize(cameraPosition-vWorld);\nvec3 Nw=normalize(vWorldNormal);\n${p.surface ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.roughness ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${p.metalness ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.normal ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.emissive ?? ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${p.material ?? ''}`)
      .replace('#include <opaque_fragment>', p.mirror ? `gl_FragColor=vec4(outgoingLight,1.-.5*clamp(${p.mirror},0.,1.));` : '#include <opaque_fragment>')
    edit.post?.(shader)
  }
  material.envMapIntensity = 1.5
  material.customProgramCacheKey = () => 'life:' + p.key
  return material
}

/** Vertex attributes every street-life model carries (see kit.ts, vehicles.ts, props.ts):
 * color   vec3  linear base colour of fixed parts
 * paint   float finish: 2 rim, 1 body paint, 0 matte, −1 glass or lens, −2 chrome, −3 rubber or cloth,
 *               −4 galvanised or bare steel, −5 painted metal (street furniture)
 * glow    vec3  HDR emissive colour at full intensity
 * lamp    float channel (rig.ts Lamp) deciding how glow is switched
 * signal  vec4  per instance: x lights on, y brake, z left blink, w right blink (direct channels 8–11 read x…w)
 * coat    vec2  per instance, optional: x metallic flake 0…1, y grime 0…1 */
const vertexPars = /* glsl */ `
attribute float paint;
attribute vec3 glow;
attribute float lamp;
attribute vec4 signal;
#ifdef LIFE_COAT
attribute vec2 coat;
#endif
varying float vPaint;
varying vec3 vGlow;
varying vec3 vLocal;
varying vec2 vCoat;
`
const vertexBody = /* glsl */ `
#ifdef USE_INSTANCING_COLOR
  vec3 tint = instanceColor.rgb;
#else
  vec3 tint = vec3( 1.0 );
#endif
vColor = vec4( paint > 0.5 ? tint : color, 1.0 );
vPaint = paint;
vLocal = position;
#ifdef LIFE_COAT
vCoat = coat;
#else
vCoat = vec2( 0.0, 0.25 );
#endif
float blink = step( 0.5, fract( lifeTime * 1.5 ) );
float on = 0.0;
if ( lamp < 0.5 ) on = 0.0;
else if ( lamp < 1.5 ) on = max( signal.x, 0.03 );
else if ( lamp < 2.5 ) on = signal.x * 0.35 + signal.y;
else if ( lamp < 3.5 ) on = signal.y;
else if ( lamp < 4.5 ) on = signal.z * blink;
else if ( lamp < 5.5 ) on = signal.w * blink;
else if ( lamp < 6.5 ) on = max( lifeNight, 0.35 );
else if ( lamp < 7.5 ) on = lifeNight;
else {
  float pick = lamp < 8.5 ? signal.x : lamp < 9.5 ? signal.y : lamp < 10.5 ? signal.z : signal.w;
  on = pick * ( 0.3 + 0.7 * lifeNight );
}
vGlow = glow * on;
`
const fragmentPars = /* glsl */ `
varying float vPaint;
varying vec3 vGlow;
varying vec3 vLocal;
varying vec2 vCoat;
float lifeGrime;
`
const surface = /* glsl */ `
lifeGrime = 0.0;
#ifdef DOUBLE_SIDED
if ( !gl_FrontFacing && vPaint > -0.5 ) diffuseColor.rgb = vec3( 0.03, 0.031, 0.034 );
#endif
if ( vPaint > 0.5 && vPaint < 1.5 ) {
  // road film on the lower body and sills, heavier on some cars than others
  lifeGrime = ( 1.0 - smoothstep( 0.18, 0.62, vLocal.y ) ) * ( 0.2 + 0.8 * vCoat.y );
  float n = vnoise( vLocal.xz * 9.0 + vLocal.y * 4.0 );
  lifeGrime *= 0.6 + 0.8 * n;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.068, 0.058 ), clamp( lifeGrime, 0.0, 1.0 ) * 0.55 );
  diffuseColor.rgb *= 1.0 - 0.1 * lifeWet;
} else if ( vPaint > -0.5 && vPaint < 0.5 ) diffuseColor.rgb *= 1.0 - 0.2 * lifeWet;
else if ( vPaint < -2.5 && vPaint > -3.5 ) diffuseColor.rgb *= 1.0 - 0.25 * lifeWet;
else if ( vPaint < -3.5 ) {
  // street furniture: weathered towards the ground, scuffed paint, water darkening
  float n = vnoise( vLocal.xz * 5.0 + vLocal.y * 3.0 );
  diffuseColor.rgb *= ( 0.9 + 0.2 * n ) * ( 1.0 - 0.18 * ( 1.0 - smoothstep( 0.0, 0.5, vLocal.y ) ) ) * ( 1.0 - 0.12 * lifeWet );
}
`
const roughness = /* glsl */ `
if ( vPaint > 1.5 ) roughnessFactor = 0.32;
else if ( vPaint > 0.5 ) roughnessFactor = mix( mix( 0.42, 0.3, vCoat.x ), 0.75, clamp( lifeGrime, 0.0, 1.0 ) * 0.5 );
else if ( vPaint > -0.5 ) roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.55, lifeWet );
else if ( vPaint > -1.5 ) roughnessFactor = mix( 0.06, 0.03, lifeWet );
else if ( vPaint > -2.5 ) roughnessFactor = 0.16;
else if ( vPaint > -3.5 ) roughnessFactor = mix( 0.88, 0.5, lifeWet );
else if ( vPaint > -4.5 ) roughnessFactor = mix( 0.42 + 0.16 * vnoise( vLocal.xy * 7.0 + vLocal.z * 3.0 ), 0.22, lifeWet );
else roughnessFactor = mix( 0.5, 0.2, lifeWet );
`
const metalness = /* glsl */ `
if ( vPaint > 1.5 ) metalnessFactor = 0.85;
else if ( vPaint > 0.5 ) metalnessFactor = 0.62 * vCoat.x;
else if ( vPaint > -0.5 ) metalnessFactor = 0.0;
else if ( vPaint > -1.5 ) metalnessFactor = 0.0;
else if ( vPaint > -2.5 ) metalnessFactor = 0.92;
else if ( vPaint > -3.5 ) metalnessFactor = 0.0;
else if ( vPaint > -4.5 ) metalnessFactor = 0.85;
else metalnessFactor = 0.0;
`
const coatMaterial = /* glsl */ `
#ifdef USE_CLEARCOAT
material.clearcoat = ( vPaint > 0.5 && vPaint < 1.5 ) ? 1.0 - 0.7 * clamp( lifeGrime, 0.0, 1.0 ) : 0.0;
material.clearcoatRoughness = mix( 0.035, 0.015, lifeWet );
#endif
`
// Without an environment map three gives no indirect specular, so glass and paint would read as flat black: a
// sky-gradient reflection with Fresnel stands in while scene.environment is null (dev harnesses, the first frame).
const emissive = /* glsl */ `
totalEmissiveRadiance += vGlow;
#ifndef USE_ENVMAP
{
  vec3 V = normalize( vViewPosition );
  vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 R = reflect( -V, normal );
  float h = dot( R, up );
  vec3 sky = h > 0.0 ? mix( vec3( 0.52, 0.6, 0.68 ), vec3( 0.22, 0.38, 0.62 ), smoothstep( 0.0, 0.7, h ) ) : vec3( 0.07, 0.075, 0.08 );
  float fres = 0.04 + 0.96 * pow( 1.0 - saturate( dot( normal, V ) ), 5.0 );
  float day = 1.0 - 0.92 * lifeNight;
  float k = 0.0;
  if ( vPaint < -1.5 && vPaint > -2.5 ) k = 0.55;
  else if ( vPaint < -3.5 && vPaint > -4.5 ) k = 0.3;
  else if ( vPaint < -0.5 && vPaint > -1.5 ) k = mix( 0.22, 1.0, fres );
  else if ( vPaint > 0.5 ) k = fres * mix( 0.55, 0.9, lifeWet );
  else k = fres * 0.25 * lifeWet;
  totalEmissiveRadiance += sky * k * day;
}
#endif
`

/** Lit material for instanced vehicles and props. Always used on InstancedMesh (count 1 for single objects).
 * `coat`: the mesh carries the per-instance coat attribute; `side`: DoubleSide for see-through cabins (back faces
 * shade as dark trim, so the inside of a door reads as a door card). `clearcoat` (default on) gives body paint its
 * clear coat and costs a physical material: pass false for anything without body paint (props: propMaterial). */
export function vehicleMaterial(
  u: LifeUniforms,
  opts: { roughness?: number; metalness?: number; coat?: boolean; side?: T.Side; clearcoat?: boolean } = {},
) {
  const clear = opts.clearcoat ?? true
  const material = clear
    ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.55, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 })
    : new T.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0 })
  material.side = opts.side ?? T.FrontSide
  if (opts.coat) material.defines = { LIFE_COAT: '' }
  const key = 'vehicle-3' + (opts.coat ? 'c' : '') + (clear ? 'k' : '') + (material.side === T.DoubleSide ? 'd' : '')
  return lifeShade(material, u, {
    key,
    vertexPars: vertexPars + '\nuniform float lifeTime;\nuniform float lifeNight;',
    vertex: vertexBody,
    fragmentPars: fragmentPars + '\nuniform float lifeWet;\nuniform float lifeNight;',
    surface,
    roughness,
    metalness,
    material: coatMaterial,
    emissive,
  })
}

/** Lit material for street furniture: the vehicle attribute layout without the clear coat (props carry no body
 * paint; galvanised and painted metal get their own finishes, paint −4 and −5). */
export function propMaterial(u: LifeUniforms, opts: { roughness?: number } = {}) {
  return vehicleMaterial(u, { roughness: opts.roughness ?? 0.6, clearcoat: false })
}

/** See-through panes: tinted, glossy, more opaque at grazing angles (Fresnel) and when wet. */
export function glassMaterial(u: LifeUniforms) {
  const material = new T.MeshPhysicalMaterial({
    color: 0x1a242b,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.FrontSide,
  })
  return lifeShade(
    material,
    u,
    { key: 'glass-1', fragmentPars: 'uniform float lifeWet;', roughness: 'roughnessFactor = mix( 0.03, 0.06, lifeWet );' },
    {
      post: (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
  float fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 );
  gl_FragColor = vec4( outgoingLight, clamp( mix( opacity, 1.0, 0.8 * fr ) + 0.12 * lifeWet, 0.0, 1.0 ) );
}`,
        )
      },
    },
  )
}

/** Additive light that leaves the target's alpha alone. The HDR target's alpha marks mirrors for the screen-space
 * reflections (1 − ½·mirror, see env/patch.ts); three's `AdditiveBlending` adds the source alpha to it, which would
 * switch a wet road's reflection off exactly under a headlight beam or a lamp pool. */
export const glow = {
  blending: T.CustomBlending,
  blendEquation: T.AddEquation,
  blendSrc: T.SrcAlphaFactor,
  blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor,
} as const
