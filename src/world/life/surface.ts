import * as T from 'three'
import { lifeShade } from './materials'
import type { LifeUniforms } from './uniforms'

/** Surface kinds carried in the street geometry's `road.z` (see streetscape.ts). */
export const Surf = {
  asphalt: 0,
  pavement: 1,
  kerb: 2,
  white: 3,
  yellow: 4,
  gutter: 5,
  junction: 6,
  crossing: 7,
  green: 8,
  tactile: 9,
  concrete: 10,
} as const

/** Procedural street surfaces, all from world position and the road-local coordinates in `road`
 * (x along the link, y lateral offset from the centreline, z kind, w lane-centre offset or kerb line):
 * asphalt with aggregate, an oil band down each lane, polished wheel tracks, rectangular repair patches with sealed
 * seams, tar-sealed cracks along the centre joint and across, open hairline cracks in older stretches, manhole and
 * valve covers; concrete gutter pans with joints and storm drain grates; kerb stones with joints and road grime;
 * scored pavement slabs with per-slab tone, broom texture, stains and gum; worn paint. Height detail becomes a normal
 * through screen-space derivatives. Wet: darker, glossier, standing water in low spots that is a mirror for the
 * screen-space reflections, with rain rings on it. */
const pars = /* glsl */ `
varying vec4 vRoad;
uniform float lifeWet;
uniform float lifeTime;
float sH;
float sRough;
float sMetal;
float sMirror;
float sWet;
float aaLine(float d, float w, float px){ return 1. - smoothstep(w - px, w + px, d); }
// rain rings in a puddle: expanding circles from jittered points in 0.6 m cells
float rings(vec2 p, float t){
  float h = 0.;
  for(int k = 0; k < 2; k++){
    vec2 q = p * 1.7 + float(k) * 7.3;
    vec2 c = floor(q), f = fract(q);
    vec2 o = hash22(c + float(k) * 3.1);
    float ph = fract(t * .9 + hash12(c + 11.7 + float(k)));
    float r = length(f - o) ;
    float ring = ph * .55;
    h += sin(clamp((r - ring) * 40., -3.14159, 3.14159)) * (1. - ph) * step(abs(r - ring), .08);
  }
  return h;
}
`
const vertexPars = /* glsl */ `
attribute vec4 road;
varying vec4 vRoad;
`
const surface = /* glsl */ `
vec3 base = diffuseColor.rgb;
float kind = vRoad.z;
vec2 p = vWorld.xz;
float dist = length(cameraPosition - vWorld);
float px = max(1e-3, length(fwidth(vWorld.xz)));
float nearF = 1. - smoothstep(25., 160., dist);
float midF = 1. - smoothstep(120., 520., dist);
float along = vRoad.x, lat = vRoad.y, lc = vRoad.w;
sH = 0.; sRough = .9; sMetal = 0.; sMirror = 0.;
float wet = lifeWet;
float porous = 1.;
float lowSpot = 0.;
vec3 col = base;
float n1 = fbm(p * .07);
float g1 = vnoise(p * 19.), g2 = vnoise(p * 53. + 7.);
// crack and tar-seal fields as metric distances to their iso-lines (value over its gradient), computed outside any
// branch so the derivatives are defined
float ckv = fbm(p * .85 + 5.3) - .5;
float ckd = abs(ckv) / max(length(vec2(dFdx(ckv), dFdy(ckv))) / px, .35);
float jxv = fbm(p * .12 + 9.) - .5;
float jxd = abs(jxv) / max(length(vec2(dFdx(jxv), dFdy(jxv))) / px, .06);
float wv = fbm(p * .33) - .5;
bool asphaltLike = kind < .5 || (kind > 5.5 && kind < 6.5);
bool paint = (kind > 2.5 && kind < 4.5) || (kind > 6.5 && kind < 8.5);
if (asphaltLike) {
  bool junc = kind > 5.5;
  vec2 q = junc ? p : vec2(along, lat);
  float age = smoothstep(.35, .7, fbm(p * .011 + 3.1));
  col = base * (.84 + .32 * n1);
  // aggregate: pale stones in dark binder, fading into an average tone with distance
  float g3 = vnoise(p * 97. + 3.);
  float stones = smoothstep(.58, .8, g1 * .4 + g2 * .35 + g3 * .25);
  col *= .82 + .3 * stones * nearF + .12 * (1. - nearF);
  col *= 1. + (g3 - .5) * .22 * nearF;
  sH += (g1 * .55 + g2 * .45) * .003 * nearF;
  sRough = .86;
  if (!junc) {
    // oil band down each lane, polished wheel tracks either side
    float dl = min(abs(abs(lat) - lc), abs(abs(lat) - lc - 3.05));
    float streak = vnoise(vec2(along * .07, lat * 3.3)) * .6 + vnoise(vec2(along * .21, lat * 6.1)) * .4;
    float oil = (1. - smoothstep(.2, .7, dl)) * (.45 + .55 * streak);
    col *= 1. - .26 * oil * midF;
    float tracks = 1. - smoothstep(.12, .42, abs(dl - .86));
    col = mix(col, col * 1.1 + .006, tracks * .55 * midF);
    sRough -= .16 * tracks;
    lowSpot += tracks * .25;
  }
  // repair patches on a road-aligned grid
  vec2 cs = junc ? vec2(6.) : vec2(8.5, 3.1);
  vec2 cid = floor(q / cs);
  float ph = hash12(cid + 17.3);
  if (ph > .8) {
    vec2 f = fract(q / cs);
    vec2 lo = vec2(hash12(cid + 1.1), hash12(cid + 2.7)) * .32;
    vec2 hi = 1. - vec2(hash12(cid + 3.3), hash12(cid + 4.9)) * .32;
    vec2 e = min(f - lo, hi - f) * cs;
    float d = min(e.x, e.y);
    float inside = smoothstep(-px, px, d);
    float seam = inside * aaLine(d, .05, px);
    float tone = hash12(cid + 9.1) > .45 ? .72 : 1.16;
    col = mix(col, col * tone, inside * .85 * midF);
    col = mix(col, vec3(.016, .016, .017), seam * .85 * midF);
    sRough = mix(sRough, mix(sRough, .62, tone < 1. ? 1. : 0.), inside);
    sRough = mix(sRough, .4, seam);
    sH -= seam * .0015;
    age *= 1. - inside;
  }
  // tar-sealed cracks: the centre joint and transverse cracks every few metres
  float warp = wv;
  float tar = 0.;
  if (!junc) {
    tar = aaLine(abs(lat + warp * .3), .025, px);
    float seg = floor(along / 9.5);
    float on = step(.5, hash12(vec2(seg, lat > 0. ? 1. : 2.)));
    float tx = abs(fract(along / 9.5 + warp * .06) - .5) * 9.5;
    tar = max(tar, aaLine(tx, .022, px) * on * (1. - smoothstep(lc + 1.6, lc + 2.4, abs(lat))));
  } else {
    tar = aaLine(jxd, .02, px) * smoothstep(.45, .55, n1);
  }
  col = mix(col, vec3(.011, .011, .012), tar * .9 * midF);
  sRough = mix(sRough, .32, tar);
  // open hairline cracks in older asphalt, and alligator cracking in the wheel tracks
  float crack = aaLine(ckd, .004, px * .5) * age * nearF;
  col *= 1. - .55 * crack;
  sH -= crack * .004;
  // manholes along the lane centres and valve covers, in road coordinates
  if (!junc) {
    float mc = floor(along / 41.);
    float mh = hash12(vec2(mc, 5.));
    if (mh > .4) {
      vec2 c = vec2((mc + .25 + .5 * hash12(vec2(mc, 6.))) * 41., (hash12(vec2(mc, 7.)) > .5 ? 1. : -1.) * (mh > .8 ? 0. : lc));
      float r = length(vec2(along, lat) - c);
      float cover = 1. - smoothstep(.31 - px, .31 + px, r);
      float frame = aaLine(abs(r - .335), .022, px);
      float ring = 1. - smoothstep(.56, .62, max(abs(along - c.x), abs(lat - c.y)));
      col = mix(col, col * .8, ring * .6 * midF);
      vec2 dq = vec2(along, lat) - c;
      float grid = step(.5, fract(dq.x * 9.)) * step(.5, fract(dq.y * 9.));
      float pat = mix(grid, step(.5, fract(r * 11.)), step(.2, r));
      vec3 iron = vec3(.075, .07, .066) * (.75 + .5 * pat) * (.85 + .3 * g1);
      col = mix(col, iron, cover);
      col = mix(col, vec3(.1, .095, .09), frame);
      sMetal = max(sMetal, cover * .55);
      sRough = mix(sRough, .5 - .15 * pat, cover);
      sH += cover * pat * .004 - frame * .002;
    }
    float vc = floor(along / 23.);
    if (hash12(vec2(vc, 9.)) > .7) {
      vec2 c = vec2((vc + .5) * 23., (hash12(vec2(vc, 8.)) - .5) * 1.2 + sign(hash12(vec2(vc, 4.)) - .5) * (lc + 1.2));
      float r = length(vec2(along, lat) - c);
      float v = 1. - smoothstep(.11 - px, .11 + px, r);
      col = mix(col, vec3(.08, .075, .07), v);
      sMetal = max(sMetal, v * .5);
    }
  }
  porous = 1.;
} else if (kind > .5 && kind < 1.5 || kind > 9.5) {
  // pavement slabs: 1.52 m squares scored along the street, per-slab tone, broom finish, stains and gum
  bool world = lc < 0.;
  vec2 sq = world ? p / vec2(1.52, 1.52) : vec2(along / 1.52, (abs(lat) - lc) / 1.3);
  vec2 sid = floor(sq), sf = fract(sq);
  vec2 jd = min(sf, 1. - sf) * vec2(1.52, world ? 1.52 : 1.3);
  float joint = aaLine(min(jd.x, jd.y), .006, px * .6) * midF;
  float tone = .9 + .2 * hash12(sid + 3.7);
  col = base * tone * (.9 + .2 * fbm(p * .45));
  col *= 1. + (vnoise(world ? p * vec2(2., 38.) : vec2(along * 38., lat * 2.)) - .5) * .12 * nearF;
  float stain = smoothstep(.6, .82, fbm(p * .23 + 9.));
  col *= 1. - .22 * stain;
  float gum = step(.988, hash12(floor(p * 7.))) * (1. - smoothstep(.0, .05, length(fract(p * 7.) - .5) - .02));
  col = mix(col, col * .45, gum * nearF);
  col *= 1. - .4 * joint;
  sH += (g2 - .5) * .0015 * nearF - joint * .005;
  sRough = .82 - .1 * stain;
  porous = 1.35;
} else if (kind > 1.5 && kind < 2.5) {
  // kerb stone: joints every 1.83 m, road grime low on the face
  float j = abs(fract(along / 1.83) - .5) * 1.83;
  float joint = aaLine(j, .004, px * .6) * midF;
  col = base * (.88 + .2 * fbm(p * 1.3)) * (1. + (g2 - .5) * .15 * nearF);
  float grime = 1. - smoothstep(.0, .07, lat);
  col *= 1. - .45 * grime - .35 * joint;
  sRough = .75;
  porous = 1.2;
} else if (kind > 4.5 && kind < 5.5) {
  // gutter pan: joints every 3 m, dirt along the kerb, storm drain grates
  float j = abs(fract(along / 3.05) - .5) * 3.05;
  float joint = aaLine(j, .006, px * .6) * midF;
  float toKerb = clamp(lc - abs(lat), 0., 1.);
  col = base * (.86 + .22 * fbm(p * .9)) * (1. + (g1 - .5) * .14 * nearF);
  col *= 1. - .35 * (1. - smoothstep(.0, .14, toKerb)) - .4 * joint;
  float dc = floor(along / 47.);
  if (hash12(vec2(dc, 2. + sign(lat))) > .45) {
    float c = (dc + .5) * 47.;
    vec2 d = vec2(abs(along - c), abs(toKerb - .21));
    float grate = (1. - smoothstep(.45 - px, .45 + px, d.x)) * (1. - smoothstep(.19 - px, .19 + px, d.y));
    float slots = step(.5, fract((along - c) * 14.));
    col = mix(col, mix(vec3(.02), vec3(.09, .085, .08), slots), grate);
    sMetal = max(sMetal, grate * .5 * slots);
    sH += grate * (slots * .004 - .004);
  }
  sRough = .78;
  lowSpot += 1. - smoothstep(.0, .35, toKerb);
  porous = 1.1;
} else if (kind > 8.5 && kind < 9.5) {
  // tactile warning pad: truncated domes
  vec2 dq = fract(p * 16.) - .5;
  float dome = 1. - smoothstep(.18, .3, length(dq));
  col = base * (.85 + .25 * dome);
  sH += dome * .004 * nearF;
  sRough = .6;
}
if (paint) {
  // worn paint: fine loss everywhere, heavier in the tyre tracks that cross it
  float dl = min(abs(abs(lat) - lc), abs(abs(lat) - lc - 3.05));
  float tracks = kind > 6.5 && kind < 7.5 ? 0. : 1. - smoothstep(.1, .5, abs(dl - .86));
  float speck = vnoise(p * 31.) * .55 + g2 * .45;
  float wear = smoothstep(.72, .9, speck + .25 * tracks + .12 * (vnoise(p * 3.1) - .5));
  vec3 asph = base * .1 * (.85 + .3 * n1);
  col = mix(base * (.88 + .12 * g1) * (.92 + .1 * n1), asph, wear * .85);
  sRough = mix(.55, .85, wear);
  sH += (1. - wear) * .0015 * nearF;
  porous = .7;
}
// wet: darker and glossier, standing water in low spots that mirrors the street
sWet = wet;
float pud = 0.;
if (wet > .01 && (asphaltLike || kind > 4.5 && kind < 5.5 || paint)) {
  float field = fbm(p * .19 + 2.3) + lowSpot * .22 - .04 * n1;
  pud = smoothstep(.6, .68, field) * smoothstep(.15, .7, wet);
}
col *= 1. - wet * mix(.38, .55, clamp(porous - .7, 0., 1.));
sRough = mix(sRough, asphaltLike || paint ? .16 : .28, wet * .85);
if (pud > 0.) {
  col = mix(col, col * .5, pud);
  sRough = mix(sRough, .02, pud);
  sH = mix(sH, rings(p, lifeTime) * .0025 * nearF, pud);
  sMetal *= 1. - pud;
}
sMirror = max(pud, wet * (asphaltLike || paint ? .8 : .3));
diffuseColor.rgb = col;
`
const normal = /* glsl */ `
{
  // bump from the procedural height: unnormalised screen-space derivatives keep it independent of distance
  vec3 dpx = dFdx( -vViewPosition ), dpy = dFdy( -vViewPosition );
  float hx = dFdx( sH ), hy = dFdy( sH );
  vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx );
  float det = dot( dpx, r1 );
  vec3 grad = sign( det ) * ( hx * r1 + hy * r2 );
  normal = normalize( abs( det ) * normal - grad );
}
`

/** Lit material for the street tiles (vertex colours carry the base tone of each surface). */
export function streetMaterial(u: LifeUniforms) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })
  return lifeShade(material, u, {
    key: 'street-3',
    vertexPars,
    vertex: 'vRoad = road;',
    fragmentPars: pars,
    surface,
    roughness: 'roughnessFactor = sRough;',
    metalness: 'metalnessFactor = sMetal;',
    normal,
    mirror: 'sMirror',
  })
}
