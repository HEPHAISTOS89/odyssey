import * as T from 'three'
import { noiseGLSL } from './noise'

/** Single-scattering atmosphere (Rayleigh, Mie, ozone) shared by the sky dome, the environment
 * map and aerial perspective. Radiance is in scene units: the sun delivers `sunE` irradiance at
 * the top of the atmosphere. A CPU mirror of the same integral feeds the lights and fog. */
const Rg = 6360e3,
  Rt = 6420e3,
  observer = 220
const bR = [5.802e-6, 13.558e-6, 33.1e-6]
const bO = [0.65e-6, 1.881e-6, 0.085e-6]
const bM = 3.996e-6

export const atmosphereGLSL = /* glsl */ `
#ifndef PI
#define PI 3.141592653589793
#endif
const float Rg=6360e3,Rt=6420e3;
const vec3 bR=vec3(5.802e-6,13.558e-6,33.1e-6);
const vec3 bO=vec3(.650e-6,1.881e-6,.085e-6);
const float bM=3.996e-6;
vec2 rsi(vec3 o,vec3 d,float r){
  float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;
  if(h<0.)return vec2(-1.);
  h=sqrt(h);return vec2(-b-h,-b+h);
}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.));}
vec3 ext(vec3 od,float mie){return bR*od.x+vec3(bM*1.11*mie)*od.y+bO*od.z;}
// Chapman grazing-incidence approximation (Schüler 2012): optical depth along a ray to space.
float chapman(float X,float h,float c){
  float s=sqrt(X+h);
  if(c>=0.)return s/(s*c+1.)*exp(-h);
  float x0=sqrt(max(0.,1.-c*c))*(X+h),s0=sqrt(x0);
  return 2.*s0*exp(X-x0)-s/(1.-s*c)*exp(-h);
}
vec3 lightT(vec3 p,vec3 l,float mie){
  if(rsi(p,l,Rg).x>0.)return vec3(0.);
  float r=length(p),h=r-Rg,c=dot(p,l)/r;
  float odR=8000.*chapman(Rg/8000.,h/8000.,c);
  float odM=1200.*chapman(Rg/1200.,h/1200.,c);
  float odO=odR*exp(h/8000.)*1.9*exp(-h/60000.);
  return exp(-ext(vec3(odR,odM,odO),mie));
}
float phaseR(float m){return .0596831*(1.+m*m);}
float phaseM(float m,float g){float g2=g*g;return .1193662*((1.-g2)*(1.+m*m))/((2.+g2)*pow(max(1e-4,1.+g2-2.*g*m),1.5));}
`

/** Equirectangular lookup matching three's PMREM convention. */
export const skyLookupGLSL = /* glsl */ `
uniform sampler2D skyLUT;
vec3 skyAt(vec3 d){
  vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5);
  return texture2D(skyLUT,uv).rgb;
}
`

/** Cloud deck shared by the dome, the environment map and cloud shadows. */
export const cloudGLSL = /* glsl */ `
uniform float coverage;
uniform vec2 wind;
uniform vec3 cloudSun;
uniform vec3 cloudAmb;
uniform vec3 lightDir;
// deck base by weather (Lighting: ~1.9 km fair, ~0.9 km in rain); a record without it keeps the fair-weather base
uniform float cloudBaseH;
#define cloudBase (cloudBaseH>1.?cloudBaseH:1900.)
float cloudField(vec2 p){return fbm((p+wind)*(1./1700.));}
// the same field at an explicit level, for code under per-pixel branches and loops (texel = 425 m: never aliased)
float cloudFieldL(vec2 p){
  vec2 q=(p+wind)*(1./(1700.*64.));
  float s=.5*textureLod(noiseMap,q,0.).r;
  s+=.25*textureLod(noiseMap,q*2.03+.37,0.).g;
  s+=.125*textureLod(noiseMap,q*4.11+.71,0.).b;
  s+=.0625*textureLod(noiseMap,q*8.27+.13,0.).a;
  return s/.9375;
}
float cloudCover(float n){return smoothstep(1.02-coverage,1.3-coverage*.82,n);}
float cloudShadow(vec3 p){
  if(coverage<.01)return 1.;
  vec2 q=p.xz+lightDir.xz/max(lightDir.y,.12)*(cloudBase-p.y);
  return 1.-.88*cloudCover(cloudField(q));
}
vec4 cloudLayer(vec3 o,vec3 d){
  if(d.y<.002||coverage<.01||o.y>cloudBase)return vec4(0.);
  float t=(cloudBase-o.y)/d.y;
  vec2 p=o.xz+d.xz*t;
  float n=cloudFieldL(p);
  float a=cloudCover(n);
  if(a<=.001)return vec4(0.);
  vec2 toward=lightDir.xz/max(lightDir.y,.15)*420.;
  float occ=cloudCover(cloudFieldL(p+toward));
  float m=dot(d,lightDir);
  float forward=phaseM(m,.62)*2.2+phaseM(m,-.25)*.6;
  float thick=a*(.55+coverage*.6);
  vec3 lit=cloudSun*(1.-.72*occ)*(.42+forward)*exp(-thick*1.4);
  vec3 col=(lit+cloudAmb*(1.15-.5*thick))*.92;
  // seen from just under the deck it would smear into streaks across the view: it thins out instead
  float fade=smoothstep(.002,.09,d.y)*exp(-t*1.6e-5)*smoothstep(150.,800.,cloudBase-o.y);
  return vec4(col,a*fade);
}
`

const lutFragment = /* glsl */ `
precision highp float;
uniform vec3 sunDir;
uniform vec3 moonDir;
uniform vec3 sunE;
uniform vec3 moonE;
uniform vec3 msAmb;
uniform vec3 skyIrr;
uniform vec3 glow;
uniform vec3 street;
uniform float mie;
uniform float clouds;
uniform float observerH;
uniform vec4 nightSky;
varying vec2 vUv;
${atmosphereGLSL}
${noiseGLSL}
${cloudGLSL}
void main(){
  float phi=(vUv.x-.5)*6.2831853,th=(vUv.y-.5)*3.1415927;
  vec3 d=vec3(cos(th)*cos(phi),sin(th),cos(th)*sin(phi));
  vec3 o=vec3(0.,Rg+observerH,0.);
  vec2 top=rsi(o,d,Rt),g=rsi(o,d,Rg);
  float tmax=top.y,ground=0.;
  if(g.x>0.){tmax=g.x;ground=1.;}
  vec3 od=vec3(0.),rS=vec3(0.),mS=vec3(0.),rM=vec3(0.),mMo=vec3(0.),rA=vec3(0.),mA=vec3(0.);
  float prev=0.;
  for(int i=0;i<16;i++){
    float f=(float(i)+1.)/16.;float s=tmax*f*f;
    vec3 p=o+d*((s+prev)*.5);
    vec3 dn=dens(length(p)-Rg)*(s-prev);prev=s;
    od+=dn*.5;
    vec3 tv=exp(-ext(od,mie));
    od+=dn*.5;
    vec3 ls=lightT(p,sunDir,mie),lm=lightT(p,moonDir,mie);
    rS+=tv*ls*dn.x;mS+=tv*ls*dn.y;rM+=tv*lm*dn.x;mMo+=tv*lm*dn.y;rA+=tv*dn.x;mA+=tv*dn.y;
  }
  vec3 tr=exp(-ext(od,mie));
  float ms=dot(d,sunDir),mm=dot(d,moonDir);
  vec3 L=sunE*(bR*rS*phaseR(ms)+bM*mie*mS*phaseM(ms,.76))+moonE*(bR*rM*phaseR(mm)+bM*mie*mMo*phaseM(mm,.76));
  L+=(bR*rA+bM*mie*mA)*msAmb;
  float up=max(d.y,0.);
  // city light scattered in the haze: a broad dome brightest at the horizon, some of it overhead too; it is the
  // ambient light of a city night once the probe takes it in (warm grey rather than the twilight's blue)
  L+=glow*(.5*exp(-up*5.)+.1)*(1.-ground*.3);
  // night floor: deep blue overhead, paler low down, and a lingering glow where the sun went down
  vec2 sh=normalize(sunDir.xz+vec2(1e-5));
  float toward=pow(max(0.,dot(normalize(d.xz+vec2(1e-5)),sh))*.5+.5,4.);
  L+=nightSky.rgb*mix(1.7,1.,smoothstep(0.,.45,up))*(1.-ground*.5)+nightSky.w*toward*exp(-up*6.)*vec3(.0062,.005,.0048)*(1.-ground);
  if(ground>.5){
    vec3 gp=o+d*tmax,n=normalize(gp);
    vec3 E=sunE*lightT(gp+n*2.,sunDir,mie)*max(dot(n,sunDir),0.)+moonE*lightT(gp+n*2.,moonDir,mie)*max(dot(n,moonDir),0.)+skyIrr;
    L+=tr*(.1/PI*E+glow*.6);
  }
  // lit streets and windows seen from street level: a warm band at and below the horizon
  L+=street*(clouds>.5?1.:0.)*(1.-smoothstep(-.05,.25,d.y));
  if(clouds>.5){
    vec4 c=cloudLayer(vec3(0.,observerH,0.),d);
    L=mix(L,c.rgb,c.a);
  }
  gl_FragColor=vec4(L,1.);
}
`

const quadVertex = /* glsl */ `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`

export function fullscreenTriangle() {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  return g
}
export { quadVertex }

type V3 = [number, number, number]
const v3 = (): V3 => [0, 0, 0]
const phaseRayleigh = (m: number) => 0.0596831 * (1 + m * m)
const phaseMie = (m: number, g: number) =>
  (0.1193662 * ((1 - g * g) * (1 + m * m))) / ((2 + g * g) * Math.pow(Math.max(1e-4, 1 + g * g - 2 * g * m), 1.5))
const chapman = (X: number, y: number, c: number) => {
  const s = Math.sqrt(X + y)
  if (c >= 0) return (s / (s * c + 1)) * Math.exp(-y)
  const x0 = Math.sqrt(Math.max(0, 1 - c * c)) * (X + y)
  return 2 * Math.sqrt(x0) * Math.exp(X - x0) - (s / (1 - s * c)) * Math.exp(-y)
}

/** CPU mirror of the LUT integral for a handful of directions (fog colour, irradiance, cloud light). Called every
 * frame: it works in scratch buffers and allocates nothing unless the caller omits `out`. */
export class SkyModel {
  sun: V3 = [0, 1, 0]
  moon: V3 = [0, -1, 0]
  sunE: V3 = [6, 6, 6]
  moonE: V3 = [0, 0, 0]
  mie = 1
  msAmb: V3 = v3()
  private o: V3 = [0, Rg + observer, 0]
  private p: V3 = v3()
  private dn: V3 = v3()
  private ls: V3 = v3()
  private lm: V3 = v3()
  private od: V3 = v3()
  private tv: V3 = v3()
  private acc = new Float64Array(18)
  private dens(h: number, out: V3) {
    out[0] = Math.exp(-h / 8000)
    out[1] = Math.exp(-h / 1200)
    out[2] = Math.max(0, 1 - Math.abs(h - 25000) / 15000)
    return out
  }
  private hitGround(p: V3, l: V3) {
    const b = p[0] * l[0] + p[1] * l[1] + p[2] * l[2]
    const c = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - Rg * Rg
    const h = b * b - c
    return h >= 0 && -b - Math.sqrt(h) > 0
  }
  private exit(p: V3, l: V3, r: number) {
    const b = p[0] * l[0] + p[1] * l[1] + p[2] * l[2]
    const c = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - r * r
    return -b + Math.sqrt(Math.max(0, b * b - c))
  }
  /** Transmittance from a point (relative to the planet centre) towards a light. */
  transmittance(p: V3, l: V3, out: V3 = v3()) {
    if (this.hitGround(p, l)) {
      out[0] = out[1] = out[2] = 0
      return out
    }
    const r = Math.hypot(p[0], p[1], p[2]),
      h = r - Rg,
      c = (p[0] * l[0] + p[1] * l[1] + p[2] * l[2]) / r
    const odR = 8000 * chapman(Rg / 8000, h / 8000, c),
      odM = 1200 * chapman(Rg / 1200, h / 1200, c),
      odO = odR * Math.exp(h / 8000) * 1.9 * Math.exp(-h / 60000)
    for (let k = 0; k < 3; k++) out[k] = Math.exp(-(bR[k] * odR + bM * 1.11 * this.mie * odM + bO[k] * odO))
    return out
  }
  /** Transmittance of a light from `height` metres above sea level (default: ground level). */
  groundT(l: V3, out: V3 = v3(), height = observer) {
    this.p[0] = 0
    this.p[1] = Rg + height
    this.p[2] = 0
    return this.transmittance(this.p, l, out)
  }
  radiance(d: V3, out: V3 = v3()) {
    const o = this.o
    let tmax = this.exit(o, d, Rt)
    if (this.hitGround(o, d)) {
      const b = o[1] * d[1],
        c = o[1] * o[1] - Rg * Rg
      tmax = -b - Math.sqrt(Math.max(0, b * b - c))
    }
    const { od, dn, ls, lm, tv, p, acc } = this
    od[0] = od[1] = od[2] = 0
    acc.fill(0)
    let prev = 0
    for (let i = 0; i < 16; i++) {
      const f = (i + 1) / 16,
        s = tmax * f * f,
        m = (s + prev) / 2
      p[0] = o[0] + d[0] * m
      p[1] = o[1] + d[1] * m
      p[2] = o[2] + d[2] * m
      this.dens(Math.hypot(p[0], p[1], p[2]) - Rg, dn)
      const ds = s - prev
      prev = s
      for (let k = 0; k < 3; k++) od[k] += (dn[k] * ds) / 2
      for (let k = 0; k < 3; k++) tv[k] = Math.exp(-(bR[k] * od[0] + bM * 1.11 * this.mie * od[1] + bO[k] * od[2]))
      for (let k = 0; k < 3; k++) od[k] += (dn[k] * ds) / 2
      this.transmittance(p, this.sun, ls)
      this.transmittance(p, this.moon, lm)
      for (let k = 0; k < 3; k++) {
        // rS mS rM mM rA mA, three channels each
        acc[k] += tv[k] * ls[k] * dn[0] * ds
        acc[3 + k] += tv[k] * ls[k] * dn[1] * ds
        acc[6 + k] += tv[k] * lm[k] * dn[0] * ds
        acc[9 + k] += tv[k] * lm[k] * dn[1] * ds
        acc[12 + k] += tv[k] * dn[0] * ds
        acc[15 + k] += tv[k] * dn[1] * ds
      }
    }
    const ms = d[0] * this.sun[0] + d[1] * this.sun[1] + d[2] * this.sun[2]
    const mm = d[0] * this.moon[0] + d[1] * this.moon[1] + d[2] * this.moon[2]
    const pRs = phaseRayleigh(ms),
      pMs = phaseMie(ms, 0.76),
      pRm = phaseRayleigh(mm),
      pMm = phaseMie(mm, 0.76)
    for (let k = 0; k < 3; k++)
      out[k] =
        this.sunE[k] * (bR[k] * acc[k] * pRs + bM * this.mie * acc[3 + k] * pMs) +
        this.moonE[k] * (bR[k] * acc[6 + k] * pRm + bM * this.mie * acc[9 + k] * pMm) +
        (bR[k] * acc[12 + k] + bM * this.mie * acc[15 + k]) * this.msAmb[k]
    return out
  }
}

/** Renders the sky LUT and (throttled) the PMREM environment for one city view. */
export class SkyMaps {
  lut = new T.WebGLRenderTarget(256, 128, {
    type: T.HalfFloatType,
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  })
  private envSource = new T.WebGLRenderTarget(512, 256, {
    type: T.HalfFloatType,
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  })
  env: T.WebGLCubeRenderTarget | null = null
  private pmrem: T.PMREMGenerator | null = null
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  material: T.ShaderMaterial
  constructor(uniforms: Record<string, T.IUniform>) {
    this.lut.texture.mapping = this.envSource.texture.mapping = T.EquirectangularReflectionMapping
    this.material = new T.ShaderMaterial({
      name: 'sky-lut',
      uniforms: { ...uniforms, clouds: { value: 0 } },
      vertexShader: quadVertex,
      fragmentShader: lutFragment,
      depthTest: false,
      depthWrite: false,
    })
    const quad = new T.Mesh(fullscreenTriangle(), this.material)
    quad.frustumCulled = false
    this.scene.add(quad)
  }
  renderLUT(r: T.WebGLRenderer) {
    const previous = r.getRenderTarget()
    this.material.uniforms.clouds.value = 0
    r.setRenderTarget(this.lut)
    r.render(this.scene, this.camera)
    r.setRenderTarget(previous)
  }
  renderEnvironment(r: T.WebGLRenderer) {
    const previous = r.getRenderTarget()
    this.material.uniforms.clouds.value = 1
    r.setRenderTarget(this.envSource)
    r.render(this.scene, this.camera)
    this.pmrem ??= new T.PMREMGenerator(r)
    this.env = this.pmrem.fromEquirectangular(this.envSource.texture, this.env ?? undefined)
    r.setRenderTarget(previous)
    return this.env.texture
  }
  dispose() {
    this.lut.dispose()
    this.envSource.dispose()
    this.env?.dispose()
    this.pmrem?.dispose()
    this.material.dispose()
  }
}

/** Cumulus with volume for the visible sky: the deck's 2D field (the one cloud shadows use) sets how tall each
 * column stands between the base and the top of the deck, a short jittered march through the slab gives it depth: a
 * flat base darkened by the cloud above it, sunlit tops, edges that light up against the sun, wisps eroded by finer
 * noise. Sunlight is taken at the cloud's own height (cloudSunHi), so clouds stay pink and gold after the street has
 * gone into shadow. Every lookup has an explicit level: the march exits early. */
const cloudVolumeGLSL = /* glsl */ `
uniform vec3 cloudSunHi;
uniform float cloudDepth;
float cloudColumn(vec2 p){return cloudCover(cloudFieldL(p));}
vec4 cloudVolume(vec3 o,vec3 d,float jitter){
  float base=cloudBase,depth=max(cloudDepth,300.),top=base+depth;
  if(coverage<.01||d.y<.004||o.y>base-60.)return vec4(0.,0.,0.,1.);
  float t0=(base-o.y)/d.y,t1=min((top-o.y)/d.y,t0+3600.);
  if(t0>90000.)return vec4(0.,0.,0.,1.);
  const int N=16;
  float dt=(t1-t0)/float(N);
  float mu=dot(d,sunDir);
  // forward lobe for silver linings, a back lobe so the side away from the sun is not flat
  float phase=phaseM(mu,.7)*1.6+phaseM(mu,-.2)*.7+.12;
  vec2 toSun=normalize(sunDir.xz+vec2(1e-4))*380.;
  float ly=sunDir.y;
  vec3 L=vec3(0.);
  float T=1.;
  float sigma=(.0034+.0018*coverage);
  for(int i=0;i<N;i++){
    float t=t0+dt*(float(i)+jitter);
    vec3 p=o+d*t;
    float h=clamp((p.y-base)/depth,0.,1.);
    float col=cloudColumn(p.xz);
    // a column stands up to its own height; flat base, rounded shoulders
    // the base is not a plane: it sags and lifts by a few hundred metres, most under a closed deck
    vec4 nb=textureLod(noiseMap,(p.xz+wind*1.3)*(1./(320.*64.))+vec2(h*.37,.11),0.);
    float sag=nb.g*(.04+.12*coverage);
    float body=clamp((col*1.1-h)*2.,0.,1.)*smoothstep(sag,sag+.07,h);
    if(body<=.001)continue;
    float detail=nb.a;
    float dens=clamp(body-(1.-body)*detail*.6,0.,1.);
    if(dens<=.001)continue;
    // light: what stands between this point and the sun, through the top of its own column (a high sun), through
    // its base (a sun under the horizon lights the deck from below) and through the neighbour toward the sun
    float neigh=cloudColumn(p.xz+toSun);
    float upPath=ly>.03?max(col-h,0.)*depth/ly:6000.;
    float downPath=ly<-.005?h*depth/(-ly):6000.;
    float sidePath=max(neigh-h,0.)*900.+120.;
    float od=sigma*min(min(upPath,downPath),sidePath)*.9;
    float sun=exp(-od)+.22*exp(-od*.3);
    // inside a cloud light builds up: thin wisps are pale, cores bright where light gets in (powder)
    float powder=1.-exp(-dens*6.);
    vec3 S=cloudSunHi*sun*phase*mix(.6,1.,powder)+cloudAmb*mix(.3,1.1,h)*(1.-.35*dens);
    float a=1.-exp(-dens*sigma*dt);
    L+=T*S*a;
    T*=1.-a;
    if(T<.03)break;
  }
  // seen from just under the deck the march smears into streaks: it thins out instead; far decks fade into the haze
  float fade=smoothstep(150.,800.,base-o.y);
  return vec4(L*fade,mix(1.,T,fade));
}
`

/** The visible sky: LUT radiance, sun and moon discs, stars, the cloud deck and distant ranges. */
export function skyDome(uniforms: Record<string, T.IUniform>, ranges: number) {
  const material = new T.ShaderMaterial({
    name: 'sky-dome',
    uniforms: { ...uniforms, ranges: { value: ranges } },
    depthWrite: false,
    side: T.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,0.);
        gl_Position=vec4(p.xy,p.w*.99999,p.w);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 sunDir;
      uniform vec3 moonDir;
      uniform vec3 sunDisc;
      uniform vec3 moonDisc;
      uniform float stars;
      uniform float stamp;
      uniform float ranges;
      uniform float mie;
      uniform float veil;
      uniform float phase;
      uniform float night;
      uniform vec3 glow;
      ${atmosphereGLSL}
      ${skyLookupGLSL}
      ${noiseGLSL}
      ${cloudGLSL}
      ${cloudVolumeGLSL}
      float ridge(float az,float a,float b,float h,float s){
        float m=smoothstep(a,a+.12,az)*(1.-smoothstep(b-.12,b,az));
        return m*h*(.55+.45*fbm(vec2(az*s,3.1))+.25*fbm(vec2(az*s*3.7,9.)));
      }
      void main(){
        vec3 d=normalize(vDir);
        // below the horizontal the atmosphere's limb is still sky until the true horizon dips under it
        vec3 L=skyAt(vec3(d.x,max(d.y,.004),d.z));
        // city light scattered in the low haze: a band hugging the true horizon (finer than the LUT can hold)
        float above=d.y+sqrt(2.*max(cameraPosition.y,0.)/6.371e6);
        L+=glow*(5.*exp(-max(above,0.)*80.)+.9*exp(-max(above,0.)*20.));
        // distant ranges beyond the regional terrain (Seattle: Olympics, Cascades, Rainier); they sink below the
        // camera's horizontal as it climbs (about 90 km away)
        float dy=d.y+max(cameraPosition.y,0.)*1.1e-5;
        // painted silhouettes only hold up from near the ground; from the air (and the globe's hand-over) they go
        float rangesOn=ranges*(1.-smoothstep(250.,700.,cameraPosition.y));
        if(rangesOn>.01&&dy<.06&&dy>-.01){
          float az=atan(d.x,-d.z);
          float h=max(ridge(az,-2.1,-.75,.024,9.),ridge(az,.55,2.25,.016,11.));
          float rainier=.044*max(0.,1.-abs(az-2.6)/.085);rainier=rainier*rainier/.044;
          h=max(h,.022*smoothstep(.0,1.,1.-abs(az-2.6)/.2)*.7+rainier);
          float baker=.019*max(0.,1.-abs(az-.26)/.05);
          h=max(h,baker);
          if(dy<h){
            float snow=smoothstep(.72,.95,dy/max(h,1e-4))*smoothstep(.018,.03,h);
            vec3 base=skyAt(normalize(vec3(d.x,.004,d.z)));
            vec3 lit=cloudSun*(.05+.5*snow)*max(.25,dot(normalize(vec3(-d.x,.6,-d.z)),lightDir)+.3)+cloudAmb*(.12+.4*snow);
            L=mix(L,mix(lit,base,.62+.2*(1.-snow)),rangesOn);
          }
        }
        // cirrus near 9 km: fibrous streaks, thin enough to show the sky through
        if(d.y>.008){
          float ct=(9000.-cameraPosition.y)/d.y;
          vec2 cp=mat2(.8,-.6,.6,.8)*((cameraPosition.xz+d.xz*ct+wind*4.)*vec2(1./21000.,1./5200.));
          float cn=fbm(cp)*.65+fbm(cp*vec2(2.7,8.3)+3.)*.35;
          float ca=smoothstep(.5,.84,cn)*smoothstep(.008,.12,d.y)*(.3+.7*coverage)*.6;
          float cm=dot(d,lightDir);
          vec3 cc=cloudSun*(.3+phaseM(cm,.7)*1.6)*.9+cloudAmb*mix(1.1,.12,night);
          L=mix(L,cc,ca*.55);
        }
        float m=dot(d,sunDir);
        float r=sqrt(max(0.,1.-m*m))/.00465;
        if(r<1.){float limb=1.-.62*(1.-sqrt(1.-r*r));L+=sunDisc*limb*smoothstep(1.,.86,r);}
        float mm=dot(d,moonDir);
        float rm=sqrt(max(0.,1.-mm*mm))/.0046;
        if(rm<1.&&mm>0.){
          vec3 right=normalize(cross(moonDir,vec3(0.,1.,0.)));
          vec3 up=cross(right,moonDir);
          vec2 q=vec2(dot(d-moonDir,right),dot(d-moonDir,up))/.0046;
          vec3 n=normalize(q.x*right+q.y*up-sqrt(max(0.,1.-dot(q,q)))*moonDir);
          float lit=max(0.,dot(n,sunDir));
          float maria=.72+.28*smoothstep(.35,.7,fbm(q*7.+11.));
          L+=moonDisc*lit*maria*smoothstep(1.,.9,rm)+moonDisc*.004;
        }
        if(stars>0.&&d.y>0.){
          vec3 c=floor(d*260.);
          float h=hash13(c);
          if(h>.9935){
            vec3 jitter=vec3(hash13(c+7.),hash13(c+19.),hash13(c+31.))*.6+.2;
            float a=length((d*260.-c)-jitter);
            float mag=pow(hash13(c+3.),6.);
            float tw=.75+.25*sin(stamp*(3.+h*9.)+h*80.);
            vec3 tint=mix(vec3(.75,.82,1.),vec3(1.,.86,.7),hash13(c+5.));
            L+=tint*stars*mag*tw*smoothstep(.16,.0,a)*smoothstep(0.,.18,d.y);
          }
        }
        vec4 c=cloudVolume(cameraPosition,d,hash13(vec3(gl_FragCoord.xy,3.1)));
        // clouds kilometres away sink into the horizon haze: the air in front of them is the sky's own colour
        float far=1.-exp(-max(0.,(cloudBase-cameraPosition.y)/max(d.y,.004))*2.2e-5);
        vec3 haze=skyAt(normalize(vec3(d.x,max(d.y,.03),d.z)));
        L=L*c.a+mix(c.rgb,haze*(1.-c.a),far);
        L=mix(L,skyAt(normalize(vec3(d.x,.02,d.z))),veil*.6);
        gl_FragColor=vec4(L,1.);
      }`,
  })
  const mesh = new T.Mesh(new T.IcosahedronGeometry(1, 5), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 100
  return mesh
}
