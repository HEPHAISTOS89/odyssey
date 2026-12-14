import * as T from 'three'
import { local } from '../../model/offers'
import type { Site } from './profile'
import type { Ground } from './ground'
import { patch, type EnvUniforms } from './patch'

/** Light kinds baked per vertex: 0 none, 1 floodlit from below, 2 warm window band, 3 LED geodesic,
 * 4 lamp ring, 5 coloured crown wash, 6 lit window columns. Finishes: 0 plain, 1 lattice (geodesic struts),
 * 2 limestone, 3 board-formed concrete, 4 painted steel, 5 glass, 6 window bays (glass and aluminium spandrels). */
interface Piece {
  g: T.BufferGeometry
  color: [number, number, number]
  rough: number
  metal: number
  glow: number
  finish: number
}

function merge(pieces: Piece[]) {
  const pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    tint: number[] = [],
    mat: number[] = [],
    bary: number[] = [],
    idx: number[] = []
  for (const p of pieces) {
    // lattice pieces keep only a band along each triangle edge (geodesic struts)
    const g = p.finish === 1 && p.g.index ? p.g.toNonIndexed() : p.g
    const base = pos.length / 3
    const P = g.getAttribute('position'),
      N = g.getAttribute('normal'),
      U = g.getAttribute('uv')
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i))
      nor.push(N.getX(i), N.getY(i), N.getZ(i))
      uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0)
      tint.push(...p.color)
      mat.push(p.rough, p.metal, p.glow, p.finish)
      bary.push(i % 3 === 0 ? 1 : 0, i % 3 === 1 ? 1 : 0, i % 3 === 2 ? 1 : 0)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base)
    else for (let i = 0; i < P.count; i++) idx.push(base + i)
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  out.setAttribute('tint', new T.Float32BufferAttribute(tint, 3))
  out.setAttribute('mat', new T.Float32BufferAttribute(mat, 4))
  out.setAttribute('bary', new T.Float32BufferAttribute(bary, 3))
  out.setIndex(idx)
  return out
}

const WHITE: [number, number, number] = [0.66, 0.66, 0.64]
const STEEL: [number, number, number] = [0.36, 0.37, 0.38]
const LIMESTONE: [number, number, number] = [0.45, 0.41, 0.33]
const CONCRETE: [number, number, number] = [0.42, 0.41, 0.38]
const GLASS: [number, number, number] = [0.02, 0.025, 0.03]

const kinds = ['needle', 'tower', 'empire']
/** The city's signature structure, or null when the site has none the renderer knows how to build. */
export function landmark(o: Site, ground: Ground, env: EnvUniforms) {
  const point = o.landmarks?.find((l) => kinds.includes(l.kind))
  if (!point) return null
  const [x, z] = local(o.center, point.point)
  const pieces: Piece[] = []
  const add = (g: T.BufferGeometry, color: [number, number, number], rough = 0.5, metal = 0, glow = 0, finish = 0) => {
    pieces.push({ g, color, rough, metal, glow, finish })
    return g
  }
  const cyl = (a: number, b: number, h: number, y: number, color = WHITE, glow = 0, rough = 0.5, metal = 0, seg = 48, finish = 4) =>
    add(new T.CylinderGeometry(a, b, h, seg).translate(0, y, 0), color, rough, metal, glow, finish)
  let height = 180
  if (point.kind === 'needle') {
    cyl(4.6, 6.6, 150, 75, [0.55, 0.55, 0.53], 1)
    // three tapering leg pairs pinched at the waist
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      for (const [k, sign] of [
        [0, -1],
        [1, 1],
      ]) {
        const beam = new T.CylinderGeometry(1.5, 2.1, 80, 10)
        beam.rotateZ(-sign * 0.2)
        beam.translate(11 - k * 4, k * 76 + 40, 0)
        beam.rotateY(a)
        add(beam, WHITE, 0.42, 0.1, 1, 4)
        const brace = new T.CylinderGeometry(0.6, 0.6, 18, 6).rotateZ(Math.PI / 2).translate(9, 112, 0).rotateY(a + 0.5)
        add(brace, WHITE, 0.42, 0.1, 1, 4)
      }
    }
    cyl(26, 11, 9, 145, [0.58, 0.59, 0.58], 1, 0.4, 0.2)
    // the glazed restaurant ring, lit from inside after dark
    cyl(23.5, 24.5, 9, 153.5, GLASS, 2, 0.05, 0, 48, 5)
    cyl(27.5, 27.5, 1.2, 149, [0.78, 0.76, 0.72], 4)
    cyl(27.2, 27.2, 0.9, 158, [0.78, 0.76, 0.72], 4)
    cyl(27.5, 23, 2.2, 159.6, [0.72, 0.6, 0.36], 1, 0.32, 0.65)
    cyl(14, 27.5, 6, 163.5, [0.72, 0.6, 0.38], 1, 0.32, 0.65)
    cyl(8, 14, 4, 168.5, [0.62, 0.62, 0.6], 1)
    cyl(0.6, 2.1, 26, 183, [0.62, 0.62, 0.6], 4)
    cyl(19, 17, 4, 3, GLASS, 2, 0.08, 0, 48, 5)
    cyl(23, 20, 1, 5.4, [0.7, 0.68, 0.62], 1)
    height = 197
  } else if (point.kind === 'tower') {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4
      add(new T.CylinderGeometry(3.2, 3.6, 150, 24).translate(Math.cos(a) * 4.6, 75, Math.sin(a) * 4.6), CONCRETE, 0.88, 0, 1, 3)
    }
    add(new T.SphereGeometry(17.8, 32, 24).translate(0, 152, 0), GLASS, 0.12, 0, 2, 5)
    add(new T.IcosahedronGeometry(19.4, 3).translate(0, 152, 0), [0.58, 0.56, 0.53], 0.32, 0.75, 3, 1)
    cyl(9, 12, 4, 133, CONCRETE, 1, 0.8, 0, 32, 3)
    height = 176
  } else {
    // Empire State: limestone setbacks with continuous window bays, a lit crown and the mast
    const tiers: [number, number, number, number][] = [
      [92, 58, 76, 38],
      [77, 48, 63, 107],
      [58, 45, 148, 212],
      [49, 39, 33, 303],
      [36, 30, 27, 333],
      [21, 21, 21, 357],
    ]
    for (const [w, d, h, y] of tiers) {
      const top = y > 290
      add(new T.BoxGeometry(w, h, d).translate(0, y, 0), LIMESTONE, 0.78, 0, top ? 5 : 1, 2)
      for (let j = -3; j < 4; j++) {
        add(new T.BoxGeometry(w * 0.07, h - 4, d + 0.6).translate(j * w * 0.126, y, 0), [0.07, 0.075, 0.08], 0.25, 0.4, top ? 5 : 6, 6)
        add(new T.BoxGeometry(w + 0.6, h - 4, d * 0.07).translate(0, y, j * d * 0.126), [0.07, 0.075, 0.08], 0.25, 0.4, top ? 5 : 6, 6)
      }
    }
    cyl(5, 9, 36, 385, [0.52, 0.52, 0.5], 5, 0.45, 0.4, 24)
    cyl(0.8, 2, 52, 429, STEEL, 4, 0.4, 0.7, 12)
    height = 458
  }
  const geometry = merge(pieces)
  pieces.forEach((p) => p.g.dispose())
  const material = patch(new T.MeshStandardMaterial(), env, {
    key: 'landmark-' + point.kind,
    vertexPars:
      'attribute vec3 tint;attribute vec4 mat;attribute vec3 bary;varying vec3 vTint;varying vec4 vMat;varying vec3 vBary;varying float vHeight;',
    vertex: 'vTint=tint;vMat=mat;vBary=bary;vHeight=position.y;',
    uniforms: { axis: { value: new T.Vector2(x, z) } },
    fragmentPars: /* glsl */ `
      varying vec3 vTint;varying vec4 vMat;varying vec3 vBary;varying float vHeight;
      uniform float night;uniform float daylight;uniform float minute;uniform vec3 skyIrr;uniform vec2 axis;
      float ribAngle(){return atan(vWorld.z-axis.y,vWorld.x-axis.x)/6.2831853+.5;}
      float lmGlass;float lmH;vec3 lmGlow;float lmRough;float lmMetal;
    `,
    surface: /* glsl */ `
      diffuseColor.rgb=vTint;
      float kind=floor(vMat.z+.5),finish=floor(vMat.w+.5);
      float edge=min(min(vBary.x,vBary.y),vBary.z);
      if(finish==1.&&edge>.06+.04*smoothstep(150.,900.,length(cameraPosition-vWorld)))discard;
      lmGlass=0.;lmH=0.;lmGlow=vec3(0.);lmRough=vMat.x;lmMetal=vMat.y;
      float n=night;
      float px=length(fwidth(vWorld));
      float near=1.-smoothstep(.02,.12,px);
      // horizontal coordinate along a flat face, around the axis on round ones
      float across=dot(vWorld.xz,normalize(vec2(-Nw.z,Nw.x)+1e-5));
      float around=ribAngle()*2.*3.14159*length(vWorld.xz-axis);
      if(finish==2.){
        // dressed limestone: coursed blocks, each a shade apart, soot in the joints, weathering at the setbacks
        float row=floor(vHeight/.76);
        vec2 b=vec2(across/1.52+.5*mod(row,2.),vHeight/.76);
        vec2 c=fract(b);
        float joint=1.-smoothstep(.004,.01,min(min(c.x,1.-c.x)*1.52,min(c.y,1.-c.y)*.76));
        diffuseColor.rgb*=(.92+.14*hash12(floor(b)))*(.9+.12*vnoise(vWorld.xz*.3+vHeight*.2));
        diffuseColor.rgb*=1.-.3*joint*near;
        lmH=-.006*joint*near;
        diffuseColor.rgb*=1.-.18*smoothstep(.55,.9,fbm(vec2(across*.05,vHeight*.03)));
      } else if(finish==3.){
        // board-formed concrete: vertical board marks and tie holes
        float board=fract(around/.15);
        diffuseColor.rgb*=(.93+.07*hash12(vec2(floor(around/.15),floor(vHeight/2.4))))*(.92+.1*vnoise(vec2(around,vHeight)*.8));
        lmH=.002*smoothstep(.0,.15,board)*smoothstep(1.,.85,board)*near;
        vec2 tie=fract(vec2(around/.6,vHeight/.6));
        diffuseColor.rgb*=1.-.4*step(length(tie-.5),.04)*near;
      } else if(finish==4.){
        // painted steel: plate seams, the paint a little chalky where the weather reaches
        float seam=1.-smoothstep(.0,.015,abs(fract(vHeight/1.8)-.5)-.48);
        diffuseColor.rgb*=1.-.12*seam*near;
        lmRough=vMat.x+.15*vnoise(vWorld.xz*2.+vHeight);
      } else if(finish==5.){
        lmGlass=1.;
        diffuseColor.rgb=vec3(.015);
        lmRough=.04;
        // diners at the window: a warm ring of light behind the glass
        float open=smoothstep(600.,660.,minute)*(1.-smoothstep(1380.,1430.,minute));
        float mullion=step(.12,fract(ribAngle()*96.));
        lmGlow=vec3(1.,.74,.46)*(.03+.5*n)*open*mullion*(1.-max(dot(eyeDir,Nw),0.)*.4);
      } else if(finish==6.){
        // window bays: a pair of windows per bay and storey, aluminium spandrels between, offices lit after dark
        vec2 g=vec2(across/1.6,vHeight/3.75);
        vec2 c=fract(g);
        float win=step(.12,c.x)*step(c.x,.88)*step(.25,c.y)*step(c.y,.9);
        float spread=max(fwidth(g).x,fwidth(g).y);
        win=mix(win,.48,smoothstep(.3,1.,spread));
        float lit=step(hash12(floor(g)+floor(vHeight/40.)*7.),.25+.35*(1.-smoothstep(1080.,1300.,minute)));
        lmGlass=win;
        diffuseColor.rgb=mix(vec3(.32,.31,.29),vec3(.012),win);
        lmRough=mix(.35,.05,win);
        lmMetal=(1.-win)*.6;
        lmGlow=vec3(1.,.83,.6)*win*lit*.32*(.1+.9*(1.-daylight));
        lmH=.004*(1.-win)*step(.5,fract(g.y*6.))*near;
      }
      vec3 glow=lmGlow;
      if(kind==1.){glow+=vTint*vec3(1.,.93,.82)*(.03+.08*exp(-vHeight/60.))*n;}
      else if(kind==2.&&finish!=5.){float rib=step(.18,fract(ribAngle()*48.));glow+=vec3(1.,.72,.42)*rib*(.01+.16*n);}
      else if(kind==3.){
        float wave=.5+.5*sin(stamp*1.3+vHeight*.4+atan(Nw.z,Nw.x)*3.);
        vec3 c=.5+.5*cos(6.283*(stamp*.02+vec3(0.,.33,.67)));
        float node=smoothstep(.86,.97,max(max(vBary.x,vBary.y),vBary.z));
        glow+=mix(vec3(1.,.95,.85),c,.35)*(.08+.6*wave*node+.12*wave)*1.4*n;
      }
      else if(kind==4.)glow+=vec3(1.,.93,.8)*(.02+.5*n);
      else if(kind==5.)glow+=mix(vec3(1.,.82,.5),vec3(.45,.6,1.),.5+.5*sin(stamp*.05))*(.15+.85*smoothstep(290.,360.,vHeight))*.25*n;
      lmGlow=glow;
    `,
    roughness: 'roughnessFactor=lmRough;',
    metalness: 'metalnessFactor=lmMetal;',
    normal: /* glsl */ `{
      vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
      vec3 nw=normalize(vWorldNormal);
      vec3 r1=cross(sy,nw),r2=cross(nw,sx);
      float det=dot(sx,r1);
      vec3 grad=sign(det)*(dFdx(lmH)*r1+dFdy(lmH)*r2);
      normal=normalize((viewMatrix*vec4(normalize(abs(det)*nw-grad),0.)).xyz);
    }`,
    emissive: 'totalEmissiveRadiance+=lmGlow;',
    material:
      // image-based specular reads specularColor, direct light the blended one
      'material.specularColor=mix(material.specularColor,vec3(.12),lmGlass);material.specularColorBlended=mix(material.specularColorBlended,vec3(.12),lmGlass);material.diffuseContribution*=1.-lmGlass*.95;',
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.layers.enable(3)
  const y = ground.height(x, z)
  mesh.position.set(x, y, z)
  if (point.kind === 'empire') mesh.rotation.y = 0.506
  mesh.name = 'landmark'
  const beacon = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([x, y + height, z], 3)),
    new T.ShaderMaterial({
      uniforms: { stamp: env.stamp, night: env.night },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */ `
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(9000./(-p.z),3.,30.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float stamp;
        uniform float night;
        void main(){
          float d=length(gl_PointCoord-.5);
          float pulse=.55+.45*cos(stamp*3.4);
          gl_FragColor=vec4(vec3(1.,.1,.05)*exp(-d*d*30.)*pulse*(.5+5.*night),1.);
        }`,
    }),
  )
  beacon.frustumCulled = false
  return { mesh, beacon, point: [x, z] as [number, number], height, base: y }
}
