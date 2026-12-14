import * as T from 'three'
import { fullscreenTriangle, quadVertex } from './sky'
import type { Tier } from './quality'
import type { ReachField } from '../overlays'

const down = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform vec2 texel;
uniform float first;
varying vec2 vUv;
vec3 s(float x,float y){return texture2D(src,vUv+vec2(x,y)*texel).rgb;}
float w(vec3 c){return 1./(1.+dot(c,vec3(.2126,.7152,.0722)));}
void main(){
  vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.);
  vec3 j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
  vec3 o;
  if(first>.5){
    vec3 g0=(a+b+d+e)*.25,g1=(b+c+e+f)*.25,g2=(d+e+g+h)*.25,g3=(e+f+h+i)*.25,g4=(j+k+l+m)*.25;
    float w0=w(g0)*.125,w1=w(g1)*.125,w2=w(g2)*.125,w3=w(g3)*.125,w4=w(g4)*.5;
    o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
  }else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
  gl_FragColor=vec4(max(o,vec3(0.)),1.);
}`

const up = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform vec2 texel;
varying vec2 vUv;
vec3 s(float x,float y){return texture2D(src,vUv+vec2(x,y)*texel).rgb;}
void main(){
  vec3 o=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
  gl_FragColor=vec4(o/16.,1.);
}`

// Scale-invariant horizon obscurance on the resolved depth at half resolution.
const ao = /* glsl */ `
precision highp float;
uniform sampler2D depthTex;
uniform mat4 projInv;
uniform vec2 projScale;
uniform float radius;
uniform float aspect;
uniform vec2 depthTexel;
varying vec2 vUv;
vec3 viewAt(vec2 uv){
  float d=texture2D(depthTex,uv).r;
  vec4 v=projInv*vec4(uv*2.-1.,d*2.-1.,1.);
  return v.xyz/v.w;
}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  float d=texture2D(depthTex,vUv).r;
  if(d>=.99999){gl_FragColor=vec4(1.,d,0.,1.);return;}
  vec3 P=viewAt(vUv);
  // normal from the nearer neighbour on each axis, so silhouettes do not smear it
  vec3 l=viewAt(vUv-vec2(depthTexel.x,0.)),r=viewAt(vUv+vec2(depthTexel.x,0.));
  vec3 b=viewAt(vUv-vec2(0.,depthTexel.y)),t=viewAt(vUv+vec2(0.,depthTexel.y));
  vec3 dx=abs(r.z-P.z)<abs(P.z-l.z)?r-P:P-l;
  vec3 dy=abs(t.z-P.z)<abs(P.z-b.z)?t-P:P-b;
  vec3 N=normalize(cross(dx,dy));
  float rs=radius*projScale.y/max(1.,-P.z)*.5;
  float phi=hash(gl_FragCoord.xy)*6.2831853;
  float sum=0.;
  for(int i=0;i<12;i++){
    float t=(float(i)+.5)/12.;
    float a=phi+float(i)*2.3999632;
    vec2 off=vec2(cos(a)/aspect,sin(a))*rs*t;
    vec3 v=viewAt(vUv+off)-P;
    float vv=dot(v,v);
    float w=max(0.,dot(v,N)*inversesqrt(vv+1e-4)-.12)*max(0.,1.-vv/(radius*radius));
    sum+=w;
  }
  float occ=clamp(1.-1.7*sum/12.,0.,1.);
  gl_FragColor=vec4(occ,d,0.,1.);
}`

const aoBlur = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform vec2 texel;
varying vec2 vUv;
void main(){
  vec2 c=texture2D(src,vUv).rg;
  float sum=0.,wsum=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
    vec2 s=texture2D(src,vUv+vec2(i,j)*texel).rg;
    float w=1./(1.+abs(s.y-c.y)*4e4);
    sum+=s.x*w;wsum+=w;
  }
  gl_FragColor=vec4(sum/wsum,c.y,0.,1.);
}`

// Exposure meter: centre- and ground-weighted log-average luminance of the smallest bloom level (a Karis-averaged
// downsample, so the sun disc and lamps barely move it), eased toward the previous value. Stays on the GPU.
const meter = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform sampler2D prev;
uniform float rate;
varying vec2 vUv;
void main(){
  float s=0.,w=0.;
  for(int i=0;i<7;i++)for(int j=0;j<7;j++){
    vec2 uv=(vec2(i,j)+.5)/7.;
    float l=dot(texture2D(src,uv).rgb,vec3(.2126,.7152,.0722));
    vec2 q=uv-vec2(.5,.45);
    float cw=exp(-dot(q,q)*3.5)*mix(1.,.4,smoothstep(.6,1.,uv.y));
    s+=log2(max(l,1e-6))*cw;w+=cw;
  }
  float target=clamp(s/w,-20.,8.);
  float p=texture2D(prev,vec2(.5)).r;
  gl_FragColor=vec4(rate>=1.?target:mix(p,target,rate),0.,0.,1.);
}`

const composite = /* glsl */ `
precision highp float;
uniform sampler2D hdr;
uniform sampler2D bloom;
uniform sampler2D occlusion;
uniform float aoStrength;
uniform float exposure;
uniform sampler2D meter;
uniform float meterOn;
uniform vec3 meterRange;
uniform float meterKey;
uniform vec4 look;
uniform float vignette;
uniform vec3 focus;
uniform vec2 texelC;
uniform float bloomMix;
uniform float levels;
uniform float time;
uniform float wet;
uniform float night;
uniform vec2 size;
uniform float curve;
uniform float grade;
uniform float ssrOn;
uniform mat4 projC;
uniform sampler2D skyC;
uniform samplerCube envC;
uniform float envOn;
uniform float reachOn;
uniform sampler2D reach;
uniform sampler2D depthC;
uniform vec4 reachBox;
uniform float reachStep;
uniform mat4 camWorld;
uniform mat4 projInvC;
varying vec2 vUv;
const mat3 toRec2020=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956));
const mat3 fromRec2020=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
const mat3 inset=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));
const mat3 outset=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
vec3 sigmoid(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
// AgX with a photographic look: look.x = contrast around mid-grey (in log2, before the curve), look.y = saturation
// (AgX desaturates on purpose; an aerial photograph keeps its colour), look.z = punch on the display curve.
vec3 agx(vec3 c){
  c=.18*pow(max(c,vec3(0.))/.18,vec3(look.x));
  c=inset*(toRec2020*c);
  c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
  c=sigmoid(c);
  c=pow(max(c,0.),vec3(look.z));
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=l+(c-l)*look.y;
  c=outset*c;
  c=pow(max(c,0.),vec3(2.2));
  return clamp(fromRec2020*c,0.,1.);
}
// ACES filmic (Hill's RRT+ODT fit, as three's ACESFilmicToneMapping and the globe use): the hand-over from the
// globe is only invisible if both sides share the tone curve.
vec3 aces(vec3 c){
  const mat3 i=mat3(vec3(.59719,.076,.0284),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));
  const mat3 o=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
  c=i*(c/.6);
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
  return clamp(o*c,0.,1.);
}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 viewPos(vec2 uv){
  float d=texture2D(depthC,uv).r;
  vec4 v=projInvC*vec4(uv*2.-1.,d*2.-1.,1.);
  return v.xyz/v.w;
}
vec3 skyDir(vec3 d){
  vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5);
  return texture2D(skyC,uv).rgb;
}
// Thin-lens depth of field as a gather: focus.x = focus distance (m), focus.y = blur-circle radius in pixels for a
// point at infinity, focus.z = largest radius. A sample counts where its own blur circle reaches this pixel; a sharp
// sample behind a blurred one only up to this pixel's circle, so in-focus edges do not bleed into the background.
float cocAt(float z){return min(focus.z,focus.y*abs(1.-focus.x/max(z,.05)));}
vec3 dof(vec3 c){
  float z=-viewPos(vUv).z;
  float coc=cocAt(z);
  if(coc<.5)return c;
  float phi=hash(gl_FragCoord.xy)*6.2831853;
  vec3 sum=c;
  float wsum=1.;
  for(int i=0;i<20;i++){
    float t=sqrt((float(i)+.5)/20.);
    float a=phi+float(i)*2.3999632;
    float d=t*coc;
    vec2 uv=vUv+vec2(cos(a),sin(a))*d*texelC;
    float zs=-viewPos(uv).z;
    float cs=cocAt(zs);
    float reach=zs<z?cs:min(cs,coc);
    float w=clamp(reach-d+1.,0.,1.);
    sum+=texture2D(hdr,uv).rgb*w;
    wsum+=w;
  }
  return sum/wsum;
}
// What the materials reflected: the city probe's cube when there is one (the same capture scene.environment is
// prefiltered from), else the sky LUT.
vec3 envDir(vec3 d){return envOn>.5?textureCube(envC,d).rgb:skyDir(d);}
// Screen-space reflections for surfaces that marked themselves as mirrors (water, wet streets, glass curtain walls)
// in the HDR alpha: march the reflected ray against the depth buffer and, where it meets the city, swap the
// environment the material reflected for what is really there, weighted by Fresnel. Missed rays keep the
// environment. The march starts at a per-pixel offset so its steps never line up into bands.
vec3 mirrorPass(vec3 c,float a){
  float d0=texture2D(depthC,vUv).r;
  if(d0>=.99999)return c;
  float mirror=(1.-a)*2.;
  vec3 P=viewPos(vUv);
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  vec3 V=normalize(P);
  if(dot(N,V)>0.)N=-N;
  // ripples on open water break the reflection into streaks
  vec3 wp=(camWorld*vec4(P,1.)).xyz;
  float ripple=step(.7,abs((camWorld*vec4(N,0.)).y));
  vec2 w=vec2(sin(wp.x*.11+wp.z*.04+time*1.1),sin(wp.z*.13-wp.x*.03+time*.9))*.007*ripple;
  N=normalize(N+(transpose(mat3(camWorld))*vec3(w.x,0.,w.y)));
  vec3 R=reflect(V,N);
  float cosv=clamp(dot(-V,N),0.,1.);
  float F=.02+.98*pow(1.-cosv,5.);
  float base=max(.3,-P.z*.014);
  vec3 Q=P;
  float hit=0.;
  vec2 huv=vec2(0.);
  float t=base*hash(gl_FragCoord.xy+fract(time)*17.)*.9;
  for(int i=0;i<30;i++){
    float step=base*(1.+float(i)*.35);
    t+=step;
    Q=P+R*t;
    if(Q.z>-.5)break;
    vec4 cl=projC*vec4(Q,1.);
    vec2 uv=cl.xy/cl.w*.5+.5;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
    float sz=viewPos(uv).z;
    float gap=sz-Q.z;
    if(gap>0.&&gap<max(.6,step*1.5)){
      // refine between the last two samples
      float lo=t-step,hi=t;
      for(int k=0;k<5;k++){
        float mid=(lo+hi)*.5;
        vec3 M=P+R*mid;
        vec4 mc=projC*vec4(M,1.);
        vec2 muv=mc.xy/mc.w*.5+.5;
        if(viewPos(muv).z>M.z)hi=mid;else lo=mid;
      }
      vec4 hc=projC*vec4(P+R*hi,1.);
      huv=hc.xy/hc.w*.5+.5;
      hit=1.;
      break;
    }
  }
  if(hit<.5)return c;
  vec2 e=smoothstep(0.,.08,huv)*smoothstep(0.,.08,1.-huv);
  float fade=e.x*e.y*(1.-smoothstep(.55,1.,t/max(1.,-P.z*1.5)));
  // a rippled surface stretches reflections vertically: a few taps along the screen's vertical
  vec2 sp=vec2(0.,.006)*ripple;
  vec3 got=texture2D(hdr,huv).rgb*.4+(texture2D(hdr,huv+sp).rgb+texture2D(hdr,huv-sp).rgb)*.2+(texture2D(hdr,huv+sp*2.).rgb+texture2D(hdr,huv-sp*2.).rgb)*.1;
  vec3 env=envDir((camWorld*vec4(R,0.)).xyz);
  // the swap never takes away more than the reflection the surface holds
  return max(c+(got-env)*F*mirror*fade*mix(1.15,1.8,night),c*(1.-.7*F*mirror));
}
// Commute-time field projected from above onto whatever the depth buffer holds (streets, roofs, water), in
// display space so it reads the same by day and by night: a tinted fill inside the limit, a crisp limit
// line, quiet isochrones and a slight dimming of what lies beyond reach.
vec3 reachDrape(vec3 c){
  float d=texture2D(depthC,vUv).r;
  if(d>=.99999)return c;
  vec4 v=projInvC*vec4(vUv*2.-1.,d*2.-1.,1.);
  vec3 wp=(camWorld*vec4(v.xyz/v.w,1.)).xyz;
  vec2 ru=(wp.xz-reachBox.xy)/reachBox.zw;
  if(any(lessThan(ru,vec2(0.)))||any(greaterThan(ru,vec2(1.))))return c;
  vec2 f=texture2D(reach,ru).rg;
  float cov=smoothstep(.12,.55,f.g);
  if(cov<.002)return c;
  float m=f.r*2.;
  // lines belong on the ground and roofs; on walls a vertical projection smears them into streaks
  vec3 nrm=normalize(cross(dFdx(wp),dFdy(wp)));
  float level=smoothstep(.55,.85,abs(nrm.y));
  float fw=fwidth(m);
  float edge=step(fw,.25)*level;
  float aa=max(fw,1e-4);
  float inside=1.-smoothstep(1.-aa,1.+aa,m);
  vec3 near=vec3(.42,.98,.86),far=vec3(.36,.66,1.);
  vec3 tint=mix(near,far,smoothstep(.1,1.,m));
  float l=dot(c,vec3(.2126,.7152,.0722));
  // screen-like fill keeps the city visible under it; stronger close to the origin
  float fill=inside*cov*mix(.38,.2,smoothstep(0.,1.,m))*mix(1.,.8,night)*mix(.55,1.,level);
  vec3 lit=1.-(1.-c)*(1.-tint*.75);
  c=mix(c,mix(lit,tint*(.25+.75*l)+tint*.12,.35),fill);
  c*=1.-.22*(1.-inside)*cov;
  float iso=abs(fract(m/reachStep+.5)-.5)*reachStep/aa;
  c=mix(c,tint,(1.-smoothstep(.5,1.5,iso))*.32*inside*cov*edge*step(.5*reachStep,m));
  float rim=abs(m-1.)/aa;
  c=mix(c,vec3(1.),(1.-smoothstep(.8,2.2,rim))*.9*cov*edge);
  c=mix(c,tint*.5,(1.-smoothstep(2.2,4.,rim))*smoothstep(1.2,2.2,rim)*.5*cov*edge*step(1.,m));
  return c;
}
void main(){
  vec4 src=texture2D(hdr,vUv);
  vec3 c=src.rgb;
  if(focus.x>0.)c=dof(c);
  if(ssrOn>.5&&src.a<.995)c=max(mirrorPass(c,src.a),vec3(0.));
  // exposure: the light's own intent, corrected by the meter within a range that keeps the hour's character
  float e=exposure;
  float avg=exp2(texture2D(meter,vec2(.5)).r);
  if(meterOn>.5)e*=pow(clamp(meterKey/max(avg,1e-6)/exposure,meterRange.x,meterRange.y),meterRange.z*grade);
  // occlusion darkens the light that comes from everywhere; sunlit surfaces carry little of it
  float lc=dot(c,vec3(.2126,.7152,.0722));
  float ambient=1.-smoothstep(.2,.8,lc*e/.18);
  c*=mix(1.,texture2D(occlusion,vUv).r,aoStrength*mix(.3,1.,ambient));
  vec3 b=texture2D(bloom,vUv).rgb/levels;
  c=mix(c,b,bloomMix);
  c*=e;
  // the globe hands over on ACES; the city's own photographic curve comes in with the grade
  c=curve>.5?mix(aces(c),agx(c),grade):agx(c);
  // split tone: cool shadows, warm highlights (look.w); rain flattens and cools
  float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(1.-.4*look.w,1.,1.+look.w),vec3(1.+look.w,1.,1.-.6*look.w),smoothstep(.04,.6,l));
  // rain cools the shadows toward slate and leaves the highlights (wet sheen, lamps) neutral
  c=mix(c,c*vec3(.93,.99,1.06),wet*(1.-smoothstep(.05,.5,l))*.8);
  vec2 q=vUv-.5;
  q.x*=size.x/size.y;
  c*=1.-vignette*smoothstep(.45,1.25,length(q));
  c=mix(c*12.92,pow(max(c,0.),vec3(1./2.4))*1.055-.055,step(.0031308,c));
  if(reachOn>.5)c=reachDrape(c);
  c+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`

/** Linear HDR frame for one viewport: MSAA scene target, energy-conserving mip bloom, AgX tone map and
 * grade, written into whatever viewport and scissor the caller set on the renderer. */
export class Post {
  private hdr: T.WebGLRenderTarget
  private mips: T.WebGLRenderTarget[] = []
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: T.Mesh
  private down: T.ShaderMaterial
  private up: T.ShaderMaterial
  private ao: T.ShaderMaterial
  private aoBlur: T.ShaderMaterial
  private aoTargets: T.WebGLRenderTarget[] = []
  private meter: T.ShaderMaterial
  private meters = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }))
  private metered = false
  readonly composite: T.ShaderMaterial
  private w = 0
  private h = 0
  constructor(private tier: Tier) {
    this.hdr = this.target(1, 1, tier.samples, true)
    const mat = (fragmentShader: string, uniforms: Record<string, T.IUniform>, blending: T.Blending = T.NoBlending) =>
      new T.ShaderMaterial({
        vertexShader: quadVertex,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending,
      })
    this.down = mat(down, { src: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } })
    this.up = mat(up, { src: { value: null }, texel: { value: new T.Vector2() } }, T.AdditiveBlending)
    this.ao = mat(ao, {
      depthTex: { value: null },
      projInv: { value: new T.Matrix4() },
      projScale: { value: new T.Vector2() },
      radius: { value: 4 },
      aspect: { value: 1 },
      depthTexel: { value: new T.Vector2() },
    })
    this.aoBlur = mat(aoBlur, { src: { value: null }, texel: { value: new T.Vector2() } })
    this.meter = mat(meter, { src: { value: null }, prev: { value: null }, rate: { value: 1 } })
    this.composite = mat(composite, {
      hdr: { value: null },
      bloom: { value: null },
      occlusion: { value: null },
      aoStrength: { value: 0 },
      exposure: { value: 1 },
      meter: { value: null },
      meterOn: { value: 0 },
      meterRange: { value: new T.Vector3(0.6, 1.8, 0.8) },
      meterKey: { value: 0.18 },
      look: { value: new T.Vector4(1.08, 1.32, 1.12, 0.012) },
      vignette: { value: 0.1 },
      focus: { value: new T.Vector3() },
      texelC: { value: new T.Vector2() },
      bloomMix: { value: 0.05 },
      levels: { value: 1 },
      time: { value: 0 },
      wet: { value: 0 },
      night: { value: 0 },
      size: { value: new T.Vector2(1, 1) },
      curve: { value: +(new URLSearchParams(location.search).get('curve') ?? 1) },
      grade: { value: 1 },
      ssrOn: { value: 0 },
      projC: { value: new T.Matrix4() },
      skyC: { value: null },
      envC: { value: null },
      envOn: { value: 0 },
      reachOn: { value: 0 },
      reach: { value: null },
      depthC: { value: null },
      reachBox: { value: new T.Vector4(0, 0, 1, 1) },
      reachStep: { value: 1 / 3 },
      camWorld: { value: new T.Matrix4() },
      projInvC: { value: new T.Matrix4() },
    })
    this.quad = new T.Mesh(fullscreenTriangle(), this.down)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }
  private target(w: number, h: number, samples: number, depth: boolean) {
    return new T.WebGLRenderTarget(w, h, {
      type: T.HalfFloatType,
      samples,
      depthBuffer: depth,
      depthTexture: depth ? new T.DepthTexture(w, h, T.UnsignedIntType) : null,
      stencilBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
    })
  }
  setTier(tier: Tier) {
    if (tier.samples !== this.tier.samples) {
      this.hdr.dispose()
      this.hdr = this.target(Math.max(1, this.w), Math.max(1, this.h), tier.samples, true)
    }
    this.tier = tier
    this.w = this.h = -1
  }
  /** Size in device pixels of the viewport this view is composited into. */
  begin(r: T.WebGLRenderer, width: number, height: number) {
    const w = Math.max(16, Math.round(width * this.tier.scale)),
      h = Math.max(16, Math.round(height * this.tier.scale))
    if (w !== this.w || h !== this.h) {
      this.w = w
      this.h = h
      this.hdr.setSize(w, h)
      this.mips.forEach((m) => m.dispose())
      this.mips = []
      let mw = w,
        mh = h
      for (let i = 0; i < this.tier.bloom; i++) {
        mw = Math.max(2, Math.floor(mw / 2))
        mh = Math.max(2, Math.floor(mh / 2))
        this.mips.push(this.target(mw, mh, 0, false))
      }
      this.aoTargets.forEach((t) => t.dispose())
      this.aoTargets = [0, 1].map(() => this.target(Math.max(2, w >> 1), Math.max(2, h >> 1), 0, false))
    }
    r.setRenderTarget(this.hdr)
    r.setClearColor(0x000000, 1)
    r.clear(true, true, false)
  }
  /** Depth of the near pass (valid after `begin` and the scene render). */
  get depth() {
    return this.hdr.depthTexture
  }
  /** Screen-space reflections this frame (off from kilometres up, where they only alias). */
  mirrors = true
  /** Strength of the city's own grade on top of the shared ACES curve (0 at the globe hand-over: the globe has none). */
  grade = 1
  /** Sky radiance lookup (the LUT) the mirrors fall back to; null disables screen-space reflections. */
  sky: T.Texture | null = null
  /** Unfiltered cube the scene's environment is prefiltered from (the city probe); the mirrors swap it out. */
  environment: T.CubeTexture | null = null
  /** Commute-time field to drape over the city in the next `finish`, or null. */
  reach: ReachField | null = null
  /** Auto-exposure: the frame is metered on the GPU and the caller's exposure corrected toward `meterKey` within
   * `meterRange` (low multiplier, high multiplier, weight). Off: the caller's exposure is used as given. */
  metering = true
  /** Adaptation speed of the meter (1/s). */
  adaptation = 2.2
  /** Occlusion strength (0…1) on light that does not come straight from the sun. */
  occlusion = 0.8
  /** Bloom share by day; night and rain add to it. */
  bloom = 0.04
  /** Depth of field: focus distance (m, 0 = off), blur radius in pixels at infinity, largest radius. */
  focus = new T.Vector3()
  private meteredAt = -1
  /** Tone-curve look, vignette, and the meter's key and range (see `metering`). */
  setLook(o: { contrast?: number; saturation?: number; punch?: number; split?: number; vignette?: number; key?: number; range?: [number, number, number] }) {
    const u = this.composite.uniforms
    const l = u.look.value as T.Vector4
    l.set(o.contrast ?? l.x, o.saturation ?? l.y, o.punch ?? l.z, o.split ?? l.w)
    if (o.vignette !== undefined) u.vignette.value = o.vignette
    if (o.key !== undefined) u.meterKey.value = o.key
    if (o.range) (u.meterRange.value as T.Vector3).set(...o.range)
  }
  /** Adapted log2 luminance the meter holds (diagnostics; stalls the pipeline). */
  readMeter(r: T.WebGLRenderer) {
    const out = new Uint16Array(4)
    r.readRenderTargetPixels(this.meters[0], 0, 0, 1, 1, out)
    return T.DataUtils.fromHalfFloat(out[0])
  }
  /** Bloom and tone map into the caller's viewport (render target null). `camera` is the near pass
   * camera whose depth is in the buffer; `radius` is the occlusion radius in metres (0 disables). */
  finish(
    r: T.WebGLRenderer,
    exposure: number,
    time: number,
    wet: number,
    night: number,
    width: number,
    height: number,
    camera: T.PerspectiveCamera,
    radius: number,
  ) {
    const autoClear = r.autoClear
    r.autoClear = false
    const occlusion = radius > 0 && this.tier.name !== 'low'
    if (occlusion) {
      const a = this.ao.uniforms
      a.depthTex.value = this.hdr.depthTexture
      a.projInv.value.copy(camera.projectionMatrixInverse)
      a.projScale.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
      a.radius.value = radius
      a.aspect.value = width / height
      a.depthTexel.value.set(1 / this.w, 1 / this.h)
      this.quad.material = this.ao
      r.setRenderTarget(this.aoTargets[0])
      r.render(this.scene, this.camera)
      this.aoBlur.uniforms.src.value = this.aoTargets[0].texture
      this.aoBlur.uniforms.texel.value.set(1 / this.aoTargets[0].width, 1 / this.aoTargets[0].height)
      this.quad.material = this.aoBlur
      r.setRenderTarget(this.aoTargets[1])
      r.render(this.scene, this.camera)
    }
    this.quad.material = this.down
    let src = this.hdr.texture,
      sw = this.w,
      sh = this.h
    this.mips.forEach((m, i) => {
      this.down.uniforms.src.value = src
      this.down.uniforms.texel.value.set(1 / sw, 1 / sh)
      this.down.uniforms.first.value = i === 0 ? 1 : 0
      r.setRenderTarget(m)
      r.render(this.scene, this.camera)
      src = m.texture
      sw = m.width
      sh = m.height
    })
    // meter the smallest level before the upsample chain writes over the larger ones
    const [prev, next] = this.meters
    // adaptation runs on a wall clock: `time` stands still under reduced motion and exposure must still adapt
    const now = performance.now() / 1000
    const dt = now - this.meteredAt
    this.meteredAt = now
    this.meter.uniforms.src.value = this.mips[this.mips.length - 1].texture
    this.meter.uniforms.prev.value = prev.texture
    this.meter.uniforms.rate.value = !this.metered || dt < 0 || dt > 1.5 ? 1 : 1 - Math.exp(-dt * this.adaptation)
    this.quad.material = this.meter
    r.setRenderTarget(next)
    r.render(this.scene, this.camera)
    this.meters = [next, prev]
    this.metered = true
    this.quad.material = this.up
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.uniforms.src.value = this.mips[i].texture
      this.up.uniforms.texel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height)
      r.setRenderTarget(this.mips[i - 1])
      r.render(this.scene, this.camera)
    }
    const u = this.composite.uniforms
    u.hdr.value = this.hdr.texture
    u.bloom.value = this.mips[0].texture
    u.occlusion.value = this.aoTargets[1]?.texture ?? null
    u.aoStrength.value = occlusion ? this.occlusion : 0
    u.levels.value = this.mips.length
    u.exposure.value = exposure
    u.meter.value = next.texture
    u.meterOn.value = this.metering ? 1 : 0
    u.texelC.value.set(1 / this.w, 1 / this.h)
    // depth of field radii are given for the full-resolution viewport
    u.focus.value.set(this.focus.x, this.focus.y * this.tier.scale, this.focus.z * this.tier.scale)
    // rain at night haloes every lamp: the air between is full of water
    u.bloomMix.value = this.bloom + 0.05 * night + 0.03 * wet + 0.05 * wet * night
    u.time.value = time
    u.wet.value = wet
    u.night.value = night
    u.size.value.set(width, height)
    const reach = this.reach
    u.reachOn.value = reach ? 1 : 0
    u.depthC.value = this.hdr.depthTexture
    u.camWorld.value.copy(camera.matrixWorld)
    u.projInvC.value.copy(camera.projectionMatrixInverse)
    u.projC.value.copy(camera.projectionMatrix)
    u.ssrOn.value = this.sky && this.mirrors && this.tier.name !== 'low' ? 1 : 0
    u.grade.value = this.grade
    u.skyC.value = this.sky
    u.envC.value = this.environment
    u.envOn.value = this.environment ? 1 : 0
    if (reach) {
      u.reach.value = reach.texture
      u.reachBox.value.copy(reach.box)
      // isochrones every 5 minutes up to a 30-minute limit, every 10 beyond
      u.reachStep.value = (reach.limit > 30 ? 10 : 5) / reach.limit
    }
    this.quad.material = this.composite
    r.setRenderTarget(null)
    r.render(this.scene, this.camera)
    r.autoClear = autoClear
  }
  dispose() {
    this.hdr.dispose()
    this.mips.forEach((m) => m.dispose())
    this.aoTargets.forEach((t) => t.dispose())
    this.meters.forEach((t) => t.dispose())
    this.meter.dispose()
    this.ao.dispose()
    this.aoBlur.dispose()
    this.down.dispose()
    this.up.dispose()
    this.composite.dispose()
    this.quad.geometry.dispose()
  }
}
