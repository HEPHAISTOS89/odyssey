import * as T from 'three'
import { local, type Geo, type XY } from '../../model/offers'
import type { CityProfile, Site } from './profile'
import type { World } from '../../model/world'
import { roadHalfWidth, sidewalkWidth, type Ground } from './ground'
import { patch, type EnvUniforms } from './patch'
import { orthoGLSL } from './imagery'
import type { Footprint } from './buildings'

export const LOCAL_SPAN = 5700

/** Ground albedo (sRGB) and data (R water, G vegetation, B street lighting) painted in metres. */
export function paintGround(geo: Geo, o: Site, world: World | null, fps: Footprint[], compact: boolean) {
  const span = world?.dem.span ?? LOCAL_SPAN
  const size = compact ? 2048 : 4096,
    dataSize = compact ? 1024 : 2048
  const project = (p: XY) => local(o.center, p)
  const canvas = (n: number) => {
    const c = document.createElement('canvas')
    c.width = c.height = n
    const ctx = c.getContext('2d', { alpha: false, willReadFrequently: false })!
    ctx.setTransform(n / span, 0, 0, n / span, n / 2, n / 2)
    return { c, ctx }
  }
  const outline = (ctx: CanvasRenderingContext2D, p: XY[]) => {
    if (!p.length) return
    ctx.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1])
  }
  const polygons = (ctx: CanvasRenderingContext2D, rings: XY[][]) => {
    ctx.beginPath()
    for (const r of rings) {
      outline(ctx, r.map(project))
      ctx.closePath()
    }
    ctx.fill()
  }
  const roads = geo.roads.map((r) => r.map(project))
  const classes = world && world.pack.roadClass.length === geo.roads.length ? world.pack.roadClass : null
  const byClass = (k: number) => roads.filter((_, i) => (classes ? classes[i] : 0) === k)
  const stroke = (ctx: CanvasRenderingContext2D, list: XY[][], width: number, color: string) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    for (let i = 0; i < list.length; i += 150) {
      ctx.beginPath()
      for (const r of list.slice(i, i + 150)) outline(ctx, r)
      ctx.stroke()
    }
  }

  // Water bodies are hydro-flattened in the DEM: flat cells under the regional water mask are water,
  // which completes local polygons that stop at the data edge.
  const flatWater: [number, number, number][] = []
  if (world) {
    const e = world.dem,
      n = e.n,
      cell = e.span / (n - 1)
    const r = world.region,
      rn = r.n
    const maskAt = (x: number, z: number) => {
      const u = Math.min(rn - 1.001, Math.max(0, (x / r.span + 0.5) * (rn - 1))),
        v = Math.min(rn - 1.001, Math.max(0, (z / r.span + 0.5) * (rn - 1)))
      const i = Math.floor(u),
        j = Math.floor(v),
        f = u - i,
        g = v - j
      const m = world.mask
      return (
        m[j * rn + i] * (1 - f) * (1 - g) + m[j * rn + i + 1] * f * (1 - g) + m[(j + 1) * rn + i] * (1 - f) * g + m[(j + 1) * rn + i + 1] * f * g
      )
    }
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const q = [e.data[j * n + i], e.data[j * n + i + 1], e.data[(j + 1) * n + i], e.data[(j + 1) * n + i + 1]]
        if (Math.max(...q) - Math.min(...q) > 1) continue
        const x = (i + 0.5) * cell - e.span / 2,
          z = (j + 0.5) * cell - e.span / 2
        if (maskAt(x, z) > 70) flatWater.push([x - cell / 2, z - cell / 2, cell])
      }
  }
  // one path, one fill: per-cell draws under a canvas blur filter overwhelm the GPU process
  const waterCells = (ctx: CanvasRenderingContext2D) => {
    if (!flatWater.length) return
    ctx.beginPath()
    for (const [x, z, c] of flatWater) ctx.rect(x - 0.5, z - 0.5, c + 1, c + 1)
    ctx.fill()
  }

  const { c: albedo, ctx: a } = canvas(size)
  // the shader swaps this exact fill for the regional land-cover picture once it has loaded
  a.fillStyle = '#747169'
  a.fillRect(-span / 2, -span / 2, span, span)
  a.fillStyle = '#4f5f3c'
  polygons(a, geo.parks)
  a.fillStyle = '#2a3f49'
  polygons(a, geo.water)
  waterCells(a)
  // contact occlusion around footprints
  a.filter = 'blur(' + Math.max(1, Math.round(size / 1400)) + 'px)'
  a.fillStyle = 'rgba(20,22,26,0.42)'
  a.beginPath()
  for (const f of fps) {
    outline(a, f.p)
    a.closePath()
  }
  a.fill()
  a.filter = 'none'
  a.lineJoin = a.lineCap = 'round'
  for (const k of [0, 1, 2]) stroke(a, byClass(k), (roadHalfWidth[k] + sidewalkWidth) * 2, '#878379')
  stroke(a, byClass(4), roadHalfWidth[4] * 2, '#a39a86')
  stroke(a, byClass(5), 5, '#5e544b')
  stroke(a, byClass(5), 0.5, '#2c2a28')
  stroke(a, byClass(3), roadHalfWidth[3] * 2 + 2, '#6b6a64')
  for (const k of [0, 1, 2]) stroke(a, byClass(k), roadHalfWidth[k] * 2, k === 0 ? '#3f4143' : '#393b3e')
  stroke(a, byClass(3), roadHalfWidth[3] * 2, '#3b3d40')
  if (!compact) {
    a.setLineDash([3, 9])
    stroke(a, byClass(1), 0.35, 'rgba(214,176,70,0.75)')
    a.setLineDash([])
    stroke(a, byClass(2), 0.6, 'rgba(214,176,70,0.7)')
    stroke(a, byClass(3), 0.35, 'rgba(230,230,220,0.55)')
  }

  const { c: data, ctx: d } = canvas(dataSize)
  d.fillStyle = '#000'
  d.fillRect(-span / 2, -span / 2, span, span)
  d.globalCompositeOperation = 'lighter'
  d.fillStyle = '#00ff00'
  polygons(d, geo.parks)
  d.lineJoin = d.lineCap = 'round'
  d.filter = 'blur(1px)'
  const glow = [0.5, 0.7, 0.85, 0.5, 0.3, 0]
  for (let k = 0; k < 5; k++) {
    const v = Math.round(glow[k] * 190)
    stroke(d, byClass(k), roadHalfWidth[k] * 2 + 1.5, `rgb(0,0,${v})`)
  }
  d.filter = 'none'
  d.globalCompositeOperation = 'source-over'
  // water: hard mask then a wide blur so the red channel doubles as distance from shore
  d.globalCompositeOperation = 'lighter'
  d.filter = 'blur(' + Math.round(dataSize / 180) + 'px)'
  d.fillStyle = '#800000'
  polygons(d, geo.water)
  waterCells(d)
  d.filter = 'none'
  d.fillStyle = '#7f0000'
  polygons(d, geo.water)
  waterCells(d)
  d.globalCompositeOperation = 'source-over'

  // where the aerial photograph is unreliable at street level: around towers it shows their leaning facades and long
  // mid-day shadows on the ground (reach grows with height), so close up the ground falls back to its local tone.
  // Few paths, no filter while drawing: per-shape draws under a canvas filter overwhelm the GPU process.
  const leanSize = compact ? 512 : 1024
  const { c: leanCanvas, ctx: l } = canvas(leanSize)
  l.fillStyle = '#000'
  l.fillRect(-span / 2, -span / 2, span, span)
  l.lineJoin = 'round'
  l.fillStyle = l.strokeStyle = '#fff'
  for (const [lo, hi, width] of [
    [16, 30, 14],
    [30, 60, 28],
    [60, 120, 50],
    [120, Infinity, 70],
  ]) {
    l.lineWidth = width
    l.beginPath()
    for (const f of fps) {
      if (f.h < lo || f.h >= hi) continue
      outline(l, f.p)
      l.closePath()
    }
    l.fill()
    l.stroke()
  }
  const soft = document.createElement('canvas')
  soft.width = soft.height = leanSize
  const sctx = soft.getContext('2d')!
  sctx.filter = 'blur(2px)'
  sctx.drawImage(leanCanvas, 0, 0)

  const map = new T.CanvasTexture(albedo)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = compact ? 2 : 8
  const info = new T.CanvasTexture(data)
  info.anisotropy = 2
  const lean = new T.CanvasTexture(soft)
  return { map, info, span, lean }
}

/** Heightfield grid with uv (u east, v north) and an optional skirt. */
function grid(span: number, n: number, height: (x: number, z: number) => number, skirt = 0) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * span,
        z = (j / n - 0.5) * span
      pos.push(x, height(x, z), z)
      uv.push(i / n, 1 - j / n)
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        c = a + n + 1,
        d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  if (skirt) {
    const edge: number[] = []
    for (let i = 0; i <= n; i++) edge.push(i)
    for (let j = 1; j <= n; j++) edge.push(j * (n + 1) + n)
    for (let i = n - 1; i >= 0; i--) edge.push(n * (n + 1) + i)
    for (let j = n - 1; j >= 1; j--) edge.push(j * (n + 1))
    edge.push(0)
    for (let k = 0; k < edge.length - 1; k++) {
      const a = edge[k],
        b = edge[k + 1]
      const base = pos.length / 3
      for (const v of [a, b]) {
        pos.push(pos[v * 3], pos[v * 3 + 1] - skirt, pos[v * 3 + 2])
        uv.push(uv[v * 2], uv[v * 2 + 1])
      }
      idx.push(a, base, b, b, base, base + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Regional land-cover picture shared by the local ground and the regional ring; fills in when loaded. */
export function regionPicture(world: World | null) {
  const uniforms = { regionColor: { value: null as T.Texture | null }, hasColor: { value: 0 } }
  if (world)
    new T.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'geo/' + world.pack.region.color, (tex) => {
      tex.colorSpace = T.SRGBColorSpace
      tex.flipY = false
      tex.anisotropy = 4
      tex.needsUpdate = true
      uniforms.regionColor.value = tex
      uniforms.hasColor.value = 1
    })
  return uniforms
}

/** Street lamps on a grid of `cell` metres: one lit point per cell (most cells), normalised so the cell average is 1,
 * as the globe's night lights are; close up it opens into a soft pool around a bright head, far away it becomes the
 * mean, so the carpet of light reads the same from the globe and from the city at the hand-over. */
export const lampGLSL = /* glsl */ `
float lampField(vec2 xz,float foot,float cell,float head){
  vec2 g=xz/cell,c=floor(g),f=fract(g);
  vec2 o=hash22(c+17.)*.7+.15;
  float lit=step(.28,hash12(c+5.3))/.72;
  vec2 q=(f-o)*cell;
  float d2=dot(q,q);
  float r=max(foot*1.2,head);
  float core=exp(-d2/(r*r))*cell*cell/(PI*r*r);
  float pool=exp(-d2/42.)*cell*cell/(PI*42.);
  return lit*mix(min(core,90.)*.3+pool*.7,1.,smoothstep(.25*cell,.9*cell,foot));
}
// Built-up land at night seen from kilometres away: lit streets on the block grid cityGrain paints by day (a street
// along the low edge of each 112 x 84 m block), lamps every 31 m along them, a few blocks dark. Averages to 1 like
// lampField, so the carpet keeps the brightness the globe hands over; past a block per pixel it is that mean.
float gridLights(vec2 p,float foot){
  vec2 blk=vec2(112.,84.);
  vec2 c=floor(p/blk),f=p-c*blk;
  float sw=7.+3.*step(.8,hash12(c*.37));
  float w=max(foot*.5,1.);
  vec2 d=abs(f-sw*.5);
  vec2 line=1.-smoothstep(sw*.25-w*.5,sw*.25+w,d);
  // lamps along each street: pools a block apart at most, the heads resolved only close up
  vec2 q=fract(p.yx/31.+hash12(c+3.1))-.5;
  vec2 lamp=.45+.55*exp(-q*q*(31.*31./(2.*max(w*w,9.))));
  // every street its own brightness (some dark), arterials every eighth line a good deal brighter
  vec2 art=step(7.5,mod(c,8.));
  vec2 seg=vec2(hash12(c*1.7+9.),hash12(c*2.3+4.));
  vec2 k=mix(step(.2,seg)*(.35+.65*seg),vec2(2.6),art);
  float on=max(line.x*lamp.x*k.x,line.y*lamp.y*k.y);
  // mean of 'on': line cover ~.1, lamps ~.58, street brightness ~.84
  return mix(on*20.,1.,smoothstep(blk.y*.12,blk.y*.45,foot));
}
// Street lighting on the local ground: a lamp in most cells of 'cell' metres, each a pool about ten metres across, read
// from the four nearest cells so pools run across cell borders into a continuous lit street. Pools average to 1 and
// carry a lamp tint each (most the city's own, some cooler LED retrofits, some older and warmer); 'heads' returns
// the bright lamp heads while they resolve. Past a few pixels per cell both turn into their mean.
vec3 lampPools(vec2 xz,float foot,float cell,vec3 tint,out float heads){
  vec2 b=floor(xz/cell-.5);
  vec3 pool=vec3(0.);
  heads=0.;
  float r=max(foot*.8,.7);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    vec2 c=b+vec2(i,j);
    vec2 o=(c+hash22(c+17.)*.7+.15)*cell;
    float h=hash12(c+5.3);
    float lit=step(.18,h);
    vec2 q=xz-o;
    float d2=dot(q,q);
    vec3 t=h>.86?vec3(.92,.94,1.):h>.74?tint*vec3(1.,.9,.75):tint;
    pool+=t*lit*exp(-d2*(1./60.5));
    heads+=lit*exp(-d2/(r*r));
  }
  float far=smoothstep(.18*cell,.65*cell,foot);
  heads*=min(cell*cell/(PI*r*r*.82),60.)*(1.-far);
  return mix(pool*(cell*cell/(PI*60.5*.82)),tint,far);
}
`

/** Value noise and fbm sampled with explicit gradients, so they are defined anywhere in the program (inside branches
 * and loops that exit early): `q` is `p*k` plus any offset for the world position `p`, whose screen derivatives the
 * surface stores in `ngX`, `ngY` at its top, in uniform control flow. */
export const gradNoiseGLSL = /* glsl */ `
vec2 ngX;
vec2 ngY;
float vnoiseG(vec2 q,float k){return textureGrad(noiseMap,q*(1./64.),ngX*(k/64.),ngY*(k/64.)).r;}
float fbmG(vec2 q,float k){
  vec2 a=ngX*(k/64.),b=ngY*(k/64.);
  float s=.5*textureGrad(noiseMap,q*(1./64.),a,b).r;
  s+=.25*textureGrad(noiseMap,q*(2.03/64.)+.37,a*2.03,b*2.03).g;
  s+=.125*textureGrad(noiseMap,q*(4.11/64.)+.71,a*4.11,b*4.11).b;
  s+=.0625*textureGrad(noiseMap,q*(8.27/64.)+.13,a*8.27,b*8.27).a;
  return s/.9375;
}
`

/** The regional ground as both the regional mesh and the rim of the local terrain draw it, so they meet without a
 * step; plus procedural grain for built-up land seen from a few kilometres (block streets, parcel roofs, yards and
 * canopy) that averages to the land-cover colour, and a lot mosaic for the unbuilt ground inside the city. */
export const groundGLSL = /* glsl */ `
vec3 regionLand(vec3 c,vec2 p){
  float cl=dot(c,vec3(.2126,.7152,.0722));
  return mix(vec3(cl),c,.82)*(.78+.18*fbmG(p*.004,.004))*mix(.8,1.,smoothstep(3200.,9000.,max(abs(p.x),abs(p.y))));
}
float coverBuilt(vec3 c){float l=dot(pow(c,vec3(1./2.2)),vec3(.3,.55,.15));return smoothstep(.34,.5,l);}
// city fabric for land the land-cover picture calls built-up: N-S block grid with streets, roofs and yards per parcel
vec3 cityGrain(vec3 land,vec2 p,float built,float foot){
  float resolve=1.-smoothstep(5.,14.,foot);
  if(resolve<.01||built<.01)return land;
  vec2 blk=vec2(112.,84.);
  vec2 g=p/blk,c=floor(g),f=fract(g)*blk;
  float sw=7.+3.*step(.8,hash12(c*.37));
  float street=1.-step(sw,f.x)*step(sw,f.y);
  vec2 pc=floor((f-sw)/vec2(16.,24.));
  float h=hash12(c*7.1+pc*1.31);
  float roof=step(.42-.3*built,h);
  vec3 rc=h<.55?vec3(.62,.62,.6):h<.7?vec3(.24,.23,.22):h<.82?vec3(.3,.16,.1):h<.92?vec3(.42,.41,.38):vec3(.1,.1,.1);
  vec3 yard=mix(vec3(.08,.12,.05),vec3(.17,.17,.12),hash12(pc+c*3.3));
  float canopy=smoothstep(.55,.7,fbmG(p*.05+c,.05))*(1.-built*.7);
  vec3 parcel=mix(yard,rc,roof);
  parcel=mix(parcel,vec3(.05,.09,.04),canopy*(1.-roof*.6));
  vec3 fab=mix(parcel,vec3(.11,.11,.12),street);
  // keep the land-cover picture's tone from afar: the fabric only redistributes it
  float lf=dot(land,vec3(.3,.59,.11)),lp=dot(fab,vec3(.3,.59,.11));
  fab*=clamp(lf/max(lp,.02),.6,1.6);
  return mix(land,mix(land,fab,.85),resolve*built);
}
// unbuilt ground between buildings: lawns, car parks with cars, concrete plazas, gravel, by parcel
vec3 lotMosaic(vec3 base,vec2 p,float paved,float foot){
  vec2 pc=floor(p/vec2(19.,27.));
  float h=hash12(pc*1.7+3.1);
  vec3 c;
  if(h<.38-.3*paved)c=mix(vec3(.09,.14,.06),vec3(.15,.19,.09),hash12(pc+.7));
  else if(h<.68){
    // car park: cars as 2.4 × 4.8 m flecks while they resolve, their average beyond
    c=vec3(.11,.11,.115);
    vec2 cc=floor(p/vec2(2.6,5.2));
    float hc=hash12(cc*1.31+pc);
    vec3 car=hc<.3?vec3(.62):hc<.5?vec3(.03):hc<.65?vec3(.32,.33,.35):hc<.75?vec3(.35,.04,.03):hc<.85?vec3(.06,.12,.3):vec3(.4,.38,.34);
    float on=step(.42,hash12(cc*.77+pc*2.))*step(.15,fract(p.x/2.6))*step(.1,fract(p.y/5.2));
    c=mix(c,mix(c,car,on),1.-smoothstep(.8,2.4,foot));
    c=mix(c,vec3(.2),smoothstep(.8,2.4,foot)*.35);
  }
  else if(h<.86)c=vec3(.36,.35,.33);
  else c=vec3(.26,.24,.21);
  return c*(.85+.3*fbmG(p*.2,.2));
}
`

const waterGLSL = /* glsl */ `
// Wind-driven sea: a long swell, wind waves and capillary ripples travelling down the wind, each octave faded out
// once its wavelength falls under a few pixels (foot = pixel footprint, m) so distant water does not shimmer.
// 'wind' is the cloud drift (a running offset): only its direction is used. The slope variance of the octaves faded
// out goes to seaLost: it becomes roughness, so far water keeps its glitter path instead of turning into a mirror.
float seaLost=0.;
vec3 seaNormal(vec2 p,float t,vec2 wind,float rough,float foot){
  seaLost=0.;
  float a=.055*rough;
  for(int i=0;i<5;i++){
    float L=52./pow(2.15,float(i));
    float gone=smoothstep(L*.18,L*.6,foot)*(i>2?rough:1.);
    seaLost+=a*a*gone*gone;
    a*=.62;
  }
  vec2 d=length(wind)>.01?normalize(wind):vec2(.8,.6);
  mat2 r=mat2(d.x,d.y,-d.y,d.x);
  vec2 q=p*r,qx=ngX*r,qy=ngY*r;
  vec2 s=vec2(0.);
  float amp=.055*rough;
  for(int i=0;i<5;i++){
    float L=52./pow(2.15,float(i));
    float fade=1.-smoothstep(L*.18,L*.6,foot);
    if(fade<=0.)break;
    vec2 uv=q/L*vec2(1.,.5)+vec2(t*sqrt(9.81/(6.2832*L))*.16,float(i)*.37);
    vec2 k=vec2(1.,.5)/(L*16.),ux=qx*k,uy=qy*k;
    vec2 g=textureGrad(noiseMap,uv*(1./16.),ux,uy).rg-.5+textureGrad(noiseMap,uv*(1./16.)*1.93+.41,ux*1.93,uy*1.93).ba-.5;
    s+=g*amp*fade*(i>2?rough:1.);
    amp*=.62;
  }
  s=r*s;
  return normalize(vec3(s.x,1.,s.y));
}
// sun glitter: tiny facets turned to the sun, a hashed sparkle field around the mirror direction; it belongs to the
// near field (a pixel that spans metres already shows the averaged highlight through the BRDF)
float glitter(vec3 n,vec3 eye,vec3 sun,vec2 p,float t,float foot){
  float near=1.-smoothstep(.6,3.5,foot);
  if(near<=0.||sun.y<=0.)return 0.;
  vec3 h=normalize(eye+sun);
  float nh=max(dot(n,h),0.);
  vec2 c=floor(p*3.+t*.6);
  float spark=step(.988,hash12(c+floor(t*7.)));
  return near*spark*pow(nh,600.)*smoothstep(0.,.08,sun.y);
}
`

/** The aerial photograph as ground: toned to an albedo, then, where a photo pixel spans more than a few screen
 * pixels, procedural texture by what the photo shows (grass and clover, soil, concrete grain and stains, asphalt
 * aggregate), keeping the photo's colour on average so the hand-over from above is invisible. */
const photoGLSL = /* glsl */ `
float photoVeg(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));return clamp((c.g-.5*(c.r+c.b))/max(l,.004)*2.2,0.,1.);}
// c: the photo albedo; soft: the same a few metres wide; plaza: 0…1 near towers, where open ground is forecourt paving.
// Up close the photo's own 1.4 m texture gives way to its local colour, read as a material map (vegetation, soil,
// paving, asphalt) with crisp, irregular edges between materials, and each material gets structure at the scales a
// pedestrian sees (slabs and joints, repairs and stains, blades and clover)
vec3 groundDetail(vec3 c,vec3 soft,vec2 p,float foot,float plaza,out float veg,out float paved){
  float k=1.-smoothstep(.3,1.4,foot);
  vec3 b=mix(c,soft,k);
  // up close the sky-blue cast of the photo's shade goes: ground under shade is the ground's own colour
  b.b=mix(b.b,min(b.b,max(b.r,b.g)),k);
  float l=dot(b,vec3(.2126,.7152,.0722));
  float n1=vnoiseG(p*7.3,7.3),n2=vnoiseG(p*19.1,19.1),n3=vnoiseG(p*47.,47.);
  float edge=(vnoiseG(p*.9,.9)-.5)*.6+(n1-.5)*.2;
  veg=photoVeg(b)*(1.-plaza*.8);
  veg=mix(veg,smoothstep(.38,.62,veg+edge*k),k);
  float soil=clamp((b.r-b.b)/max(l,.004)*1.4-.35,0.,1.)*(1.-veg)*(1.-plaza);
  paved=clamp(1.-veg-soil,0.,1.);
  if(k<.01)return c;
  // the photo's light and shade (tree shadows, canopy seen from above) is not the ground's colour: up close each
  // material leans to its own albedo, so the dynamic sun and the 3D trees do the shading
  float darkP=(1.-smoothstep(.05,.1,l))*(1.-plaza);
  float target=veg*.075+soil*.1+paved*mix(mix(.13,.19,plaza),.06,darkP);
  b*=mix(1.,clamp(target/max(l,.004),.6,2.2),k*.75);
  // paving reads grey: most of the photo's tint up close is light and shade, not stone
  float lb=dot(b,vec3(.2126,.7152,.0722));
  b=mix(b,mix(vec3(lb),b,.45),paved*k);
  l=dot(b,vec3(.2126,.7152,.0722));
  // grass: blades, clover and dry patches around the photo's green
  float blades=n1*.4+n2*.33+n3*.27;
  vec3 g=b*vec3(1.06,1.02,.72)*(.55+.9*blades)*mix(vec3(1.),vec3(1.18,1.08,.7),smoothstep(.56,.8,vnoiseG(p*1.3,1.3))*.7);
  g=mix(g,b*vec3(.72,.86,.6),smoothstep(.6,.74,vnoiseG(p*3.1+7.,3.1))*.55);
  // light paving: slabs laid in 1.5–3 m grids per lot, each slab its own shade, dark joints, stains and grime
  float grain=vnoiseG(p*13.,13.)*.5+vnoiseG(p*37.,37.)*.3+n3*.2;
  float stain=fbmG(p*.45,.45);
  vec3 pv=b*(.86+.28*grain)*(.8+.4*stain);
  vec2 lot=floor(p/23.);
  vec2 sz=vec2(1.5+hash12(lot)*1.5,1.5+hash12(lot+3.1)*1.5);
  vec2 sp=p/sz+hash22(lot)*3.;
  vec2 sf=abs(fract(sp)-.5);
  float joint=smoothstep(.46,.49,max(sf.x,sf.y))*(1.-smoothstep(.06,.18,foot));
  pv*=(.9+.2*hash12(floor(sp)+lot*7.))*(1.-.45*joint);
  // asphalt: aggregate, patched repairs in darker and lighter rectangles, tyre-polished bands, oil drips, cracks
  vec2 rc=floor(p/vec2(5.3,3.1)+hash22(lot)*7.);
  float repair=step(.82,hash12(rc+lot))*(.82+.36*hash12(rc*1.7));
  vec3 as=b*(.78+.44*step(.78,vnoiseG(p*61.,61.)))*(.86+.28*grain)*mix(1.,repair,step(.5,repair));
  as*=.86+.28*fbmG(p*.9,.9);
  float drip=smoothstep(.72,.8,vnoiseG(p*2.3+11.,2.3))*smoothstep(.55,.7,vnoiseG(p*.31,.31));
  as*=1.-.35*drip;
  float crack=1.-smoothstep(.0,.035,abs(vnoiseG(p*.7+3.,.7)-.5))*smoothstep(.45,.6,vnoiseG(p*.13,.13));
  as*=mix(1.,.6,(1.-crack)*(1.-smoothstep(.05,.25,foot)));
  pv=mix(pv,as,darkP);
  // soil and bark mulch
  vec3 so=b*(.65+.6*fbmG(p*2.3,2.3))*(.88+.24*n2);
  vec3 d=g*veg+so*soil+pv*paved;
  return mix(c,d,k);
}
`

/** Local terrain from the DEM with roads, parks, water and night glow painted on. */
export function terrainMesh(
  pr: CityProfile,
  ground: Ground,
  world: World | null,
  paint: ReturnType<typeof paintGround>,
  env: EnvUniforms,
  picture: ReturnType<typeof regionPicture>,
) {
  const n = world ? world.dem.n - 1 : 64
  const half = paint.span / 2
  const geometry = grid(
    paint.span,
    n,
    (x, z) => {
      const t = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - (half - 380)) / 360))
      return ground.height(x, z) + (ground.far(x, z) - ground.height(x, z)) * t * t * (3 - 2 * t)
    },
    world ? 1.5 : 0,
  )
  const material = patch(new T.MeshStandardMaterial({ map: paint.map, roughness: 0.92 }), env, {
    key: 'ground',
    mirror: 'max(waterMask,puddleF*.8)',
    uniforms: { groundData: { value: paint.info }, groundLean: { value: paint.lean ?? null }, ...picture, regionSpan: { value: world?.region.span ?? 80000 } },
    fragmentPars: `const vec3 streetLamp=vec3(${pr.lamp.map((v) => v.toFixed(3)).join(',')});uniform sampler2D groundData;uniform sampler2D groundLean;uniform sampler2D regionColor;uniform float hasColor;uniform float regionSpan;uniform float night;uniform float wet;uniform float daylight;float waterMask;vec3 waterN;float urbanFar;float photoA;float photoVegF;float asphaltF;float puddleF;float grassF;\n${orthoGLSL}\n${gradNoiseGLSL}\n${waterGLSL}\n${lampGLSL}\n${groundGLSL}\n${photoGLSL}`,
    surface: /* glsl */ `
      vec4 gd=texture2D(groundData,vMapUv);
      vec2 p=vWorld.xz;
      vec2 gx=dFdx(p),gy=dFdy(p);
      ngX=gx;ngY=gy;
      float footG=length(abs(gx)+abs(gy));
      float leanMask=texture2D(groundLean,vMapUv).r;
      float dist=length(cameraPosition-vWorld);
      // the photograph, sampled in uniform control flow; close up its 1.4 m pixels are nudged by a little noise so
      // edges fray like the real thing instead of smearing into bilinear gradients
      float near=1.-smoothstep(.15,1.2,footG);
      vec2 warp=(vnoise4(p*.83).xy-.5)*.8*near;
      vec4 ph=orthoColorAt(p+warp,gx,gy);
      vec4 phLocal=orthoBlur(p,36.);
      vec4 phSoft=orthoBlur(p,9.);
      photoA=ph.a;
      waterMask=smoothstep(.4,.52,gd.r);
      float deep=smoothstep(.5,.95,gd.r);
      float nearby=1.-smoothstep(150.,900.,dist);
      vec3 base=diffuseColor.rgb;
      vec3 cover=texture2D(regionColor,p/regionSpan+.5).rgb;
      urbanFar=0.;
      float cheb=max(abs(vWorld.x),abs(vWorld.z))+sin(vWorld.x*.0031+vWorld.z*.0017)*140.+sin(vWorld.x*.011-vWorld.z*.013)*60.;
      if(hasColor>.5){
        float clum=dot(pow(cover,vec3(1./2.2)),vec3(.3,.55,.15));
        // from kilometres up the city reads as the region's carpet of lamps, as it does from the globe
        urbanFar=smoothstep(.36,.5,clum)*(.45+.75*smoothstep(.5,.58,clum))*smoothstep(2600.,5200.,dist);
        if(phLocal.a>0.)urbanFar=mix(urbanFar,(1.-smoothstep(.12,.4,photoVeg(phLocal.rgb)))*smoothstep(.03,.07,dot(phLocal.rgb,vec3(.2126,.7152,.0722)))*smoothstep(2600.,5200.,dist),phLocal.a);
        if(photoA<.999){
          float fill=1.-smoothstep(.004,.018,distance(base,vec3(.178,.168,.141)));
          float builtC=coverBuilt(cover);
          // open ground between buildings: a mosaic of lots instead of one flat tone
          vec3 open=cover*1.05;
          if(fill>.01&&footG<22.)open=mix(open,lotMosaic(cover,p,builtC,footG),.7*(1.-smoothstep(9.,22.,footG)));
          base=mix(base,open,fill*.85);
        }
      }
      float lum=dot(base,vec3(.3,.59,.11));
      asphaltF=1.-smoothstep(.03,.07,lum);
      grassF=gd.g;
      if(photoA<.999){
        base*=mix(1.,.82+.36*fbmG(p*.11,.11),.7);
        // close up the painted ground (1.4 m per texel) needs grain of its own: gravel, soil, worn paving
        if(nearby>0.){
          base*=mix(1.,.9+.2*vnoiseG(p*1.9,1.9),nearby);
          float close=1.-smoothstep(25.,170.,dist);
          if(close>0.)base*=mix(1.,.74+.52*(vnoiseG(p*5.7,5.7)*.55+vnoiseG(p*16.3,16.3)*.3+vnoiseG(p*41.,41.)*.15),close);
        }
        if(grassF>.01)base=mix(base,base*vec3(.9,1.08,.82)*(.8+.5*fbmG(p*.35,.35)),grassF*.6);
      }
      photoVegF=0.;
      if(photoA>0.){
        vec3 pc=phLocal.a>0.?phLocal.rgb:ph.rgb;
        // around towers, close up: the neighbourhood's tone instead of photographed facades and shadows
        float lean=leanMask*(1.-smoothstep(.5,2.2,footG));
        vec3 alb=orthoTone(mix(ph.rgb,pc,lean*.8),pc);
        float paved;
        vec3 soft=orthoTone(mix(phSoft.a>0.?phSoft.rgb:ph.rgb,pc,lean*.8),pc);
        alb=groundDetail(alb,soft,p,footG,lean,photoVegF,paved);
        float al=dot(alb,vec3(.2126,.7152,.0722));
        base=mix(base,alb,photoA);
        asphaltF=mix(asphaltF,(1.-smoothstep(.05,.12,al))*paved,photoA);
        grassF=mix(grassF,photoVegF,photoA);
      }
      puddleF=wet>0.?wet*smoothstep(.56,.66,fbm(p*.13+3.))*asphaltF:0.;
      base*=1.-wet*(.25+.2*asphaltF);
      // where buildings and trees thin out toward the edge, the painted ground turns into the regional ground with the
      // same procedural city fabric the regional mesh shows beyond, over ~700 m along a ragged line: no rectangle.
      // The photograph needs no such hand-over: it is the same picture on both sides.
      float rim=smoothstep(2150.,2780.,cheb);
      if(hasColor>.5&&rim>0.&&photoA<.999)base=mix(base,cityGrain(regionLand(cover,p),p,coverBuilt(cover),footG),rim*(1.-photoA));
      // water: colour by depth (distance from the shore) and by the photograph's own water, where shoals, sediment
      // and shade read lighter or greener; a wet band and a little broken foam where it meets the land
      // the photograph's water (glint, wakes, boats, compression) is never shown: only its broad tone, 36 m wide,
      // marks shoals and turbid water
      float shoalP=phLocal.a>0.?smoothstep(.02,.07,dot(phLocal.rgb,vec3(.2126,.7152,.0722)))*phLocal.a:0.;
      vec3 sea=mix(vec3(.028,.058,.056),vec3(.005,.016,.03),deep);
      sea=mix(sea,vec3(.03,.062,.06),shoalP*.45*(1.-deep*.6));
      sea=mix(sea,vec3(.006,.018,.03),rim);
      float shore=smoothstep(.44,.48,gd.r)*(1.-smoothstep(.49,.53,gd.r));
      float foam=shore*smoothstep(.55,.75,fbm(p*.42+stamp*vec2(.06,.035)))*(1.-smoothstep(1.,6.,footG));
      sea=mix(sea,vec3(.32,.34,.33),foam*.18);
      base*=1.-.25*smoothstep(.3,.4,gd.r)*(1.-waterMask);
      diffuseColor.rgb=mix(base,sea,waterMask);
      waterN=vec3(0.,1.,0.);
      if(waterMask>0.)waterN=seaNormal(p,stamp,wind,1.+wet,footG);
    `,
    roughness: 'roughnessFactor=mix(mix(.92-grassF*.02,.86,asphaltF*.6)*(1.-puddleF*.82)-wet*.3*asphaltF,sqrt(.002+seaLost*11.)+.05*wet,waterMask);',
    normal: 'normal=normalize(mix(normal,(viewMatrix*vec4(waterN,0.)).xyz,waterMask));',
    // lamp heads and pools along every lit street; close to the camera street life's own lamps take over
    emissive: /* glsl */ `{
      float foot=footG;
      float near=smoothstep(380.,850.,dist);
      // the light pools throw onto pavements, forecourts and front gardens is the street mask a mip or two coarser
      float heads;
      vec3 pools=mix(streetLamp,lampPools(vWorld.xz,foot,26.,streetLamp,heads),near);
      float spill=max(0.,textureLod(groundData,vMapUv,2.3).b*1.6-gd.b);
      vec3 road=(gd.b*(.42*streetLamp+.58*pools)+spill*.55*pools)*(1.-waterMask);
      totalEmissiveRadiance+=(road*.024*(1.+wet*1.2)+streetLamp*heads*gd.b*.0035*near)*night;
      if(urbanFar>0.)totalEmissiveRadiance+=urbanFar*gridLights(vWorld.xz,foot)*streetLamp*mix(.16,.016,photoA)*${pr.nightlife.toFixed(2)}*night*(1.-waterMask);
      if(waterMask>0.)totalEmissiveRadiance+=glitter(waterN,eyeDir,sunDir,vWorld.xz,stamp,foot)*cloudSun*2.5*waterMask*(1.-wet*.8);
    }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  mesh.name = 'terrain'
  return mesh
}

/** Regional terrain to 40 km with land cover and water, dropping with the Earth's curvature. */
export function regionMesh(world: World | null, env: EnvUniforms, inner: number, picture: ReturnType<typeof regionPicture>, pr: CityProfile) {
  const span = world?.region.span ?? 80000,
    n = world ? world.region.n - 1 : 128
  const cell = span / n
  const height = world
    ? (x: number, z: number) => {
        const e = world.region,
          s = e.n - 1
        const u = Math.min(s, Math.max(0, (x / e.span + 0.5) * s)),
          v = Math.min(s, Math.max(0, (z / e.span + 0.5) * s))
        const i = Math.min(s - 1, Math.floor(u)),
          j = Math.min(s - 1, Math.floor(v))
        const f = u - i,
          g = v - j
        const at = (a: number, b: number) => e.data[b * e.n + a]
        const raw = at(i, j) * (1 - f) * (1 - g) + at(i + 1, j) * f * (1 - g) + at(i, j + 1) * (1 - f) * g + at(i + 1, j + 1) * f * g
        return e.min + (raw / 65535) * (e.max - e.min) - world.dem.min
      }
    : () => -1
  const geometry = grid(span, n, height)
  // drop the cells hidden under the local terrain
  const index = geometry.index!.array as Uint32Array | Uint16Array
  const pos = geometry.getAttribute('position')
  const keep: number[] = []
  const lim = inner / 2 - cell
  for (let t = 0; t < index.length; t += 3) {
    let inside = 0
    for (let k = 0; k < 3; k++) {
      const v = index[t + k]
      if (Math.abs(pos.getX(v)) < lim && Math.abs(pos.getZ(v)) < lim) inside++
    }
    if (inside < 3) keep.push(index[t], index[t + 1], index[t + 2])
  }
  geometry.setIndex(keep)
  let mask: T.DataTexture | null = null
  if (world) {
    mask = new T.DataTexture(world.mask, world.region.n, world.region.n, T.RedFormat, T.UnsignedByteType)
    mask.magFilter = mask.minFilter = T.LinearFilter
    mask.needsUpdate = true
  }
  const uniforms = { ...picture, regionMask: { value: mask }, inner: { value: inner } }
  const material = patch(new T.MeshStandardMaterial({ roughness: 0.95 }), env, {
    key: 'region',
    uniforms,
    vertexPars: 'uniform float inner;varying vec2 vRegionUv;',
    displace: /* glsl */ `
      vRegionUv=vec2(position.x/${span.toFixed(1)}+.5,position.z/${span.toFixed(1)}+.5);
      float r2=dot(position.xz,position.xz);
      transformed.y-=r2/1.272e7;
    `,
    fragmentPars: `uniform sampler2D regionColor;uniform sampler2D regionMask;uniform float hasColor;uniform float wet;uniform float night;varying vec2 vRegionUv;float waterMask;vec3 waterN;float urban;const vec3 streetLamp=vec3(${pr.lamp.map((v) => v.toFixed(3)).join(',')});\n${orthoGLSL}\n${gradNoiseGLSL}\n${waterGLSL}\n${lampGLSL}\n${groundGLSL}\n${photoGLSL}`,
    surface: /* glsl */ `
      vec2 p=vWorld.xz;
      vec2 gx=dFdx(p),gy=dFdy(p);
      ngX=gx;ngY=gy;
      float foot=length(abs(gx)+abs(gy));
      vec4 ph=orthoColorAt(p,gx,gy);
      vec4 phLocal=orthoBlur(p,500.);
      vec3 land=mix(vec3(.075,.085,.05),vec3(.13,.12,.09),fbm(p*.0004))*(.8+.4*fbm(p*.003));
      urban=0.;
      if(hasColor>.5){
        vec3 c=texture2D(regionColor,vRegionUv).rgb;
        land=cityGrain(regionLand(c,p),p,coverBuilt(c),foot);
        // the land-cover picture places the light, as on the globe: arterials as lines, built-up land as lamps
        float lum=dot(pow(c,vec3(1./2.2)),vec3(.3,.55,.15));
        float built=smoothstep(.36,.5,lum);
        urban=smoothstep(.6,.74,lum)*.9+built*(.45+.75*smoothstep(.5,.58,lum))*gridLights(p,foot);
      }
      // where the photograph covers the region its built-up land (not vegetation, not water) places the lamps: finer
      // and truer than the 78 m land-cover picture
      if(phLocal.a>0.){
        float pb=(1.-smoothstep(.12,.4,photoVeg(phLocal.rgb)))*smoothstep(.03,.07,dot(phLocal.rgb,vec3(.2126,.7152,.0722)));
        urban=mix(urban,pb*.1*gridLights(p,foot),phLocal.a);
      }
      // beyond the photograph (its outer rim) the fallback leans toward the photograph's mean land colour
      if(orthoOn>.5)land=mix(land,orthoMean*(.85+.3*fbm(p*.0011)),.55*orthoFade.z);
      if(ph.a>0.)land=mix(land,orthoTone(ph.rgb,phLocal.a>0.?phLocal.rgb:ph.rgb),ph.a);
      float m=${world ? 'texture2D(regionMask,vRegionUv).r' : '0.'};
      waterMask=smoothstep(.35,.65,m);
      // the 311 m water mask is soft; inside its band the photograph decides: open water is dark and not green
      if(ph.a>0.){
        float pl=dot(ph.rgb,vec3(.2126,.7152,.0722));
        float wl=(1.-smoothstep(.022,.06,pl))*(1.-smoothstep(.0,.3,(ph.g-ph.b)/max(pl,.004)));
        float band=smoothstep(.03,.3,m)*(1.-smoothstep(.7,.97,m));
        waterMask=mix(waterMask,wl*smoothstep(.02,.25,m),band*ph.a);
      }
      vec3 sea=mix(vec3(.02,.045,.048),vec3(.006,.018,.03),smoothstep(.6,1.,m));
      diffuseColor.rgb=mix(land*(1.-.25*wet),sea,waterMask);
      waterN=seaNormal(p,stamp,wind,1.+wet,foot);
    `,
    roughness: 'roughnessFactor=mix(.95,sqrt(.0036+seaLost*11.),waterMask);',
    normal: 'normal=normalize(mix(normal,(viewMatrix*vec4(waterN,0.)).xyz,waterMask));',
    emissive: `totalEmissiveRadiance+=urban*streetLamp*.16*${pr.nightlife.toFixed(2)}*night*(1.-waterMask);`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.name = 'region'
  return mesh
}

/** Sea-level ring from the edge of the regional terrain to beyond the horizon, so the far field meets the sky in
 * haze as it does from the globe. Its colour is the region's mean land colour, mixed with water by the share of water
 * along the region's rim in each direction (64 azimuth bins, computed once on the CPU). */
export function horizonMesh(world: World | null, env: EnvUniforms, picture: ReturnType<typeof regionPicture>) {
  const span = world?.region.span ?? 80000
  const g = new T.RingGeometry(span * 0.47, 330000, 128, 8).rotateX(-Math.PI / 2)
  const bins = 64
  const share = new Uint8Array(bins * 4)
  if (world) {
    const n = world.region.n
    for (let b = 0; b < bins; b++) {
      let sum = 0,
        count = 0
      for (let k = -12; k <= 12; k++) {
        const a = ((b + k / 12) / bins) * Math.PI * 2
        const dx = Math.cos(a),
          dz = Math.sin(a)
        const m = 0.49 / Math.max(Math.abs(dx), Math.abs(dz))
        const i = Math.round((0.5 + dx * m) * (n - 1)),
          j = Math.round((0.5 + dz * m) * (n - 1))
        sum += world.mask[j * n + i] / 255
        count++
      }
      share[b * 4] = Math.round((sum / count) * 255)
    }
  }
  const water = new T.DataTexture(share, bins, 1, T.RGBAFormat, T.UnsignedByteType)
  water.wrapS = T.RepeatWrapping
  water.magFilter = water.minFilter = T.LinearFilter
  water.needsUpdate = true
  const land = { value: new T.Color(0.1, 0.11, 0.08) }
  const sampleLand = (tex: T.Texture | null) => {
    const img = tex?.image as HTMLImageElement | undefined
    if (!img?.width) return
    const c = document.createElement('canvas')
    c.width = c.height = 16
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0, 16, 16)
    const d = ctx.getImageData(0, 0, 16, 16).data
    let r = 0,
      gg = 0,
      b = 0,
      k = 0
    for (let i = 0; i < d.length; i += 4) {
      // skip water-blue pixels: the ring mixes water in by direction
      if (d[i + 2] > d[i] * 1.6 && d[i + 2] > 60) continue
      r += d[i]
      gg += d[i + 1]
      b += d[i + 2]
      k++
    }
    if (k) land.value.setRGB(r / k / 255, gg / k / 255, b / k / 255, T.SRGBColorSpace)
  }
  const material = patch(new T.MeshStandardMaterial({ roughness: 0.95 }), env, {
    key: 'horizon',
    noShadow: true,
    uniforms: { ringLand: land, ringWater: { value: water } },
    displace: `transformed.y=${(-(world ? world.dem.min : 0)).toFixed(2)}-dot(position.xz,position.xz)/1.2742e7;`,
    fragmentPars: 'uniform vec3 ringLand;uniform sampler2D ringWater;uniform float wet;uniform float night;float waterMask;uniform float orthoOn;uniform vec3 orthoFade;uniform vec3 orthoMean;',
    surface: /* glsl */ `
      vec2 p=vWorld.xz;
      float az=atan(p.y,p.x)/6.2831853;
      waterMask=smoothstep(.15,.85,texture2D(ringWater,vec2(az,.5)).r);
      vec3 rl=orthoOn>.5?mix(ringLand*.78,orthoMean*.85,orthoFade.z):ringLand*.78;
      vec3 land=rl*(.85+.3*fbm(p*.00004));
      diffuseColor.rgb=mix(land*(1.-.25*wet),vec3(.006,.018,.03),waterMask);
    `,
    roughness: 'roughnessFactor=mix(.95,.18,waterMask);',
    emissive: 'totalEmissiveRadiance+=vec3(1.,.7,.42)*.004*night*(1.-waterMask)*(.6+.8*fbm(vWorld.xz*.00006));',
  })
  const mesh = new T.Mesh(g, material)
  mesh.frustumCulled = false
  mesh.name = 'horizon'
  mesh.onBeforeRender = () => {
    if (picture.hasColor.value && !mesh.userData.sampled) {
      mesh.userData.sampled = true
      sampleLand(picture.regionColor.value)
    }
  }
  return mesh
}
