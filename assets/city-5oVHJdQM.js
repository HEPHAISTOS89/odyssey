import{n as e}from"./rolldown-runtime-DRW34idl.js";import{a as t,c as n,i as r,o as i,r as a,t as o}from"./world-DVOWTgby.js";import{X as s}from"./index-Dn2ZGFEO.js";import{a as c,i as l,n as u,r as d,t as f}from"./three-webgl-D9b3g_-x.js";import{$ as p,A as m,An as h,At as g,B as _,Cn as v,Ct as y,D as b,Dn as x,E as S,En as C,G as w,H as T,Hn as E,I as D,J as O,K as k,Kn as A,L as j,M,N,Nn as P,On as F,Pn as ee,Q as I,R as te,Rn as ne,S as re,Sn as ie,St as ae,T as oe,Tn as L,U as R,Un as z,V as se,Wn as B,Y as ce,Yn as le,Z as ue,a as de,bt as fe,ct as pe,d as me,dt as he,et as ge,f as V,fn as _e,ft as ve,h as ye,ht as be,i as xe,it as Se,j as Ce,l as we,lt as Te,m as Ee,mn as De,o as Oe,ot as ke,pt as Ae,r as je,s as Me,st as Ne,u as Pe,un as Fe,v as H,vt as Ie,wt as Le,x as Re,xn as ze,yn as Be,yt as Ve}from"./three-core-B0nWyMos.js";var He=Math.PI/180,Ue=2440588,We=2451545,Ge=864e5,Ke=He*23.4397,qe=e=>e/Ge-.5+Ue-We,Je=(e,t)=>Math.atan2(Math.sin(e)*Math.cos(Ke)-Math.tan(t)*Math.sin(Ke),Math.cos(e)),Ye=(e,t)=>Math.asin(Math.sin(t)*Math.cos(Ke)+Math.cos(t)*Math.sin(Ke)*Math.sin(e)),Xe=(e,t)=>He*(280.16+360.9856235*e)-t;function Ze(e){let t=He*(357.5291+.98560028*e),n=t+He*(1.9148*Math.sin(t)+.02*Math.sin(2*t)+3e-4*Math.sin(3*t))+He*102.9372+Math.PI;return{dec:Ye(n,0),ra:Je(n,0)}}function Qe(e){let t=He*(218.316+13.176396*e),n=He*(134.963+13.064993*e),r=He*(93.272+13.22935*e),i=t+He*6.289*Math.sin(n),a=He*5.128*Math.sin(r);return{ra:Je(i,a),dec:Ye(i,a),dist:385001-20905*Math.cos(n)}}function $e(e,t,n,r){let i=Math.atan2(Math.sin(e),Math.cos(e)*Math.sin(t)-Math.tan(n)*Math.cos(t)),a=Math.asin(Math.sin(t)*Math.sin(n)+Math.cos(t)*Math.cos(n)*Math.cos(e));return r[0]=-Math.sin(i)*Math.cos(a),r[1]=Math.sin(a),r[2]=Math.cos(i)*Math.cos(a),r}var et=Date.UTC(2026,5,1),tt=e=>{let t=e&&/^(\d{4})-(\d{2})-(\d{2})/.exec(e);return t?Date.UTC(+t[1],t[2]-1,+t[3]):et};function nt(e,t,n,r){let i=r??{sun:[0,1,0],moon:[0,1,0],phase:0,limb:0},a=qe(n),o=-He*e,s=He*t,c=Xe(a,o),l=Ze(a),u=Qe(a);$e(c-l.ra,s,l.dec,i.sun),$e(c-u.ra,s,u.dec,i.moon);let d=149598e3,f=Math.acos(Math.sin(l.dec)*Math.sin(u.dec)+Math.cos(l.dec)*Math.cos(u.dec)*Math.cos(l.ra-u.ra)),p=Math.atan2(d*Math.sin(f),u.dist-d*Math.cos(f));return i.phase=(1+Math.cos(p))/2,i.limb=Math.atan2(Math.cos(l.dec)*Math.sin(l.ra-u.ra),Math.sin(l.dec)*Math.cos(u.dec)-Math.cos(l.dec)*Math.sin(u.dec)*Math.cos(l.ra-u.ra)),i}function rt(e,t,n,r){return tt(r)+Math.max(0,t-1)*Ge+(n-e)*6e4}function it(e,t){return(new Date(tt(t)+Math.max(0,e-1)*Ge).getUTCDay()+6)%7}var at=class{world;datum;constructor(e){this.world=e,this.datum=e?e.dem.min:0}height(e,t){return this.world?o(this.world.dem,e,t)-this.datum:0}far(e,t){return this.world?o(this.world.region,e,t)-this.datum:0}normal(e,t,n=12){let r=this.height(e+n,t)-this.height(e-n,t),i=this.height(e,t+n)-this.height(e,t-n),a=Math.hypot(r,2*n,i);return[-r/a,2*n/a,-i/a]}},ot=[3.6,4.6,6.4,9.5,1.4,1.8],st=2.6,ct=[!0,!0,!0,!0,!1,!1],lt=new ke,ut=new ke,dt=new z,ft=new z,pt=new z,mt=[new z,new z,new z,new z],ht=[new z,new z,new z,new z],gt=[new z,new z,new z,new z,new z,new z,new z,new z],_t=2,vt=.1,yt=class extends ce{constructor(){super(new Ve(-5,5,5,-5,.5,500)),this.isSunLightShadow=!0,this.mapSize.set(1024,1024),this._cameras=[],this._matrices=[],this._frustums=[],this._cascadeSplits=[,,,].fill(0),this._cascadeData=[],this._viewportCount=_t,this._frameExtents.set(2,1);for(let e=0;e<_t;e++)this._cameras.push(new Ve),this._matrices.push(new ke),this._frustums.push(new N),this._cascadeData.push(new B);for(;this._viewports.length<_t;)this._viewports.push(new B)}getCamera(e=0){return this._cameras[e]}getMatrix(e=0){return this._matrices[e]}getFrustum(e=0){return this._frustums[e]}updateMatrices(e,t){if(t===void 0)return;let n=Math.min(.25,(Math.ceil(this.radius)+1)/this.mapSize.x),r=Math.min(.25,(Math.ceil(this.radius)+1)/this.mapSize.y);for(let e=0;e<_t;e++)this._viewports[e].set(e+n,r,1-2*n,1-2*r);let i=this.mapSize.x*(1-2*n),a=this.mapSize.y*(1-2*r),o=Math.min(i,a),s=this.camera,c=t.near,l=Math.max(c+1e-6,Math.min(s.far,t.far)),u=this._cascadeSplits;u[0]=c;for(let e=1;e<_t;e++){let t=e/_t,n=c+(l-c)*t,r=c>0?c*(l/c)**+t:n;u[e]=(n+r)*.5}u[_t]=l,dt.setFromMatrixPosition(e.matrixWorld).negate().normalize(),ft.set(0,1,0),Math.abs(ft.dot(dt))>.99&&ft.set(0,0,1),lt.lookAt(pt.set(0,0,0),dt,ft),ut.copy(lt).transpose().multiply(t.matrixWorld);let d=t.reversedDepth?1:t.coordinateSystem===2001?0:-1,f=t.projectionMatrixInverse,p=-1/0;for(let e=0;e<4;e++){let n=e===0||e===1?1:-1,r=e===0||e===3?1:-1,i=mt[e].set(n,r,d).applyMatrix4(f),a=ht[e];t.isPerspectiveCamera===!0?a.copy(i).multiplyScalar(l/c):a.set(i.x,i.y,-l),i.applyMatrix4(ut),a.applyMatrix4(ut),p=Math.max(p,i.z,a.z)}p+=l;let m=s.near;for(let e=0;e<_t;e++){let t=e===0?u[0]:this._cascadeData[e-1].z,n=u[e+1],r=n-vt*(n-u[e]);this._cascadeData[e].set(e===0?-1e10:t,n,r,0);let d=(t-c)/(l-c),f=(n-c)/(l-c);pt.set(0,0,0);for(let e=0;e<4;e++)gt[e*2].lerpVectors(mt[e],ht[e],d),gt[e*2+1].lerpVectors(mt[e],ht[e],f),pt.add(gt[e*2]).add(gt[e*2+1]);pt.multiplyScalar(1/8);let h=0,g=1/0;for(let e=0;e<8;e++)h=Math.max(h,gt[e].distanceToSquared(pt)),g=Math.min(g,gt[e].z);let _=Math.sqrt(h);if(o>1){_/=1-1/o;let e=2*_/i,t=2*_/a;pt.x=Math.round(pt.x/e)*e,pt.y=Math.round(pt.y/t)*t}pt.z=p+m,pt.applyMatrix4(lt);let v=this._cameras[e];v.position.copy(pt),v.quaternion.setFromRotationMatrix(lt),v.left=-_,v.right=_,v.top=_,v.bottom=-_,v.near=m,v.far=p-g+2*m,v.coordinateSystem=s.coordinateSystem,v._reversedDepth=s.reversedDepth,v.updateProjectionMatrix(),v.updateMatrixWorld(),this._updateMatrix(v,this._matrices[e],this._frustums[e],this._viewports[e])}}},bt=class extends O{constructor(e,t){super(e,t),this.isSunLight=!0,this.type=`SunLight`,this.position.copy(Ie.DEFAULT_UP),this.updateMatrix(),this.shadow=new yt}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t}},xt=class{tolerance;target;light;material=new Te({side:2});last=new z;dirty=!0;uniforms;constructor(e,t=3300,n=.0045){this.tolerance=n;let r=new oe(e,e,ne);this.target=new A(e,e,{depthTexture:r}),this.light=new Ve(-t,t,t,-t,10,16e3),this.uniforms={solar:{value:r},projectionSun:{value:new ke},pixel:{value:1/e}},this.light.layers.set(3)}invalidate(){this.dirty=!0}update(e,t,n){if(!this.dirty&&this.last.distanceTo(n)<this.tolerance)return!1;this.dirty=!1,this.last.copy(n);let r=n.y<.06?new z(n.x,.06,n.z).normalize():n;this.light.position.copy(r).multiplyScalar(8e3),this.light.lookAt(0,0,0),this.light.updateMatrixWorld(),this.uniforms.projectionSun.value.multiplyMatrices(this.light.projectionMatrix,this.light.matrixWorldInverse);let i=e.getRenderTarget(),a=t.background;return t.background=null,t.overrideMaterial=this.material,e.setRenderTarget(this.target),e.render(t,this.light),e.setRenderTarget(i),t.overrideMaterial=null,t.background=a,!0}dispose(){this.target.dispose(),this.material.dispose()}},St=`
uniform sampler2D solar;
uniform mat4 projectionSun;
uniform float pixel;
float shadow(vec3 p,float bias){
  vec3 coords=(projectionSun*vec4(p,1.)).xyz*.5+.5;
  if(min(coords.x,coords.y)<=.001||max(coords.x,coords.y)>=.999)return 1.;
  float shade=0.;
  vec2 base=(coords.xy/pixel-.5);
  vec2 f=fract(base);
  vec2 uv=(floor(base)+.5)*pixel;
  for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){
    float previous=texture2D(solar,uv+vec2(i,j)*pixel).x;
    float wx=i==-1?1.-f.x:i==2?f.x:1.;
    float wy=j==-1?1.-f.y:j==2?f.y:1.;
    shade+=wx*wy*step(coords.z-bias,previous);
  }
  return shade/9.;
}`,Ct=null,wt=0;function Tt(){if(wt++,Ct)return Ct;let e=new Uint8Array(262144),t=1234567,n=()=>(t=t*0x41c64e6d+12345>>>0)/4294967296%1;for(let t=0;t<4;t++){let r=Float32Array.from({length:4096},n),i=(e,t)=>r[(t+64)%64*64+(e+64)%64],a=e=>e*e*e*(e*(e*6-15)+10);for(let n=0;n<256;n++)for(let r=0;r<256;r++){let o=r/4,s=n/4,c=Math.floor(o),l=Math.floor(s),u=a(o-c),d=a(s-l),f=i(c,l)+(i(c+1,l)-i(c,l))*u,p=i(c,l+1)+(i(c+1,l+1)-i(c,l+1))*u;e[(n*256+r)*4+t]=Math.round((f+(p-f)*d)*255)}}return Ct=new Re(e,256,256,g),Ct.wrapS=Ct.wrapT=_e,Ct.magFilter=p,Ct.minFilter=ge,Ct.generateMipmaps=!0,Ct.needsUpdate=!0,Ct}function Et(){--wt>0||!Ct||(Ct.dispose(),Ct=null)}var Dt=`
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
`,Ot=636e4,kt=642e4,At=220,jt=[5802e-9,13558e-9,331e-7],Mt=[65e-8,1881e-9,85e-9],Nt=3996e-9,Pt=`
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
`,Ft=`
uniform sampler2D skyLUT;
vec3 skyAt(vec3 d){
  vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5);
  return texture2D(skyLUT,uv).rgb;
}
`,It=`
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
`,Lt=`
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
${Pt}
${Dt}
${It}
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
`,Rt=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;function zt(){let e=new Me;return e.setAttribute(`position`,new m([-1,-1,0,3,-1,0,-1,3,0],3)),e.setAttribute(`uv`,new m([0,0,2,0,0,2],2)),e}var Bt=()=>[0,0,0],Vt=e=>.0596831*(1+e*e),Ht=(e,t)=>.1193662*((1-t*t)*(1+e*e))/((2+t*t)*Math.max(1e-4,1+t*t-2*t*e)**1.5),Ut=(e,t,n)=>{let r=Math.sqrt(e+t);if(n>=0)return r/(r*n+1)*Math.exp(-t);let i=Math.sqrt(Math.max(0,1-n*n))*(e+t);return 2*Math.sqrt(i)*Math.exp(e-i)-r/(1-r*n)*Math.exp(-t)},Wt=class{sun=[0,1,0];moon=[0,-1,0];sunE=[6,6,6];moonE=[0,0,0];mie=1;msAmb=Bt();o=[0,6360220,0];p=Bt();dn=Bt();ls=Bt();lm=Bt();od=Bt();tv=Bt();acc=new Float64Array(18);dens(e,t){return t[0]=Math.exp(-e/8e3),t[1]=Math.exp(-e/1200),t[2]=Math.max(0,1-Math.abs(e-25e3)/15e3),t}hitGround(e,t){let n=e[0]*t[0]+e[1]*t[1]+e[2]*t[2],r=e[0]**2+e[1]**2+e[2]**2-Ot*Ot,i=n*n-r;return i>=0&&-n-Math.sqrt(i)>0}exit(e,t,n){let r=e[0]*t[0]+e[1]*t[1]+e[2]*t[2],i=e[0]**2+e[1]**2+e[2]**2-n*n;return-r+Math.sqrt(Math.max(0,r*r-i))}transmittance(e,t,n=Bt()){if(this.hitGround(e,t))return n[0]=n[1]=n[2]=0,n;let r=Math.hypot(e[0],e[1],e[2]),i=r-Ot,a=(e[0]*t[0]+e[1]*t[1]+e[2]*t[2])/r,o=8e3*Ut(Ot/8e3,i/8e3,a),s=1200*Ut(Ot/1200,i/1200,a),c=o*Math.exp(i/8e3)*1.9*Math.exp(-i/6e4);for(let e=0;e<3;e++)n[e]=Math.exp(-(jt[e]*o+Nt*1.11*this.mie*s+Mt[e]*c));return n}groundT(e,t=Bt(),n=At){return this.p[0]=0,this.p[1]=Ot+n,this.p[2]=0,this.transmittance(this.p,e,t)}radiance(e,t=Bt()){let n=this.o,r=this.exit(n,e,kt);if(this.hitGround(n,e)){let t=n[1]*e[1],i=n[1]*n[1]-Ot*Ot;r=-t-Math.sqrt(Math.max(0,t*t-i))}let{od:i,dn:a,ls:o,lm:s,tv:c,p:l,acc:u}=this;i[0]=i[1]=i[2]=0,u.fill(0);let d=0;for(let t=0;t<16;t++){let f=(t+1)/16,p=r*f*f,m=(p+d)/2;l[0]=n[0]+e[0]*m,l[1]=n[1]+e[1]*m,l[2]=n[2]+e[2]*m,this.dens(Math.hypot(l[0],l[1],l[2])-Ot,a);let h=p-d;d=p;for(let e=0;e<3;e++)i[e]+=a[e]*h/2;for(let e=0;e<3;e++)c[e]=Math.exp(-(jt[e]*i[0]+Nt*1.11*this.mie*i[1]+Mt[e]*i[2]));for(let e=0;e<3;e++)i[e]+=a[e]*h/2;this.transmittance(l,this.sun,o),this.transmittance(l,this.moon,s);for(let e=0;e<3;e++)u[e]+=c[e]*o[e]*a[0]*h,u[3+e]+=c[e]*o[e]*a[1]*h,u[6+e]+=c[e]*s[e]*a[0]*h,u[9+e]+=c[e]*s[e]*a[1]*h,u[12+e]+=c[e]*a[0]*h,u[15+e]+=c[e]*a[1]*h}let f=e[0]*this.sun[0]+e[1]*this.sun[1]+e[2]*this.sun[2],p=e[0]*this.moon[0]+e[1]*this.moon[1]+e[2]*this.moon[2],m=Vt(f),h=Ht(f,.76),g=Vt(p),_=Ht(p,.76);for(let e=0;e<3;e++)t[e]=this.sunE[e]*(jt[e]*u[e]*m+Nt*this.mie*u[3+e]*h)+this.moonE[e]*(jt[e]*u[6+e]*g+Nt*this.mie*u[9+e]*_)+(jt[e]*u[12+e]+Nt*this.mie*u[15+e])*this.msAmb[e];return t}},Gt=class{lut=new A(256,128,{type:j,depthBuffer:!1,wrapS:_e,minFilter:p,magFilter:p});envSource=new A(512,256,{type:j,depthBuffer:!1,wrapS:_e,minFilter:p,magFilter:p});env=null;pmrem=null;scene=new ze;camera=new Ve(-1,1,1,-1,0,1);material;constructor(e){this.lut.texture.mapping=this.envSource.texture.mapping=303,this.material=new ie({name:`sky-lut`,uniforms:{...e,clouds:{value:0}},vertexShader:Rt,fragmentShader:Lt,depthTest:!1,depthWrite:!1});let t=new Ne(zt(),this.material);t.frustumCulled=!1,this.scene.add(t)}renderLUT(e){let t=e.getRenderTarget();this.material.uniforms.clouds.value=0,e.setRenderTarget(this.lut),e.render(this.scene,this.camera),e.setRenderTarget(t)}renderEnvironment(e){let t=e.getRenderTarget();return this.material.uniforms.clouds.value=1,e.setRenderTarget(this.envSource),e.render(this.scene,this.camera),this.pmrem??=new f(e),this.env=this.pmrem.fromEquirectangular(this.envSource.texture,this.env??void 0),e.setRenderTarget(t),this.env.texture}dispose(){this.lut.dispose(),this.envSource.dispose(),this.env?.dispose(),this.pmrem?.dispose(),this.material.dispose()}},Kt=`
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
`;function qt(e,t){let n=new ie({name:`sky-dome`,uniforms:{...e,ranges:{value:t}},depthWrite:!1,side:1,vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,0.);
        gl_Position=vec4(p.xy,p.w*.99999,p.w);
      }`,fragmentShader:`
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
      ${Pt}
      ${Ft}
      ${Dt}
      ${It}
      ${Kt}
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
      }`}),r=new Ne(new te(1,5),n);return r.frustumCulled=!1,r.renderOrder=100,r}var Jt=[6.35,5.7,5.55],Yt=.085,Xt=e=>.2126*e[0]+.7152*e[1]+.0722*e[2],Zt=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},Qt=5,$t=[0,1,0],en=[0,1.57,3.14,4.71].map(e=>[Math.cos(e)*.999,.04,Math.sin(e)*.999]),tn=class{cube;camera;pmrem=null;target=null;at=new z;taken=new z(0,-1e9,0);face=-1;lastAt=-1e9;lastLight=new z(9,9,9);lastWet=-1;ready=!1;constructor(e){this.cube=new c(e,{type:j,generateMipmaps:!1,minFilter:p,magFilter:p}),this.camera=new ye(1.5,24e3,this.cube),this.camera.layers.enable(Qt)}stale(e,t,n,r){if(this.face>=0)return!1;let i=this.taken.distanceTo(this.at)>Math.max(5,r*.12),a=t.distanceTo(this.lastLight)>.012||Math.abs(n-this.lastWet)>.05,o=i?.25:a?.5:9;return e-this.lastAt>o&&(i||a||e-this.lastAt>9)}step(e,t,n,r,i,a){if(this.face<0){if(!a)return null;this.face=0,this.lastAt=n,this.lastLight.copy(r),this.lastWet=i,this.taken.copy(this.at),this.camera.position.copy(this.at),this.camera.updateMatrixWorld(!0)}let o=this.camera;o.coordinateSystem!==e.coordinateSystem&&(o.coordinateSystem=e.coordinateSystem,o.updateCoordinateSystem());let s=e.getRenderTarget(),c=e.getActiveCubeFace(),l=e.getActiveMipmapLevel();return this.face<6?(e.setRenderTarget(this.cube,this.face),e.render(t,o.children[this.face]),e.setRenderTarget(s,c,l),this.face++,null):(this.face=-1,this.pmrem??=new f(e),this.target=this.pmrem.fromCubemap(this.cube.texture,this.target??void 0),e.setRenderTarget(s,c,l),this.ready=!0,this.target.texture)}dispose(){this.cube.dispose(),this.target?.dispose(),this.pmrem?.dispose()}},nn=class{profile;center;scene;sun=new bt(0xffffff,1);model=Object.assign(new Wt,{sunE:[...Jt]});maps;atlas;sky={sun:[0,1,0],moon:[0,-1,0],phase:0,limb:0};lightDir=new z(0,1,0);fog=new M(8947848,3e-4);daylight=1;night=0;focus=1e3;wet=0;exposure=.5;handover=.5;look={contrast:1.3,saturation:1.36,punch:1.14,split:.018};targetExposure=.5;lastLUT=new z(9,9,9);lastEnv=new z(9,9,9);lastEnvAt=-1e9;lastWeather=-1;windX=0;windZ=0;envTexture=null;scratch={sunT:[0,0,0],moonT:[0,0,0],sunGround:[0,0,0],moonGround:[0,0,0],high:[0,0,0],hiT:[0,0,0],zen:[0,0,0],hz:[0,0,0],ray:[0,0,0]};uniforms;constructor(e,t,n,r,i){this.profile=e,this.center=t,this.scene=n,this.atlas=new xt(r?i.atlas/2:i.atlas),this.uniforms={sunDir:{value:new z(0,1,0)},moonDir:{value:new z(0,-1,0)},lightDir:{value:this.lightDir},sunE:{value:new z(...Jt)},moonE:{value:new z},msAmb:{value:new z},skyIrr:{value:new z},glow:{value:new z},street:{value:new z},mie:{value:1},sunDisc:{value:new z},moonDisc:{value:new z},phase:{value:1},stars:{value:0},coverage:{value:.3},wind:{value:new E},cloudSun:{value:new z},cloudAmb:{value:new z},cloudSunHi:{value:new z},cloudBaseH:{value:1900},cloudDepth:{value:1300},hazeWet:{value:0},hazeDensity:{value:12e-5},hazeHeight:{value:1300},veil:{value:0},hazeCap:{value:new z(1,1,1)},csmOn:{value:0},daylight:{value:1},night:{value:0},wet:{value:0},stamp:{value:0},minute:{value:720},evening:{value:0},noiseMap:{value:Tt()},skyLUT:{value:null},observerH:{value:220},nightSky:{value:new B},...this.atlas.uniforms},this.maps=new Gt(this.uniforms),this.uniforms.skyLUT.value=this.maps.lut.texture,this.probe=new URLSearchParams(location.search).get(`probe`)===`0`?null:new tn(r?64:128),this.sun.shadow.mapSize.set(i.shadow,i.shadow),this.sun.shadow.bias=-4e-4,this.sun.shadow.normalBias=.6,this.sun.shadow.radius=1.5,this.sun.shadow.camera.near=1,this.sun.shadow.camera.far=400,this.sun.castShadow=!r,this.sun.layers.enableAll(),n.add(this.sun),n.fog=this.fog}set(e,t,n,r,i){let a=this.uniforms,[o,s]=this.center;nt(o,s,e,this.sky);let c=a.sunDir.value,l=a.moonDir.value;c.fromArray(this.sky.sun),l.fromArray(this.sky.moon),a.stamp.value=r,a.minute.value=t;let u=+!!n;this.wet+=(u-this.wet)*Math.min(1,i*1.5),Math.abs(this.wet-u)<.002&&(this.wet=u);let d=this.wet;a.wet.value=d;let f=this.profile;a.coverage.value=f.cloud+(.97-f.cloud)*d,a.cloudBaseH.value=1900-1e3*d,a.cloudDepth.value=1300+1700*d,a.hazeWet.value=d,a.mie.value=f.mie+1.8*d,a.hazeDensity.value=f.haze+3e-5*d,a.hazeHeight.value=480+950*Zt(510,900,t)*(1-.45*Zt(1110,1350,t))+600*d,this.windX+=i*(11+9*d),this.windZ+=i*(4+3*d),a.wind.value.set(this.windX,this.windZ);let p=this.model,m=this.scratch;p.sun=this.sky.sun,p.moon=this.sky.moon,p.mie=a.mie.value;let h=p.groundT(p.sun,m.sunT),g=m.sunGround;for(let e=0;e<3;e++)g[e]=Jt[e]*h[e];let _=.0016*(.25+.75*this.sky.phase);a.moonE.value.set(Jt[0]*_*.92,Jt[1]*_*.97,Jt[2]*_*1.08),a.moonE.value.toArray(p.moonE);let v=p.groundT(p.moon,m.moonT),y=m.moonGround;for(let e=0;e<3;e++)y[e]=p.moonE[e]*v[e];let b=Zt(-.21,.05,this.sky.sun[1]),x=p.groundT(p.sun,m.high,9e3),S=a.msAmb.value,C=.03*b;S.set(g[0]*Yt+Jt[0]*x[0]*C,g[1]*Yt+Jt[1]*x[1]*C,g[2]*Yt+Jt[2]*x[2]*C),S.toArray(p.msAmb),this.daylight=Zt(-.1,.17,this.sky.sun[1]),this.night=1-Zt(-.13,.03,this.sky.sun[1]),a.daylight.value=this.daylight*(1-.3*d),a.night.value=this.night,a.evening.value=Zt(1050,1260,t)*(1-Zt(1380,1440,t));let w=a.glow.value;w.set(.0072,.0052,.0034).multiplyScalar(this.profile.nightlife*(.35+.65*this.night)*(1+2.2*d)*(1-this.daylight)),a.street.value.set(.016,.0135,.0115).multiplyScalar(this.night*(1+.5*d));let T=this.sky.sun[1],E=Zt(-.34,-.03,T)*(1-Zt(-.03,.06,T)),D=a.nightSky.value.set(.0014,.0024,.0049,0);D.multiplyScalar((1-this.daylight)*(1+2.2*E)*(1-.45*d)),D.w=E*(1-.8*d);let O=Xt(g),k=O>=Xt(y)||this.sky.sun[1]>-.02,A=k?g:y;this.lightDir.fromArray(k?this.sky.sun:this.sky.moon),this.lightDir.y<.02&&(this.lightDir.y=.02),this.lightDir.normalize();let j=1-.78*d,M=Xt(A);this.sun.position.copy(this.lightDir),this.sun.intensity=Math.max(M,1e-6)*j,this.sun.color.setRGB(A[0]/Math.max(M,1e-6),A[1]/Math.max(M,1e-6),A[2]/Math.max(M,1e-6));let N=p.radiance($t,m.zen),P=m.hz;P[0]=P[1]=P[2]=0;for(let e of en){let t=p.radiance(e,m.ray);for(let e=0;e<3;e++)P[e]+=t[e]/4}for(let e=0;e<3;e++){let t=D.getComponent(e);N[e]+=t,P[e]+=t*(1.5+D.w)}let F=a.skyIrr.value;F.set(N[0]*.55+P[0]*.45,N[1]*.55+P[1]*.45,N[2]*.55+P[2]*.45),F.multiplyScalar(Math.PI),a.cloudSun.value.set(g[0]+y[0],g[1]+y[1],g[2]+y[2]);let ee=p.groundT(p.sun,m.hiT,a.cloudBaseH.value+a.cloudDepth.value*.5);a.cloudSunHi.value.set(Jt[0]*ee[0]+y[0],Jt[1]*ee[1]+y[1],Jt[2]*ee[2]+y[2]);let I=a.cloudAmb.value.set(P[0],P[1],P[2]).multiplyScalar(1.6);if(I.addScaledVector(w,4-1.6*d),d>0){let e=.2126*I.x+.7152*I.y+.0722*I.z,t=d*.7;I.set(I.x+(e-I.x)*t,I.y+(e*1.01-I.y)*t,I.z+(e*1.025-I.z)*t),I.multiplyScalar(1-.45*d)}let te=1-.58*d;a.hazeCap.value.set(P[0]+w.x,P[1]+w.y,P[2]+w.z).multiplyScalar(1.6*te),this.fog.color.setRGB(P[0]+w.x,P[1]+w.y,P[2]+w.z).multiplyScalar(te),this.fog.density=Math.sqrt(a.hazeDensity.value*.7/this.focus);let ne=1/(Math.PI*.00465*.00465),re=Math.min(1,1600/Math.max(1,O*ne))*ne*(1-.97*d);a.sunDisc.value.set(g[0]*re,g[1]*re,g[2]*re);let ie=.13*(1-.9*d)*(this.sky.moon[1]>-.02);a.moonDisc.value.set(Jt[0]*ie*v[0],Jt[1]*ie*v[1],Jt[2]*ie*v[2]),a.phase.value=this.sky.phase,a.stars.value=.9*(1-Zt(-.2,-.06,this.sky.sun[1]))*(1-d);let ae=M*Math.max(.05,this.lightDir.y)*j+(.2126*F.x+.7152*F.y+.0722*F.z)+.004;this.targetExposure=Math.min(3.8,Math.max(.35,.93*(5.2/ae)**.74))*(1-.3*d);let oe=Zt(-.02,.06,T)*(1-Zt(.1,.32,T)),L=this.daylight*(1-oe),R=this.look;R.contrast=(1.3*L+1.26*oe+1.12*this.night)/Math.max(.001,L+oe+this.night)+.04*d,R.saturation=(1.36*L+1.48*oe+1.22*this.night)/Math.max(.001,L+oe+this.night)-.12*d,R.punch=1.14*L+1.08*oe+1.04*this.night+1.1*Math.max(0,1-L-oe-this.night)+.04*d,R.split=.018+.022*oe+.014*this.night+.012*d;let z=i>.5||this.exposure===.5?1:1-Math.exp(-i*2.5);this.exposure+=(this.targetExposure-this.exposure)*z,this.handover=Math.min(4.6,Math.max(.25,.62*(5.2/ae)**.74));let se=Math.round(d*50)+Math.round(a.coverage.value*50)*100;se!==this.lastWeather&&(this.lastWeather=se,this.lastLUT.set(9,9,9))}observer=220;lastObserver=220;probe;probeHeight=60;prepare(e,t,n){let r=this.uniforms.sunDir.value,i=this.uniforms.moonDir.value,a=this.lightKey.copy(r).addScaledVector(i,.01),o=Math.min(12e3,Math.max(220,this.observer));Math.abs(o-this.lastObserver)>Math.max(40,o*.04)&&(this.lastObserver=o,this.uniforms.observerH.value=o,this.lastLUT.set(9,9,9)),a.distanceTo(this.lastLUT)>.0015&&(this.lastLUT.copy(a),this.maps.renderLUT(e));let s=this.probe,c=performance.now()/1e3,l=a.distanceTo(this.lastEnv)>.02||c-this.lastEnvAt>6;if((!this.envTexture||n&&l&&c-this.lastEnvAt>.35&&!s?.ready)&&(this.lastEnv.copy(a),this.lastEnvAt=c,this.envTexture=this.maps.renderEnvironment(e),s?.ready||(this.scene.environment=this.envTexture)),s&&n){let t=this.uniforms.csmOn.value;this.uniforms.csmOn.value=0;let n=s.step(e,this.scene,c,a,this.wet,s.stale(c,a,this.wet,this.probeHeight));this.uniforms.csmOn.value=t,n&&(this.scene.environment=n)}(t-this.lastAtlasAt>.2||this.lightDir.distanceTo(this.lastAtlasDir)>.03)&&this.atlas.update(e,this.scene,this.lightDir)&&(this.lastAtlasAt=t,this.lastAtlasDir.copy(this.lightDir))}lastAtlasAt=-10;lastAtlasDir=new z;lightKey=new z;dispose(){this.maps.dispose(),this.probe?.dispose(),this.atlas.dispose(),this.sun.dispose(),Et()}},rn=`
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
}`,an=`
precision highp float;
uniform sampler2D src;
uniform vec2 texel;
varying vec2 vUv;
vec3 s(float x,float y){return texture2D(src,vUv+vec2(x,y)*texel).rgb;}
void main(){
  vec3 o=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
  gl_FragColor=vec4(o/16.,1.);
}`,on=`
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
}`,sn=`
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
}`,cn=`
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
}`,ln=`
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
}`,un=class{tier;hdr;mips=[];scene=new ze;camera=new Ve(-1,1,1,-1,0,1);quad;down;up;ao;aoBlur;aoTargets=[];meter;meters=[0,1].map(()=>new A(1,1,{type:j,depthBuffer:!1,minFilter:be,magFilter:be,generateMipmaps:!1}));metered=!1;composite;w=0;h=0;constructor(e){this.tier=e,this.hdr=this.target(1,1,e.samples,!0);let t=(e,t,n=0)=>new ie({vertexShader:Rt,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1,blending:n});this.down=t(rn,{src:{value:null},texel:{value:new E},first:{value:0}}),this.up=t(an,{src:{value:null},texel:{value:new E}},2),this.ao=t(on,{depthTex:{value:null},projInv:{value:new ke},projScale:{value:new E},radius:{value:4},aspect:{value:1},depthTexel:{value:new E}}),this.aoBlur=t(sn,{src:{value:null},texel:{value:new E}}),this.meter=t(cn,{src:{value:null},prev:{value:null},rate:{value:1}}),this.composite=t(ln,{hdr:{value:null},bloom:{value:null},occlusion:{value:null},aoStrength:{value:0},exposure:{value:1},meter:{value:null},meterOn:{value:0},meterRange:{value:new z(.6,1.8,.8)},meterKey:{value:.18},look:{value:new B(1.08,1.32,1.12,.012)},vignette:{value:.1},focus:{value:new z},texelC:{value:new E},bloomMix:{value:.05},levels:{value:1},time:{value:0},wet:{value:0},night:{value:0},size:{value:new E(1,1)},curve:{value:+(new URLSearchParams(location.search).get(`curve`)??1)},grade:{value:1},ssrOn:{value:0},projC:{value:new ke},skyC:{value:null},envC:{value:null},envOn:{value:0},reachOn:{value:0},reach:{value:null},depthC:{value:null},reachBox:{value:new B(0,0,1,1)},reachStep:{value:1/3},camWorld:{value:new ke},projInvC:{value:new ke}}),this.quad=new Ne(zt(),this.down),this.quad.frustumCulled=!1,this.scene.add(this.quad)}target(e,t,n,r){return new A(e,t,{type:j,samples:n,depthBuffer:r,depthTexture:r?new oe(e,t,ne):null,stencilBuffer:!1,minFilter:p,magFilter:p,generateMipmaps:!1})}setTier(e){e.samples!==this.tier.samples&&(this.hdr.dispose(),this.hdr=this.target(Math.max(1,this.w),Math.max(1,this.h),e.samples,!0)),this.tier=e,this.w=this.h=-1}begin(e,t,n){let r=Math.max(16,Math.round(t*this.tier.scale)),i=Math.max(16,Math.round(n*this.tier.scale));if(r!==this.w||i!==this.h){this.w=r,this.h=i,this.hdr.setSize(r,i),this.mips.forEach(e=>e.dispose()),this.mips=[];let e=r,t=i;for(let n=0;n<this.tier.bloom;n++)e=Math.max(2,Math.floor(e/2)),t=Math.max(2,Math.floor(t/2)),this.mips.push(this.target(e,t,0,!1));this.aoTargets.forEach(e=>e.dispose()),this.aoTargets=[0,1].map(()=>this.target(Math.max(2,r>>1),Math.max(2,i>>1),0,!1))}e.setRenderTarget(this.hdr),e.setClearColor(0,1),e.clear(!0,!0,!1)}get depth(){return this.hdr.depthTexture}mirrors=!0;grade=1;sky=null;environment=null;reach=null;metering=!0;adaptation=2.2;occlusion=.8;bloom=.04;focus=new z;meteredAt=-1;setLook(e){let t=this.composite.uniforms,n=t.look.value;n.set(e.contrast??n.x,e.saturation??n.y,e.punch??n.z,e.split??n.w),e.vignette!==void 0&&(t.vignette.value=e.vignette),e.key!==void 0&&(t.meterKey.value=e.key),e.range&&t.meterRange.value.set(...e.range)}readMeter(e){let t=new Uint16Array(4);return e.readRenderTargetPixels(this.meters[0],0,0,1,1,t),re.fromHalfFloat(t[0])}finish(e,t,n,r,i,a,o,s,c){let l=e.autoClear;e.autoClear=!1;let u=c>0&&this.tier.name!==`low`;if(u){let t=this.ao.uniforms;t.depthTex.value=this.hdr.depthTexture,t.projInv.value.copy(s.projectionMatrixInverse),t.projScale.value.set(s.projectionMatrix.elements[0],s.projectionMatrix.elements[5]),t.radius.value=c,t.aspect.value=a/o,t.depthTexel.value.set(1/this.w,1/this.h),this.quad.material=this.ao,e.setRenderTarget(this.aoTargets[0]),e.render(this.scene,this.camera),this.aoBlur.uniforms.src.value=this.aoTargets[0].texture,this.aoBlur.uniforms.texel.value.set(1/this.aoTargets[0].width,1/this.aoTargets[0].height),this.quad.material=this.aoBlur,e.setRenderTarget(this.aoTargets[1]),e.render(this.scene,this.camera)}this.quad.material=this.down;let d=this.hdr.texture,f=this.w,p=this.h;this.mips.forEach((t,n)=>{this.down.uniforms.src.value=d,this.down.uniforms.texel.value.set(1/f,1/p),this.down.uniforms.first.value=+(n===0),e.setRenderTarget(t),e.render(this.scene,this.camera),d=t.texture,f=t.width,p=t.height});let[m,h]=this.meters,g=performance.now()/1e3,_=g-this.meteredAt;this.meteredAt=g,this.meter.uniforms.src.value=this.mips[this.mips.length-1].texture,this.meter.uniforms.prev.value=m.texture,this.meter.uniforms.rate.value=!this.metered||_<0||_>1.5?1:1-Math.exp(-_*this.adaptation),this.quad.material=this.meter,e.setRenderTarget(h),e.render(this.scene,this.camera),this.meters=[h,m],this.metered=!0,this.quad.material=this.up;for(let t=this.mips.length-1;t>0;t--)this.up.uniforms.src.value=this.mips[t].texture,this.up.uniforms.texel.value.set(1/this.mips[t].width,1/this.mips[t].height),e.setRenderTarget(this.mips[t-1]),e.render(this.scene,this.camera);let v=this.composite.uniforms;v.hdr.value=this.hdr.texture,v.bloom.value=this.mips[0].texture,v.occlusion.value=this.aoTargets[1]?.texture??null,v.aoStrength.value=u?this.occlusion:0,v.levels.value=this.mips.length,v.exposure.value=t,v.meter.value=h.texture,v.meterOn.value=+!!this.metering,v.texelC.value.set(1/this.w,1/this.h),v.focus.value.set(this.focus.x,this.focus.y*this.tier.scale,this.focus.z*this.tier.scale),v.bloomMix.value=this.bloom+.05*i+.03*r+.05*r*i,v.time.value=n,v.wet.value=r,v.night.value=i,v.size.value.set(a,o);let y=this.reach;v.reachOn.value=+!!y,v.depthC.value=this.hdr.depthTexture,v.camWorld.value.copy(s.matrixWorld),v.projInvC.value.copy(s.projectionMatrixInverse),v.projC.value.copy(s.projectionMatrix),v.ssrOn.value=this.sky&&this.mirrors&&this.tier.name!==`low`?1:0,v.grade.value=this.grade,v.skyC.value=this.sky,v.envC.value=this.environment,v.envOn.value=+!!this.environment,y&&(v.reach.value=y.texture,v.reachBox.value.copy(y.box),v.reachStep.value=(y.limit>30?10:5)/y.limit),this.quad.material=this.composite,e.setRenderTarget(null),e.render(this.scene,this.camera),e.autoClear=l}dispose(){this.hdr.dispose(),this.mips.forEach(e=>e.dispose()),this.aoTargets.forEach(e=>e.dispose()),this.meters.forEach(e=>e.dispose()),this.meter.dispose(),this.ao.dispose(),this.aoBlur.dispose(),this.down.dispose(),this.up.dispose(),this.composite.dispose(),this.quad.geometry.dispose()}},dn=[1,.82,.62],fn=[1,.62,.32],pn=(e,t,n)=>e>60?n<.7?0:2:e>16?n<.4?2:n<.68?0:n<.88?1:3:e<=10&&t<420?n<.78?4:1:n<.45?2:n<.75?1:4,mn={seattle:{utcOffset:-420,cloud:.34,mie:1.2,haze:4e-5,conifer:.32,ranges:1,lamp:dn,nightlife:1},dallas:{utcOffset:-300,cloud:.2,mie:1.25,haze:34e-6,conifer:.08,lamp:fn,family:(e,t,n)=>e>60?n<.78?0:3:pn(e,t,n)},nyc:{utcOffset:-240,cloud:.26,mie:1.2,haze:55e-6,conifer:.04,lamp:[1,.72,.45],nightlife:1.45,taxis:.32,family:(e,t,n)=>e>150?n<.55?0:3:e>40?n<.33?3:n<.62?1:n<.85?0:2:n<.62?1:n<.8?3:2},sf:{utcOffset:-420,cloud:.3,mie:1.3,haze:5e-5,conifer:.12,lamp:fn},chicago:{utcOffset:-300,cloud:.28,mie:1.25,haze:45e-6,conifer:.06,lamp:fn,nightlife:1.2,family:(e,t,n)=>e>60?n<.6?0:n<.8?3:2:pn(e,t,n)}};function hn(e,t,n){let r=Math.max(Math.abs(e),Math.abs(t)),i=Math.sin(e*.0031+t*.0017)*140+Math.sin(e*.011-t*.013)*60,a=Math.min(1,Math.max(0,(r+i-2050)/700));return n>=a*a*(3-2*a)}function gn([e,t]){return Math.round(e/15)*60+(t>25?60:0)}function _n(e,t){let n=mn[e]??{};return{id:e,utcOffset:n.utcOffset??gn(t),cloud:n.cloud??.26,mie:n.mie??1.25,haze:n.haze??45e-6,conifer:n.conifer??(t[1]>45?.25:.08),ranges:n.ranges??0,lamp:n.lamp??dn,nightlife:n.nightlife??1,taxis:n.taxis??.05,family:n.family??pn}}var vn=[{name:`high`,scale:1,samples:4,bloom:6,shadow:2048,atlas:4096,trees:1,cascades:!0},{name:`medium`,scale:.86,samples:4,bloom:5,shadow:2048,atlas:4096,trees:.8,cascades:!0},{name:`low`,scale:.7,samples:2,bloom:4,shadow:1024,atlas:2048,trees:.6,cascades:!1}],yn=class{index;budget;samples=[];calm=0;warm=0;constructor(e,t){let n=vn.findIndex(e=>e.name===t);this.index=n>=0?n:+!!e,this.fixed=n>=0,this.budget=e?1/30:1/55}fixed;get tier(){return vn[this.index]}sample(e){if(this.fixed||e<=0||e>.5||this.warm++<45||(this.samples.push(e),this.samples.length<50))return!1;let t=this.samples.slice().sort((e,t)=>e-t);this.samples.length=0;let n=t[Math.floor(t.length*.6)];return n>this.budget*1.12&&this.index<vn.length-1?(this.index++,this.calm=0,this.warm=0,!0):(this.calm=n<this.budget*.8?this.calm+1:0,this.calm>12&&this.index>0&&(this.index--,this.calm=0,this.warm=0,!0))}},bn=[1,1,2,3,0,0],xn=[8.9,11.2,13.4,24.6,0,0],Sn=.15,Cn=3.2,wn=function(e){return e[e.S=0]=`S`,e[e.L=1]=`L`,e[e.R=2]=`R`,e}({}),Tn=e=>Math.round(e[0]*2)*100003+Math.round(e[1]*2),En=e=>{for(;e>Math.PI;)e-=Math.PI*2;for(;e<=-Math.PI;)e+=Math.PI*2;return e},Dn=(e,t)=>Math.floor(e/100)*1e3+Math.floor(t/100);function On(e,t,n){let r=e.cum,i=e.points;t=Math.max(0,Math.min(e.length,t));let a=0,o=r.length-1;for(;o-a>1;){let e=a+o>>1;r[e]<=t?a=e:o=e}let s=r[o]-r[a]||1,c=(t-r[a])/s,l=(i[o][0]-i[a][0])/s,u=(i[o][1]-i[a][1])/s;return n[0]=i[a][0]+(i[o][0]-i[a][0])*c,n[1]=i[a][1]+(i[o][1]-i[a][1])*c,n[2]=l,n[3]=u,n}var kn=[0,0,0,0];function An(e,t,n,r,i=0){if(t.kind===0){let a=e.links[t.link];On(a,t.dir===1?a.setA+n:a.length-a.setB-n,kn);let o=kn[2]*t.dir,s=kn[3]*t.dir,c=t.offset+i;return r[0]=kn[0]-s*c,r[1]=kn[1]+o*c,r[2]=o,r[3]=s,r}let a=t.pts,o=t.cum;n=Math.max(0,Math.min(t.length,n));let s=1;for(;s<o.length-1&&o[s]<n;)s++;let c=o[s]-o[s-1]||1,l=(n-o[s-1])/c,u=a[s*2-2],d=a[s*2-1],f=a[s*2],p=a[s*2+1],m=(f-u)/c,h=(p-d)/c;return r[0]=u+(f-u)*l-h*i,r[1]=d+(p-d)*l+m*i,r[2]=m,r[3]=h,r}function jn(e,t,n){let r=((n+e.offset)%e.cycle+e.cycle)%e.cycle-(t===0?0:e.green[0]+e.amber+e.clear);return r>=0&&r<e.green[t]?2:+(r>=e.green[t]&&r<e.green[t]+e.amber)}function Mn(e,t,n){let r=((n+e.offset)%e.cycle+e.cycle)%e.cycle-(t===0?0:e.green[0]+e.amber+e.clear);return r>=0&&r<e.green[t]?e.green[t]-r:0}function Nn(e,t){return e===0?[t?.75:1.8]:e===1?[1.45]:e===2?[1.6,4.6]:e===3?[1.9,5,8.1]:[]}var Pn=class{p;constructor(e){this.p=new Int32Array(e).map((e,t)=>t)}find(e){for(;this.p[e]!==e;)e=this.p[e]=this.p[this.p[e]];return e}join(e,t){e=this.find(e),t=this.find(t),e!==t&&(this.p[Math.max(e,t)]=Math.min(e,t))}};function Fn(e){let t=[0];for(let n=1;n<e.length;n++)t.push(t[n-1]+Math.hypot(e[n][0]-e[n-1][0],e[n][1]-e[n-1][1]));return t}function In(e,t,r,i=977){let a=[];t&&t.roads.forEach((e,t)=>e.length>=2&&a.push(t));let o=r?.pack.roadClass,s=e=>{let t=a[e]??e,n=o?.[t];return n===void 0?-1:n},c=new Map,l=[],u=[],d=e=>{let t=Tn(e),n=c.get(t);return n===void 0&&(n=l.length,c.set(t,n),l.push(e),u.push([])),n};e.roads.forEach((e,t)=>{let n=-1;for(let r of e){let e=d(r);n>=0&&n!==e&&!u[n].some(t=>t.to===e)&&(u[n].push({to:e,road:t,fwd:!0}),u[e].push({to:n,road:t,fwd:!1})),n=e}});let f=new Uint8Array(l.length);for(let e=0;e<l.length;e++)f[e]=u[e].length===2?0:1;let p=new Set,m=(e,t)=>e<t?e*1e7+t:t*1e7+e,h=[],g=(e,t)=>{let n=[e],r=new Map,i=[0,0],a=e,o=t.to,s=t.road,c=t.fwd;for(p.add(m(e,o));;){let t=Math.hypot(l[o][0]-l[a][0],l[o][1]-l[a][1]);if(r.set(s,(r.get(s)??0)+t),i[+!c]+=t,n.push(o),f[o]||o===e)break;let d=u[o][0].to===a?u[o][1]:u[o][0];if(p.has(m(o,d.to)))break;p.add(m(o,d.to)),a=o,o=d.to,s=d.road,c=d.fwd}h.push({a:e,b:o,nodes:n,roads:r,sense:i})};for(let e=0;e<l.length;e++)if(f[e])for(let t of u[e])p.has(m(e,t.to))||g(e,t);for(let e=0;e<l.length;e++)if(!f[e])for(let t of u[e])p.has(m(e,t.to))||(f[e]=1,g(e,t));let _=e=>{let t=0;for(let n=1;n<e.nodes.length;n++)t+=Math.hypot(l[e.nodes[n]][0]-l[e.nodes[n-1]][0],l[e.nodes[n]][1]-l[e.nodes[n-1]][1]);return t},v=new Pn(l.length),y=new Uint8Array(h.length),b=new Float64Array(l.length);for(let e=0;e<l.length;e++){let t=0,n=!1;for(let r of u[e]){let e=s(r.road);e===3&&(n=!0),e<0?t=Math.max(t,ot[1]):ct[e]&&(t=Math.max(t,ot[e]))}b[e]=t>0&&!n?t+Cn+1:0}let x=new Map,S=e=>{let t=v.find(e),n=x.get(t);return n||x.set(t,n={x:l[e][0],z:l[e][1],m:[e]}),[t,n]},C=h.map((e,t)=>({r:e,i:t,m:_(e)})).filter(({r:e,m:t})=>e.a!==e.b&&u[e.a].length>=3&&u[e.b].length>=3&&b[e.a]>0&&b[e.b]>0&&t<Math.max(12,b[e.a]+b[e.b]+6)).sort((e,t)=>e.m-t.m);for(let{r:e}of C){let[t,n]=S(e.a),[r,i]=S(e.b);if(t===r)continue;let a=n.m.concat(i.m),o=0,s=0;for(let e of a)o+=l[e][0]/a.length,s+=l[e][1]/a.length;a.some(e=>Math.hypot(l[e][0]-o,l[e][1]-s)>26)||(v.join(t,r),x.delete(t),x.delete(r),x.set(v.find(t),{x:o,z:s,m:a}))}h.forEach((e,t)=>{e.a!==e.b&&v.find(e.a)===v.find(e.b)&&_(e)<60&&(y[t]=1)});let w=new Map,T=[],E=[];for(let e=0;e<l.length;e++){if(!f[e])continue;let t=v.find(e),n=w.get(t);n===void 0&&(n=T.length,w.set(t,n),T.push({id:n,x:0,z:0,legs:[],signal:null,cls:0,merge:!1,connectors:[],conflict:null}),E.push([])),w.set(e,n),E[n].push(e)}T.forEach((e,t)=>{for(let n of E[t])e.x+=l[n][0]/E[t].length,e.z+=l[n][1]/E[t].length});let D=[];h.forEach((e,t)=>{if(y[t])return;let n=w.get(e.a),r=w.get(e.b),i=e.nodes.map(e=>l[e]),o=Fn(i),c=o[o.length-1];if(c<.5||n===r&&c<30)return;let u=-1,d=-1,f=0,p=new Map;for(let[t,n]of e.roads){let e=s(t);p.set(e,(p.get(e)??0)+n),n>d&&(d=n,f=a[t]??t)}let m=0;for(let[e,t]of p)t>m&&(m=t,u=e);D.push({id:D.length,a:n,b:r,points:i,cum:o,length:c,cls:u,half:0,lanes:0,setA:0,setB:0,parking:0,offsets:[[],[]],lanes2:[[],[]],limit:0,geo:f,oneway:e.sense[1]===0?1:e.sense[0]===0?-1:0})});let O=(e,t)=>{let n=[0,0,0,0],r=[0,0,0,0],i=Math.min(10,e.length*.5);return t===1?(On(e,0,n),On(e,i,r)):(On(e,e.length,n),On(e,e.length-i,r)),Math.atan2(r[0]-n[0],r[1]-n[1])};for(let e of D)T[e.a].legs.push({link:e.id,out:1,angle:O(e,1),phase:0,stop:!1,cross:-1,marked:!1}),T[e.b].legs.push({link:e.id,out:-1,angle:O(e,-1),phase:0,stop:!1,cross:-1,marked:!1});for(let e of T)e.legs.sort((e,t)=>e.angle-t.angle);if(D.some(e=>e.cls<0)){let e=new Pn(D.length);for(let t of T){let n=new Set,r=[];for(let e=0;e<t.legs.length;e++)for(let n=e+1;n<t.legs.length;n++)r.push([Math.abs(Math.PI-Math.abs(En(t.legs[e].angle-t.legs[n].angle))),e,n]);r.sort((e,t)=>e[0]-t[0]);for(let[i,a,o]of r)i>.61||n.has(a)||n.has(o)||(n.add(a),n.add(o),e.join(t.legs[a].link,t.legs[o].link))}let t=new Map;for(let n of D)t.set(e.find(n.id),(t.get(e.find(n.id))??0)+n.length);for(let n of D)if(n.cls<0){let r=t.get(e.find(n.id));n.cls=r>2e3?2:+(r>900)}}let k=n(i);for(let e of D)if(e.half=ot[e.cls],e.lanes=bn[e.cls],e.limit=xn[e.cls],e.length>30&&(e.parking=e.cls===1?3:e.cls===0?e.id%2?1:2:0),e.cls!==3&&(e.oneway=0),e.offsets=[Nn(e.cls,(e.parking&1)>0),Nn(e.cls,(e.parking&2)>0)],e.oneway){let t=[-3.4,0,3.4];e.offsets=e.oneway===1?[t,[]]:[[],t]}let A=e=>ct[e.cls],j=e=>e===3?.5:e;for(let e of T){let t=e.legs.filter(e=>A(D[e.link]));if(e.cls=Math.max(0,...t.map(e=>D[e.link].cls)),e.merge=t.length>=2&&t.every(e=>D[e.link].cls===3),t.length<3||e.merge)continue;let n=t[0].angle,r=-1;for(let e of t)D[e.link].cls>r&&(r=D[e.link].cls,n=e.angle);for(let t of e.legs){let e=Math.abs(En(t.angle-n));t.phase=e<Math.PI/4||e>Math.PI*3/4?0:1}if(t.filter(e=>D[e.link].cls>=1&&D[e.link].cls<=3).length>=3&&e.cls<=2&&t.some(e=>e.phase===1)&&t.some(e=>e.phase===0)){let n=[0,0];for(let e of t)n[e.phase]+=1+D[e.link].cls;let r=e.cls>=2?72:60,i=r-10,a=Math.max(16,Math.min(i-16,Math.round(i*n[0]/(n[0]+n[1]))));e.signal={cycle:r,green:[a,i-a],amber:3.5,clear:1.5,offset:Math.floor(k()*r)}}else{let e=t.filter(e=>D[e.link].cls===3).length>=2,n=t=>t===3&&e?3:j(t),r=Math.max(...t.map(e=>n(D[e.link].cls)));for(let e of t)e.stop=n(D[e.link].cls)<r}for(let n of t)n.marked=D[n.link].cls<=2&&(!!e.signal||e.cls>=1&&D[n.link].cls>=1)}let M=[0,0,0,0];for(let e of T){let t=e.legs.filter(e=>A(D[e.link]));for(let n of e.legs){let r=D[n.link],i=0;for(let e of t){if(e===n)continue;let t=En(e.angle-n.angle),a=Math.abs(Math.sin(t)),o=Math.cos(t);if(o<-.9)continue;let s=Math.max(.6,a);i=Math.max(i,Math.min(16,D[e.link].half/s+.5*r.half*Math.abs(o)/s))}t.length<=1?i=0:i+=n.marked?4.2:1;let a=0;if(i>0){On(r,n.out===1?0:r.length,M);let t=M[0],o=M[1];for(a=0;a<=r.length&&(On(r,n.out===1?a:r.length-a,M),!(Math.hypot(M[0]-e.x,M[1]-e.z)>=i&&Math.hypot(M[0]-t,M[1]-o)>=i*.8));a+=.5);}n.out===1?r.setA=a:r.setB=a}}for(let e of D){let t=e.length-2;if(e.setA+e.setB>t){let n=Math.max(0,t)/(e.setA+e.setB);e.setA*=n,e.setB*=n}}let N=[];for(let e of D){if(!A(e)||e.a===e.b)continue;let t=Math.max(.5,e.length-e.setA-e.setB);for(let n of[1,-1]){let r=n===1?0:1,i=T[n===1?e.b:e.a],a=i.legs.findIndex(t=>t.link===e.id&&t.out===-n);e.offsets[r].forEach((o,s)=>{let c=N.length;N.push({id:c,kind:0,link:e.id,dir:n,lane:s,offset:o,length:t,junction:i.id,leg:a,from:-1,to:-1,turn:0,pts:null,cum:null,next:[],vmax:e.limit}),e.lanes2[r].push(c)})}}let P={links:D},F=[0,0,0,0],ee=[0,0,0,0];for(let e of T){let t=e.legs.map((e,t)=>({g:e,i:t})).filter(({g:e})=>A(D[e.link])&&D[e.link].a!==D[e.link].b);if(!(t.length<2))for(let n of t){let r=D[n.g.link].lanes2[+(n.g.out===1)];if(!r.length)continue;let i=En(n.g.angle+Math.PI);for(let a of t){if(a===n)continue;let o=D[a.g.link].lanes2[a.g.out===1?0:1];if(!o.length)continue;let s=En(a.g.angle-i);if(Math.abs(s)>2.75)continue;let c=t.length===2||Math.abs(s)<.61?0:s>0?1:2,l=[],u=r.length,d=o.length;if(c===1)l.push([0,0]);else if(c===2)l.push([u-1,d-1]);else{for(let e=0;e<u;e++)l.push([e,Math.min(e,d-1)]);for(let e=u;e<d;e++)l.push([u-1,e])}for(let[t,n]of l){let i=N[r[t]],l=N[o[n]];An(P,i,i.length,F),An(P,l,0,ee);let u=Math.hypot(ee[0]-F[0],ee[1]-F[1]),d=Math.max(.5,Math.min(25,u*.42)),f=F[0]+F[2]*d,p=F[1]+F[3]*d,m=ee[0]-ee[2]*d,h=ee[1]-ee[3]*d,g=c===0&&Math.abs(s)<.2?3:8,_=new Float64Array((g+1)*2),v=new Float64Array(g+1);for(let e=0;e<=g;e++){let t=e/g,n=1-t;_[e*2]=n*n*n*F[0]+3*n*n*t*f+3*n*t*t*m+t*t*t*ee[0],_[e*2+1]=n*n*n*F[1]+3*n*n*t*p+3*n*t*t*h+t*t*t*ee[1],e&&(v[e]=v[e-1]+Math.hypot(_[e*2]-_[e*2-2],_[e*2+1]-_[e*2-1]))}let y=Math.max(.3,v[g]),b=y/Math.max(.08,Math.abs(s)),x=N.length;N.push({id:x,kind:1,link:-1,dir:1,lane:n,offset:0,length:y,junction:e.id,leg:a.i,from:i.id,to:l.id,turn:c,pts:_,cum:v,next:[l.id],vmax:Math.max(3.2,Math.min(i.vmax,l.vmax,Math.sqrt(2.6*b)))}),i.next.push(x),e.connectors.push(x)}}}}let I=[],te=[],ne=T.map(e=>e.legs.map(e=>{let t=D[e.link],n=A(t),r=e.out===1?t.setA:t.setB,i=n?Math.max(0,e.marked?r-1-Cn*.5:r-.6):r;On(t,e.out===1?i:t.length-i,M);let a=M[2]*e.out,o=M[3]*e.out,s=n?t.half+st*.5:0;return{m:i,right:[M[0]-o*s,M[1]+a*s],left:[M[0]+o*s,M[1]-a*s],corner:[-1,-1]}}));for(let e of T){let t=ne[e.id],n=e.legs.length;for(let r=0;r<n;r++){let i=(r+1)%n,a=t[r].left,o=t[i].right,s={id:te.length,junction:e.id,x:(a[0]+o[0])/2,z:(a[1]+o[1])/2,walks:[]};te.push(s),t[r].corner[1]=s.id,t[i].corner[0]=s.id}}let re=e=>{if(I.push(e),e.ca>=0&&te[e.ca].walks.push(e.id),e.cb>=0&&e.cb!==e.ca&&te[e.cb].walks.push(e.id),e.kind===2)for(let t of e.extra??[])te[t].walks.includes(e.id)||te[t].walks.push(e.id)};for(let e of D){if(e.cls===5||e.cls===3||e.a===e.b)continue;let t=T[e.a],n=T[e.b],r=t.legs.findIndex(t=>t.link===e.id&&t.out===1),i=n.legs.findIndex(t=>t.link===e.id&&t.out===-1),a=ne[e.a][r],o=ne[e.b][i],s=a.m,c=e.length-o.m;if(c-s<1)continue;let l=A(e)?[1,-1]:[0];for(let t of l){let n=t>=0?a.corner[0]:a.corner[1],r=t>=0?o.corner[1]:o.corner[0],i=t>=0?a.right:a.left,l=t>=0?o.left:o.right;re({extra:t===0?[a.corner[1],o.corner[0]].filter(e=>e>=0):void 0,id:I.length,kind:t===0?2:0,link:e.id,side:t,junction:-1,ax:i[0],az:i[1],bx:l[0],bz:l[1],ca:n,cb:r,from:s,to:c,lateral:t*(e.half+st*.5),length:c-s})}}for(let e of T)e.legs.filter(e=>A(D[e.link])).length<2||e.legs.forEach((t,n)=>{let r=D[t.link];if(!A(r)||r.cls===3||r.a===r.b)return;let i=ne[e.id][n];t.cross=I.length,re({id:I.length,kind:1,link:t.link,side:n,junction:e.id,ax:i.right[0],az:i.right[1],bx:i.left[0],bz:i.left[1],ca:i.corner[0],cb:i.corner[1],from:0,to:0,lateral:0,length:Math.hypot(i.left[0]-i.right[0],i.left[1]-i.right[1])})});let ie=new Map,ae=1/0,oe=1/0,L=-1/0,R=-1/0;for(let e of D){let t=new Set;for(let n=0;n<=e.length;n+=25)On(e,n,M),t.add(Dn(M[0],M[1])),ae=Math.min(ae,M[0]),oe=Math.min(oe,M[1]),L=Math.max(L,M[0]),R=Math.max(R,M[1]);On(e,e.length,M),t.add(Dn(M[0],M[1]));for(let n of t){let t=ie.get(n);t||ie.set(n,t=[]),t.push(e.id)}}return{links:D,junctions:T,paths:N,walks:I,corners:te,grid:ie,bounds:[ae,oe,L,R]}}function Ln(e,t){if(t.conflict)return t.conflict;let n=new Map,r=t.connectors.map(t=>e.paths[t]);for(let e of r)n.set(e.id,[]);for(let t=0;t<r.length;t++)for(let i=t+1;i<r.length;i++){let a=r[t],o=r[i];if(a.from===o.from)continue;let s=t=>e.paths[t.from].link,c=a.to===o.to;c||a.turn===0&&o.turn===0&&s(a)===e.paths[o.to].link&&s(o)===e.paths[a.to].link||(c=Rn(a.pts,o.pts)),!c&&a.to!==o.to&&e.paths[a.to].link===e.paths[o.to].link&&e.paths[a.to].dir===e.paths[o.to].dir&&(c=a.turn!==0||o.turn!==0),c&&(n.get(a.id).push(o.id),n.get(o.id).push(a.id))}return t.conflict=n,n}function Rn(e,t){for(let n=0;n+3<e.length;n+=2)for(let r=0;r+3<t.length;r+=2){let i=e[n],a=e[n+1],o=e[n+2],s=e[n+3],c=t[r],l=t[r+1],u=t[r+2],d=t[r+3],f=(o-i)*(l-a)-(s-a)*(c-i),p=(o-i)*(d-a)-(s-a)*(u-i),m=(u-c)*(a-l)-(d-l)*(i-c),h=(u-c)*(s-l)-(d-l)*(o-c);if(f*p<0&&m*h<0)return!0}return!1}function zn(e,t,n,r,i){i.clear();let a=Math.floor((t-r)/100),o=Math.floor((t+r)/100),s=Math.floor((n-r)/100),c=Math.floor((n+r)/100);for(let t=a;t<=o;t++)for(let n=s;n<=c;n++){let r=e.grid.get(t*1e3+n);if(r)for(let e of r)i.add(e)}return i}var Bn=function(e){return e[e.Car=0]=`Car`,e[e.Bus=1]=`Bus`,e[e.Bike=2]=`Bike`,e}({}),Vn={0:{v0:1.02,T:1.3,a:1.4,b:2,s0:2,len:4.6},1:{v0:.88,T:1.6,a:.9,b:1.6,s0:2.5,len:12},2:{v0:0,T:1,a:.9,b:1.5,s0:1.4,len:1.8}},Hn=5.2,Un=[7,16,26,28,0,0],Wn=2.6,Gn=45,Kn=class{n;cap;time=0;count=0;alive;kind;style;path;prev;s;v;acc;len;v0;T;a;b;s0;next;target;grant;clear;hold;tail;arrived;stopped;waiting;trip;lat;odo;color;seed;queues;occupancy;promised;crossBusy;stats={spawned:0,removed:[0,0,0,0],redEntries:0,clamps:0,steps:0};demand=1;wet=!1;night=!1;focus={x:0,z:0,r:700};view={x:0,z:0,r:0};random;active=new Set;weights=new Float64Array;lanes=[];total=0;focusKey=``;tick=0;cursor=0;free=[];options;pt=[0,0,0,0];constructor(e,t){this.n=e,this.options={seed:1,closed:!1,avoidDeadEnds:!0,...t};let r=this.cap=t.capacity;this.random=n(this.options.seed),this.alive=new Uint8Array(r),this.kind=new Uint8Array(r),this.style=new Uint8Array(r),this.path=new Int32Array(r).fill(-1),this.prev=new Int32Array(r).fill(-1),this.s=new Float64Array(r),this.v=new Float64Array(r),this.acc=new Float64Array(r),this.len=new Float32Array(r),this.v0=new Float32Array(r),this.T=new Float32Array(r),this.a=new Float32Array(r),this.b=new Float32Array(r),this.s0=new Float32Array(r),this.next=new Int32Array(r).fill(-1),this.target=new Int32Array(r).fill(-1),this.grant=new Uint8Array(r),this.clear=new Uint8Array(r),this.hold=new Int32Array(r).fill(-1),this.tail=new Int32Array(r).fill(-1),this.arrived=new Float64Array(r),this.stopped=new Float64Array(r),this.waiting=new Float64Array(r),this.trip=new Float64Array(r),this.lat=new Float64Array(r),this.odo=new Float64Array(r),this.color=new Uint32Array(r),this.seed=new Uint32Array(r);for(let e=r-1;e>=0;e--)this.free.push(e);this.queues=Array(e.paths.length),this.occupancy=new Int16Array(e.paths.length),this.promised=new Float64Array(e.paths.length),this.crossBusy=new Int16Array(e.walks.length);for(let t of e.paths)t.kind===0&&this.lanes.push(t.id)}on(e){return this.queues[e]??[]}legClear(e,t){let n=this.n,r=n.junctions[e],i=r.legs[t],a=n.links[i.link],o=a.lanes2[+(i.out===1)],s=a.lanes2[i.out===1?0:1];for(let e of o){let t=this.queues[e];if(!t||!t.length)continue;let r=t[0],i=n.paths[e].length-this.s[r];if(i<16&&this.v[r]>.5||this.grant[r]&&i<30)return!1}for(let e of s){let t=this.queues[e];if(t&&t.length&&this.s[t[t.length-1]]<9)return!1}for(let e of r.connectors)if(this.occupancy[e]>0&&n.paths[e].leg===t)return!1;return!0}setFocus(e,t,n){this.focus.x=e,this.focus.z=t,this.focus.r=n}setView(e,t,n){this.view.x=e,this.view.z=t,this.view.r=n}goal(){return this.reweigh(),Math.min(this.cap,this.budget,Math.round(this.total*this.demand))}budget=1/0;reweigh(){let e=this.focus,t=Math.round(e.x/40)+`:`+Math.round(e.z/40)+`:`+Math.round(e.r/50);if(t===this.focusKey)return;this.focusKey=t,this.weights.length!==this.lanes.length&&(this.weights=new Float64Array(this.lanes.length));let n=0,r=this.n,i=this.pt;for(let t=0;t<this.lanes.length;t++){let a=r.paths[this.lanes[t]],o=r.links[a.link],s=(o.setA+o.length-o.setB)/2,c=o.cum,l=o.points,u=1;for(;u<c.length-1&&c[u]<s;)u++;i[0]=l[u][0],i[1]=l[u][1];let d=Math.hypot(i[0]-e.x,i[1]-e.z),f=d<e.r?1:d<e.r*2.4?Math.exp(-(d-e.r)/e.r*3.2):0;n+=a.length/1e3*Un[o.cls]*f,this.weights[t]=n}this.total=n}fill(){let e=this.goal(),t=e*4;for(;this.count<e&&t-->0;)this.spawn(!0)}step(e){for(;e>1e-9;){let t=Math.min(e,.1);this.substep(t),e-=t}}queue(e){let t=this.queues[e];return t||=this.queues[e]=[]}sampleLane(){let e=this.weights,t=this.random()*this.total,n=0,r=e.length-1;for(;n<r;){let i=n+r>>1;e[i]<t?n=i+1:r=i}return this.lanes[n]}visible(e,t){if(this.view.r<=0)return!1;let n=this.pt;return this.place(e,t,n),Math.hypot(n[0]-this.view.x,n[1]-this.view.z)<this.view.r}place(e,t,n){if(e.kind===1){let r=Math.min(e.pts.length/2-1,Math.max(0,Math.round(t/e.length*(e.pts.length/2-1))));n[0]=e.pts[r*2],n[1]=e.pts[r*2+1];return}let r=this.n.links[e.link],i=e.dir===1?r.setA+t:r.length-r.setB-t,a=r.cum,o=1;for(;o<a.length-1&&a[o]<i;)o++;let s=(i-a[o-1])/(a[o]-a[o-1]||1);n[0]=r.points[o-1][0]+(r.points[o][0]-r.points[o-1][0])*s,n[1]=r.points[o-1][1]+(r.points[o][1]-r.points[o-1][1])*s}spawn(e=!1,t=-1,n=-1,r=-1){if(!this.free.length)return-1;let i=this.random,a=t>=0?t:this.sampleLane(),o=this.n.paths[a],s=this.n.links[o.link],c=r>=0?r:0;if(r<0){let e=i();s.cls<=1&&e<.05?c=2:s.cls>=1&&s.cls<=2&&e>.965&&(c=1)}let l=Vn[c],u=c===0?l.len*(.92+i()*.2):l.len,d=n>=0?n:u+i()*Math.max(0,o.length-u);if(d<u*.5||d>o.length||!e&&this.visible(o,d))return-1;let f=this.queue(a),p=0;for(;p<f.length&&this.s[f[p]]>d;)p++;let m=p>0?f[p-1]:-1,h=p<f.length?f[p]:-1,g=m>=0?this.s[m]-this.len[m]-d:1/0,_=h>=0?d-u-this.s[h]:1/0;if(n>=0?g<.5||_<.5:g<6||_<8)return-1;let v=this.free.pop(),y=()=>.85+i()*.3;this.alive[v]=1,this.kind[v]=c,this.style[v]=Math.floor(i()*256),this.seed[v]=Math.floor(i()*4294967296),this.color[v]=Math.floor(i()*16777216),this.len[v]=u,this.v0[v]=c===2?y():l.v0*y(),this.T[v]=l.T*y(),this.a[v]=l.a*y(),this.b[v]=l.b,this.s0[v]=l.s0,this.path[v]=a,this.prev[v]=-1,this.s[v]=d;let b=Math.min(o.vmax*.8,Math.sqrt(Math.max(0,3*(g-4))));return this.v[v]=e?Math.max(0,b):0,this.acc[v]=0,this.grant[v]=0,this.hold[v]=-1,this.tail[v]=-1,this.target[v]=-1,this.next[v]=-1,this.arrived[v]=1/0,this.stopped[v]=0,this.waiting[v]=0,this.lat[v]=0,this.odo[v]=i()*100,this.trip[v]=this.options.closed?1/0:300+i()*i()*4e3,f.splice(p,0,v),this.active.add(a),this.count++,this.stats.spawned++,this.route(v),v}remove(e,t){let n=this.path[e],r=this.queues[n];r.splice(r.indexOf(e),1),r.length||this.active.delete(n);let i=this.n.paths[n],a=this.hold[e];i.kind===1?this.promised[i.to]-=this.len[e]+this.s0[e]:this.grant[e]&&a>=0&&(this.promised[this.n.paths[a].to]-=this.len[e]+this.s0[e]),a>=0&&this.occupancy[a]--,this.tail[e]>=0&&this.occupancy[this.tail[e]]--,this.hold[e]=-1,this.tail[e]=-1,this.grant[e]=0,this.alive[e]=0,this.path[e]=-1,this.free.push(e),this.count--,this.stats.removed[t]++}route(e){let t=this.n,n=t.paths[this.path[e]];if(n.kind!==0)return;let r=t.links[n.link].lanes2[n.dir===1?0:1],i=new Map;for(let e of r)for(let n of t.paths[e].next){let e=t.paths[t.paths[n].to].link,r=i.get(e);r||i.set(e,r=[]),r.push(n)}if(this.target[e]=-1,!i.size){this.next[e]=-1;return}let a=this.random,o=this.kind[e],s=this.focus,c=0,l=[];for(let[r,a]of i){let u=t.links[r],d=t.paths[a[0]],f=t.junctions[u.a===n.junction?u.b:u.a];if(f.legs.length===1&&this.options.avoidDeadEnds&&this.trip[e]>0&&i.size>1)continue;let p=(1+1.5*u.cls)*(d.turn===wn.S?3:d.turn===wn.R?1.2:1);o===2&&u.cls>=2&&(p*=.2),o===1&&u.cls===0&&(p*=.1);let m=Math.hypot(t.junctions[n.junction].x-s.x,t.junctions[n.junction].z-s.z),h=Math.hypot(f.x-s.x,f.z-s.z);m>s.r*.8&&h<m&&(p*=2.5),c+=p,l.push([r,c])}if(!l.length){this.next[e]=-1;return}let u=a()*c,d=l.find(e=>e[1]>=u)[0],f=i.get(d),p=-1,m=1/0;for(let e of f){let r=t.paths[t.paths[e].from],i=Math.abs(r.lane-n.lane)+a()*.1;i<m&&(m=i,p=e)}this.next[e]=p;let h=t.paths[p].from;h!==n.id&&(this.target[e]=h)}substep(e){let t=this.n;this.time+=e,this.stats.steps++;let n=this.time,r=this.wet,i=r?.85:this.night?1.04:1,a=r?1.3:1,o=r?.85:1,s=r?.8:1,c=t.paths,l=Array.from(this.active);for(let e of l){let r=c[e];if(r.kind!==0)continue;let i=this.queues[e][0],a=this.next[i];if(a<0)continue;let o=r.length-this.s[i];if(this.v[i]<.3&&o<4&&this.arrived[i]===1/0&&(this.arrived[i]=n),this.grant[i]){let e=t.junctions[r.junction];if(e.signal){let t=jn(e.signal,e.legs[r.leg].phase,n),a=this.v[i];(t===0||t===1&&o>a*a/(2*Wn)+1)&&this.revoke(i)}continue}if(this.clear[i]=0,this.target[i]>=0)continue;let s=this.v[i];o>Math.max(Gn,s*s/(2*Wn)+12)||this.allowed(i,r,a,o)&&(o>s*s/(2*Wn)+8?this.clear[i]=1:(this.grant[i]=1,this.hold[i]=a,this.occupancy[a]++,this.promised[c[a].to]+=this.len[i]+this.s0[i]))}for(let t of l){if(c[t].kind!==0)continue;let n=this.queues[t];if(n)for(let r=n.length-1;r>=0;r--){let i=n[r];this.target[i]>=0&&this.target[i]!==t&&this.change(i,r,a,e)}}for(let e of Array.from(this.active)){let t=c[e],n=this.queues[e];for(let e=0;e<n.length;e++){let r=n[e],l=this.v[r],u=this.kind[r]===2?Math.min(t.vmax,Hn*this.v0[r]):t.vmax*this.v0[r];u*=i;let d=this.a[r]*o,f=this.b[r]*s,p=this.T[r]*a,m=this.s0[r],h=1/0,g=0;if(e>0){let t=n[e-1];h=this.s[t]-this.len[t]-this.s[r],g=this.v[t]}else{let e=this.ahead(r,t);h=e[0],g=e[1]}let _=d*(1-(l/Math.max(u,.1))**4);if(h<1/0){let e=m+Math.max(0,l*p+l*(l-g)/(2*Math.sqrt(d*f)));_-=d*(e/Math.max(h,.05))**2}if(t.kind===0&&this.next[r]>=0){let e=c[this.next[r]].vmax*i,n=t.length-this.s[r];l>e&&n<80&&(_=Math.min(_,(e*e-l*l)/(2*Math.max(n,2))))}this.acc[r]=Math.max(-9,Math.min(d,_))}}for(let t of Array.from(this.active)){let n=this.queues[t];for(let t of n){let n=this.v[t],r=this.acc[t],i=n+r*e,a=n*e+.5*r*e*e;if(i<0&&(a=r<0?-.5*n*n/r:0,i=0),this.s[t]+=Math.max(0,a),this.v[t]=i,this.odo[t]+=Math.max(0,a),this.trip[t]!==1/0&&(this.trip[t]-=Math.max(0,a)),this.stopped[t]=i<.1?this.stopped[t]+e:0,this.lat[t]!==0){let n=Math.exp(-e*1.6);this.lat[t]*=n,Math.abs(this.lat[t])<.01&&(this.lat[t]=0)}}}let u=Array.from(this.active);for(let e=0;e<u.length&&e<1e5;e++){let t=u[e],n=this.queues[t];if(n)for(;n.length&&this.s[n[0]]>=c[t].length;){let e=n[0],r=this.advance(e,t,n);if(r===-1)break;r>=0&&this.alive[e]&&this.s[e]>=c[r].length&&this.queues[r][0]===e&&u.push(r)}}for(let e of Array.from(this.active)){let t=this.queues[e];for(let e=1;e<t.length;e++){let n=t[e-1],r=t[e],i=this.s[n]-this.len[n]-.05;this.s[r]>i&&(this.s[r]=i,this.v[r]=Math.min(this.v[r],this.v[n]),this.stats.clamps++)}}for(let e of Array.from(this.active))for(let t of this.queues[e]){let n=this.tail[t];n>=0&&this.s[t]>=Math.min(this.len[t],c[e].length-.05)&&(this.occupancy[n]--,this.tail[t]=-1)}!this.options.closed&&(this.tick+=e)>=.5&&(this.tick=0,this.balance())}aheadOut=[0,0];ahead(e,t){let n=this.aheadOut,r=this.n.paths,i=t.length-this.s[e];n[0]=1/0,n[1]=0;let a;if(t.kind===0){if(a=this.next[e],a>=0&&!this.grant[e]&&!this.clear[e]||this.target[e]>=0&&this.target[e]!==t.id)return n[0]=i+this.s0[e]-.3,n[1]=0,n;if(a<0)return n}else a=t.next[0];let o=t.kind===1?t.id:-1;for(let t=0;t<3&&a>=0&&i<160;t++){let t=r[a],s=this.queues[a];if(s&&s.length){let e=s[s.length-1];n[0]=i+this.s[e]-this.len[e],n[1]=this.v[e]}if(t.kind===1&&(o=a),t.kind===0&&o>=0){let t=i;for(let i of this.n.junctions[r[o].junction].connectors){if(i===o||r[i].to!==a)continue;let s=this.queues[i];if(s&&s.length)for(let a of s){if(a===e)continue;let o=r[i].length-this.s[a];if(o<t){let e=t-o-this.len[a];e<n[0]&&(n[0]=e,n[1]=this.v[a])}}}}if(n[0]<1/0)return n;i+=t.length,a=t.kind===1?t.next[0]:-1}return n}revoke(e){let t=this.hold[e];t>=0&&this.path[e]!==t&&(this.occupancy[t]--,this.promised[this.n.paths[t].to]-=this.len[e]+this.s0[e],this.hold[e]=-1),this.grant[e]=0}allowed(e,t,n,r){let i=this.n,a=i.paths,o=i.junctions[t.junction],s=a[n],c=o.legs[t.leg],l=o.legs[s.leg],u=this.v[e];if(o.merge)return this.room(e,s.to);if(c.cross>=0&&this.crossBusy[c.cross]>0&&!o.signal||s.turn!==wn.S&&l.cross>=0&&this.crossBusy[l.cross]>0)return!1;let d=this.time;if(o.signal){let e=jn(o.signal,c.phase,d);if(e===0||e===1&&r>u*u/(2*Wn)+1)return!1}else if(c.stop&&!(u<.6&&r<4))return!1;let f=Ln(i,o).get(n);for(let e of f)if(this.occupancy[e]>0)return!1;for(let n of f){let i=a[n].from,l=this.queues[i];if(!l||!l.length)continue;let f=l[0];if(f===e||this.next[f]!==n||!this.room(f,a[n].to))continue;let p=a[i].length-this.s[f],m=p/Math.max(this.v[f],.5);if(o.signal){if(s.turn===wn.L&&a[n].turn!==wn.L&&jn(o.signal,o.legs[a[i].leg].phase,d)===2&&m<4.5&&p<60)return!1}else{let n=o.legs[a[i].leg];if(c.stop&&!n.stop){if(m<4.5&&p<60)return!1}else if(c.stop===n.stop&&p<60){let n=this.arrived[f]<1/0?this.arrived[f]:d+m,a=this.arrived[e]<1/0?this.arrived[e]:d+r/Math.max(u,.5);if(n<a-.2||Math.abs(n-a)<=.2&&i<t.id)return!1}}}return this.room(e,s.to)}room(e,t){let n=this.queues[t];return(n&&n.length?this.s[n[n.length-1]]-this.len[n[n.length-1]]-this.s0[e]:Math.max(this.n.paths[t].length,this.len[e]+1))-this.promised[t]>=this.len[e]+.5}advance(e,t,n){let r=this.n,i=r.paths[t],a;if(i.kind===0){if(this.next[e]<0)return this.visible(i,i.length)?(this.s[e]=i.length-.01,this.v[e]=0,-1):(this.remove(e,0),-2);if(!this.grant[e])return this.s[e]=i.length-.01,this.v[e]=0,this.stats.clamps++,-1;let t=r.junctions[i.junction];t.signal&&jn(t.signal,t.legs[i.leg].phase,this.time)===0&&this.stats.redEntries++,a=this.next[e],this.grant[e]=0}else a=i.next[0],this.promised[a]-=this.len[e]+this.s0[e],this.tail[e]>=0&&this.occupancy[this.tail[e]]--,this.tail[e]=this.hold[e],this.hold[e]=-1;n.shift(),n.length||this.active.delete(t),this.s[e]-=i.length,this.prev[e]=t,this.path[e]=a;let o=this.queue(a);if(o.length){let t=o[o.length-1],n=this.s[t]-this.len[t]-.05;this.s[e]>n&&(this.s[e]=Math.max(0,n),this.v[e]=Math.min(this.v[e],this.v[t]),this.stats.clamps++)}if(o.push(e),this.active.add(a),r.paths[a].kind===0){if(this.arrived[e]=1/0,this.trip[e]<=0&&!this.visible(r.paths[a],this.s[e]))return this.remove(e,1),-2;this.route(e)}return a}change(e,t,n,r){let i=this.n,a=this.path[e],o=this.target[e],s=this.s[e],c=this.queue(o),l=0;for(;l<c.length&&this.s[c[l]]>s;)l++;let u=l>0?c[l-1]:-1,d=l<c.length?c[l]:-1,f=this.v[e];if(u>=0&&this.s[u]-this.len[u]-s<1.5+f*.4)return this.giveUp(e,a,r);if(d>=0){let t=s-this.len[e]-this.s[d],i=this.v[d],o=this.s0[d]+Math.max(0,i*this.T[d]*n+i*(i-f)/(2*Math.sqrt(this.a[d]*this.b[d])));if(t<1.5||this.a[d]*(1-(o/Math.max(t,.1))**2)<-3)return this.giveUp(e,a,r)}let p=this.queues[a];p.splice(t,1),p.length||this.active.delete(a),this.grant[e]&&this.revoke(e),c.splice(l,0,e),this.active.add(o),this.lat[e]+=i.paths[a].offset-i.paths[o].offset,this.path[e]=o,this.target[e]=-1,this.waiting[e]=0}giveUp(e,t,n){let r=this.n.paths[t];r.length-this.s[e]<6&&this.v[e]<.3&&(this.waiting[e]+=n,this.waiting[e]>8&&r.next.length&&(this.next[e]=r.next[Math.floor(this.random()*r.next.length)],this.target[e]=-1,this.waiting[e]=0))}balance(){let e=this.goal();if(this.count<e){let t=Math.min(e-this.count,2+Math.ceil((e-this.count)*.08));for(let n=0;n<t*3&&this.count<e;n++)this.spawn(!1)}let t=this.focus,n=this.count>e*1.08,r=Math.min(this.cap,64);for(let e=0;e<r;e++){let e=this.cursor=(this.cursor+1)%this.cap;if(!this.alive[e]||this.path[e]<0)continue;let r=this.n.paths[this.path[e]];if(r.kind!==0||this.hold[e]>=0||this.tail[e]>=0)continue;let i=this.pt;if(this.place(r,this.s[e],i),this.view.r>0&&Math.hypot(i[0]-this.view.x,i[1]-this.view.z)<this.view.r)continue;let a=Math.hypot(i[0]-t.x,i[1]-t.z);this.stopped[e]>120?this.remove(e,3):(a>t.r*2.6||n&&a>t.r)&&this.remove(e,2)}}},qn=(e,t,n)=>Math.exp(-.5*((e-t)/n)**2),Jn=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function Yn(e,t){e=(e%1440+1440)%1440;let n=e/60;if(t)return Math.min(1,.07+.42*Jn(8,12,n)*(1-Jn(21,24.5,n))+.16*qn(n,14,2.2)+.08*qn(n,20,1.5));let r=Jn(5.2,7.5,n)*(1-Jn(20,23.8,n));return Math.min(1,.08+.4*r+.55*qn(n,8.1,.85)+.6*qn(n,17.5,1.05)+.1*qn(n,12.4,1))}function Xn(e,t){e=(e%1440+1440)%1440;let n=e/60;if(t)return Math.min(1,.04+.55*Jn(9,12,n)*(1-Jn(20,23.5,n))+.35*qn(n,14,2.5)+.2*qn(n,20.5,1.4));let r=Jn(6.5,8.5,n)*(1-Jn(21,24,n));return Math.min(1,.03+.32*r+.4*qn(n,8.3,.7)+.6*qn(n,12.5,.9)+.45*qn(n,17.7,.9)+.25*qn(n,20,1.3))}function Zn(e,t,n){let r=(t%1440+1440)%1440/60;switch(e){case`cafe`:return Math.max(qn(r,8.3,1.3),.5*qn(r,15,1.5),n?.8*qn(r,11,2):0);case`restaurant`:return Math.max(.75*qn(r,12.5,1),qn(r,19.5,1.4));case`bar`:return Math.max(qn(r,21.5,1.8),r<2?.7:0);case`park`:return n?Jn(9,11,r)*(1-Jn(18,21,r)):Math.max(.5*qn(r,12.5,1),.45*qn(r,18.5,1.3));case`grocery`:return Math.max(.4*qn(r,11,2),qn(r,18,1.5));case`gym`:return Math.max(.8*qn(r,7,1),qn(r,18,1.2));case`school`:return n?0:Math.max(qn(r,8,.5),.8*qn(r,15.2,.5));case`library`:return Jn(9.5,10.5,r)*(1-Jn(18,20,r))*.6;case`transit`:return n?.5*Jn(9,11,r)*(1-Jn(21,23,r)):Math.max(qn(r,8.1,.8),qn(r,17.6,1));default:return .4*Jn(9,10,r)*(1-Jn(18,19,r))}}var U={wheelR:.34,wheelbase:1.02,crank:[0,.29,-.06],pedal:.17,seat:[0,.96,-.3],bars:[.22,1.02,.4]},W={none:0,head:1,tail:2,brake:3,left:4,right:5,marker:6,night:7,sigX:8,sigY:9,sigZ:10,sigW:11},G={pelvis:0,spine:1,chest:2,neck:3,head:4,thighL:5,shinL:6,footL:7,toeL:8,thighR:9,shinR:10,footR:11,toeR:12,armL:13,foreL:14,handL:15,armR:16,foreR:17,handR:18},Qn=[-1,0,1,2,3,0,5,6,7,0,9,10,11,2,13,14,2,16,17],$n=[[.09,.915,0],[.092,.495,.008],[.094,.085,-.018],[.096,.024,.122],[.178,1.4,-.03],[.2346,1.1203,-.045],[.2852,.872,-.026]],er=.2,tr=e=>[-e[0],e[1],e[2]],nr=[[0,.95,0],[0,1.07,-.012],[0,1.26,-.022],[0,1.455,-.03],[0,1.56,-.012],$n[0],$n[1],$n[2],$n[3],tr($n[0]),tr($n[1]),tr($n[2]),tr($n[3]),$n[4],$n[5],$n[6],tr($n[4]),tr($n[5]),tr($n[6])],rr=(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),ir=rr($n[0],$n[1]),ar=rr($n[1],$n[2]);rr($n[4],$n[5]),rr($n[5],$n[6]);var or=-.07,sr=$n[3][2],cr=1.73,lr=1.42,ur=(e,t)=>(e>>>t&1023)/1023;function dr(e){let t=Math.imul((e^668265261)>>>0,374761393)>>>0,n=Math.imul((t^t>>>15)>>>0,739982445)>>>0,r=(t&1)==1,i=r?.82+.18*ur(n,0):.15*ur(n,0)**2,a=(ur(t,1)+ur(t,11)+ur(n,10)-1.5)*2,o=(r?1.63:1.76)+a*.068,s=ur(n,20),c=s<.72?s*.55:.4+(s-.72)*2.1,l=ur(t,21),u=Math.max(-1,Math.min(1,(l-.5)*.9+c*.2));return{fem:i,scale:Math.max(.84,Math.min(1.13,o/cr)),mass:u,age:Math.min(1,c)}}var fr=()=>new Float64Array(9);function pr(e,t,n,r,i,a,o,s,c,l){return e[0]=t,e[1]=n,e[2]=r,e[3]=i,e[4]=a,e[5]=o,e[6]=s,e[7]=c,e[8]=l,e}var mr=(e,t)=>pr(t,1,0,0,0,Math.cos(e),-Math.sin(e),0,Math.sin(e),Math.cos(e)),hr=(e,t)=>pr(t,Math.cos(e),0,Math.sin(e),0,1,0,-Math.sin(e),0,Math.cos(e)),gr=(e,t)=>pr(t,Math.cos(e),-Math.sin(e),0,Math.sin(e),Math.cos(e),0,0,0,1);function _r(e,t,n){let r=vr;for(let n=0;n<3;n++)for(let i=0;i<3;i++)r[n*3+i]=e[n*3]*t[i]+e[n*3+1]*t[3+i]+e[n*3+2]*t[6+i];return n.set(r),n}var vr=fr();function yr(e,t,n,r,i,a=`xyz`){i.set(e);for(let e of a){let a=e===`x`?t:e===`y`?n:r;a&&_r(i,e===`x`?mr(a,br):e===`y`?hr(a,br):gr(a,br),i)}return i}var br=fr(),xr=e=>{let t=Math.hypot(e[0],e[1],e[2])||1;return[e[0]/t,e[1]/t,e[2]/t]},Sr=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],Cr=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],wr=(e,t,n,r)=>pr(r,e[0],t[0],n[0],e[1],t[1],n[1],e[2],t[2],n[2]);function Tr(e,t,n){let r=xr(e),i=[t[0]-r[0]*Cr(t,r),t[1]-r[1]*Cr(t,r),t[2]-r[2]*Cr(t,r)];return Math.hypot(i[0],i[1],i[2])<1e-6&&(i=[0,0,1]),i=xr(i),wr(Sr(r,i),r,i,n)}var Er=nr.map((e,t)=>{let n=t===G.handL||t===G.handR?t-1:t,r=Qn.indexOf(n),i=fr();if(r<0||t===G.footL||t===G.footR||t<=G.head)return pr(i,1,0,0,0,1,0,0,0,1);let a=nr[r],o=nr[n];return Tr([o[0]-a[0],o[1]-a[1],o[2]-a[2]],[0,0,1],i)}),Dr=Er,Or=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},kr=e=>e-Math.floor(e),Ar=Math.PI*2,jr=.6,Mr=.1,Nr=.3,Pr=.3,Fr=.8;function Ir(e,t,n){let r=nr[G.footL][1],i=nr[G.footL][2]-e,a=Math.cos(-t),o=Math.sin(-t);return n.y=r*a-i*o,n.z=e+r*o+i*a,n}var Lr={y:0,z:0},Rr=e=>e*e*(3-2*e);function zr(e,t,n,r){let i=.2*t,a=e=>i-t*e;if(e<jr){if(e<Mr){let t=Pr*(1-Rr(e/Mr));Ir(or,t,Lr);let n=a(e);Object.assign(r,{y:Lr.y,z:n-or+Lr.z,pitch:t,toe:t,contact:n})}else if(e<Nr){let t=a(e);Object.assign(r,{y:nr[G.footL][1],z:t-or+nr[G.footL][2],pitch:0,toe:0,contact:t})}else{let t=-.8*((e-Nr)/.3)**1.6;Ir(sr,t,Lr);let n=a(e)-or+sr;Object.assign(r,{y:Lr.y,z:n-sr+Lr.z,pitch:t,toe:0,contact:n})}return r}let o=(e-jr)/.4,s=zr(.599999999,t,n,Br),c=zr(0,t,n,Vr),l=s.y,u=s.z,d=c.y,f=c.z,p=2*o**3-3*o*o+1,m=o**3-2*o*o+o,h=-2*o**3+3*o*o,g=o**3-o*o,_=-t*.4,v=p*u+m*_*.35+h*f+g*_*.3,y=l+(d-l)*Rr(o)+n*Math.sin(Math.PI*Math.min(1,o**.85))**1.3,b=-.8+1.1*Or(0,.92,o),x=b+Fr*(1-Or(0,.35,o));return Object.assign(r,{y,z:v,pitch:b,toe:x,contact:NaN})}var Br={y:0,z:0,pitch:0,toe:0,contact:0},Vr={y:0,z:0,pitch:0,toe:0,contact:0},Hr=class{R=new Float64Array(171);p=new Float64Array(57);feet=[{y:0,z:0,pitch:0,toe:0,contact:0},{y:0,z:0,pitch:0,toe:0,contact:0}];a=fr();b=fr();c=fr();rot(e){return this.R.subarray(e*9,e*9+9)}point(e,t,n,r,i=[0,0,0]){let a=this.rot(e),o=nr[e],s=t-o[0],c=n-o[1],l=r-o[2];return i[0]=this.p[e*3]+a[0]*s+a[1]*c+a[2]*l,i[1]=this.p[e*3+1]+a[3]*s+a[4]*c+a[5]*l,i[2]=this.p[e*3+2]+a[6]*s+a[7]*c+a[8]*l,i}skin(e,t=0){for(let n=0;n<19;n++){let r=this.rot(n),i=nr[n],a=t+n*12;for(let t=0;t<3;t++)e[a+t*4]=r[t*3],e[a+t*4+1]=r[t*3+1],e[a+t*4+2]=r[t*3+2],e[a+t*4+3]=this.p[n*3+t]-(r[t*3]*i[0]+r[t*3+1]*i[1]+r[t*3+2]*i[2])}return e}setRot(e,t){this.R.set(t,e*9)}place(e){let t=Qn[e],n=nr[e],r=this.point(t,n[0],n[1],n[2]);this.p.set(r,e*3)}torso(e,t,n,r,i,a){let o=nr[G.pelvis];this.p.set([o[0]+e[0],o[1]+e[1],o[2]+e[2]],0),this.setRot(G.pelvis,yr(pr(this.a,1,0,0,0,1,0,0,0,1),t[0],t[1],t[2],this.b,`yxz`));let s=[[G.spine,n],[G.chest,r],[G.neck,i],[G.head,a]];for(let[e,t]of s)this.place(e),this.setRot(e,yr(this.rot(Qn[e]),t[0],t[1],t[2],this.b,`yxz`))}ik(e,t,n,r){let i=e+1,a=e+2,o=rr(nr[e],nr[i]),s=rr(nr[i],nr[a]),c=[this.p[e*3],this.p[e*3+1],this.p[e*3+2]],l=[t[0]-c[0],t[1]-c[1],t[2]-c[2]],u=Math.hypot(l[0],l[1],l[2]),d=Math.min(Math.max(u,Math.abs(o-s)+1e-4),o+s-1e-4),f=xr(l),p=(o*o+d*d-s*s)/(2*o*d),m=Math.sqrt(Math.max(0,1-p*p)),h=[n[0]-f[0]*Cr(n,f),n[1]-f[1]*Cr(n,f),n[2]-f[2]*Cr(n,f)];h=xr(h);let g=[c[0]+o*(p*f[0]+m*h[0]),c[1]+o*(p*f[1]+m*h[1]),c[2]+o*(p*f[2]+m*h[2])],_=[c[0]+d*f[0],c[1]+d*f[1],c[2]+d*f[2]];return this.setRot(e,(e=>_r(Tr([c[0]-g[0],c[1]-g[1],c[2]-g[2]],r,this.c),Wr(Er[e],this.a),this.b))(e)),this.p.set(g,i*3),_r(Tr([g[0]-_[0],g[1]-_[1],g[2]-_[2]],r,this.c),Wr(Er[i],this.a),this.b),this.setRot(i,this.b),this.p.set(_,a*3),Math.abs(u-d)}foot(e,t,n,r){let i=e?G.footR:G.footL;this.setRot(i,yr(pr(this.a,1,0,0,0,1,0,0,0,1),-n,t,0,this.b,`yxz`)),this.place(i+1),this.setRot(i+1,yr(pr(this.a,1,0,0,0,1,0,0,0,1),-r,t,0,this.b,`yxz`))}arm(e,t,n,r,i=0,a=0){let o=e?G.armR:G.armL,s=e?-1:1;this.place(o),yr(this.rot(G.chest),-t,0,s*n,this.b,`zxy`),this.setRot(o,_r(this.b,gr(-s*er,this.c),this.b)),this.place(o+1),this.setRot(o+1,yr(this.rot(o),-r,s*i,0,this.b,`xyz`)),this.place(o+2),this.setRot(o+2,yr(this.rot(o+1),a,0,0,this.b))}reach(e,t,n,r){let i=e?G.armR:G.armL,a=e?-1:1;this.place(i);let o=xr(n),s=[t[0]-o[0]*.075,t[1]-o[1]*.075,t[2]-o[2]*.075];this.ik(i,s,[a*.35,-.1,-1],[-a*.35,.1,1]),this.setRot(i+2,_r(Tr([-n[0],-n[1],-n[2]],r,this.c),Wr(Er[i+2],this.a),this.b))}height(e,t,n,r,i){let a=nr[G.pelvis],o=(ir+ar)*.994,s=.012,c=Math.exp(-i/s);for(let i=0;i<2;i++){let l=nr[i?G.thighR:G.thighL],u=n[0]*(l[0]-a[0])+n[1]*(l[1]-a[1])+n[2]*(l[2]-a[2]),d=n[3]*(l[0]-a[0])+n[4]*(l[1]-a[1])+n[5]*(l[2]-a[2]),f=n[6]*(l[0]-a[0])+n[7]*(l[1]-a[1])+n[8]*(l[2]-a[2]),p=r[i],m=p[0]-e-a[0]-u,h=p[2]-t-a[2]-f,g=p[1]-a[1]-d+Math.sqrt(Math.max(0,o*o-m*m-h*h));c+=Math.exp(-g/s)}return-.012*Math.log(c)}pose(e){let t=e.ground??Ur,n=e.hold??`none`;return e.kind===`walk`||e.kind===`board`?this.walk(e,t,n):e.kind===`sit`?this.sit(e,n):e.kind===`ride`?this.ride(e):this.stand(e,t,e.kind===`wait`&&n===`none`?`phone`:n),this}walk(e,t,n){let r=e.kind===`board`,i=(e.stride??1.42)*(r?.55:1),a=r?.55:Math.min(1.15,Math.max(.35,e.speed/1.35)),o=r?.21:.06+.025*a,s=kr(e.phase/Ar),c=kr(s+.5),l=this.feet;zr(s,i,o,l[0]),zr(c,i,o,l[1]);let u=[.078,-.078],d=[],f=[];for(let e=0;e<2;e++){let n=l[e],r=Number.isNaN(n.contact)?n.z:n.contact,i=t(u[e],r);f.push(Math.atan((t(u[e],r+.12)-t(u[e],r-.12))/.24)),d.push([u[e],n.y+i,n.z])}let p=Math.cos(Ar*s),m=.055*a*Math.sin(Ar*(s-.05)),h=.022*Math.sin(Ar*(s-.05)),g=-.075*a*p,_=.06+.02*a+(r?.06:0),v=yr(pr(this.a,1,0,0,0,1,0,0,0,1),_,g,m,this.c,`yxz`),y=(t(u[0],0)+t(u[1],0))/2,b=this.height(h,0,v,d,y+.004),x=.01+.03*a-_*.75,S=n===`phone`;this.torso([h,b,0],[_,g,m],[x,.06*a*p,-m*.6],[.02,.09*a*p,-m*.35],[S?.25:-.02,-.04*a*p,0],[S?.32:.05-_*.5,-.04*a*p,0]);for(let e=0;e<2;e++){let t=e?G.thighR:G.thighL;this.place(t);let n=e?-.08:.08;this.ik(t,d[e],[Math.sin(n),0,Math.cos(n)],[Math.sin(n),0,Math.cos(n)]);let r=!Number.isNaN(l[e].contact);this.foot(e,n,l[e].pitch+(r?f[e]:f[e]*.5),l[e].toe+(r?f[e]:0))}let C=e=>.3*a*Math.cos(Ar*(e-.04))-.03;for(let t=0;t<2;t++){let r=C(t?s:c);t===1&&n!==`none`?this.hold(n,e.time,.012*Math.sin(Ar*s*2)):this.arm(t,r,.07+.02*a,.22+.55*Math.max(0,r)+.08*a,.25)}}hold(e,t,n){e===`umbrella`?this.reach(1,[-.12,1.13+n,.2],[.35,0,1],[.12,1,-.18]):e===`phone`?this.reach(1,[-.06,1.2+n,.27],[.35,.3,.88],[-.9,.26,.27]):e===`coffee`&&this.reach(1,[-.19,1.02+n+.01*Math.sin(Ar*t/6),.17],[.3,0,1],[0,1,0])}stand(e,t,n){let r=e.time+e.phase*3.7,i=Math.sin(Ar*r/12),a=Math.sin(Ar*3*r/12),o=[.105,-.105],s=[.02,-.015],c=[0,1].map(e=>[o[e],nr[G.footL][1]+t(o[e],s[e]),s[e]]),l=.045*i,u=yr(pr(this.a,1,0,0,0,1,0,0,0,1),.05,.04*i,l,this.c,`yxz`),d=this.height(.032*i,0,u,c,(t(o[0],0)+t(o[1],0))/2-.004),f=n===`phone`,p=f?Or(.55,.9,Math.sin(Ar*2*r/12)*.5+Math.sin(Ar*5*r/12)*.5):0,m=.38*Math.sin(Ar*2*r/12)*Math.sin(Ar*r/12+e.phase);this.torso([.032*i,d,0],[.05,.04*i,l],[-.025+.008*a,-.03*i,-l*.7],[.012*a,-.02*i,-l*.4],[f?.3*(1-p):0,0,0],[f?.35*(1-p)-.04:-.02,f?.3*p*Math.sin(r*.4):m,0]);for(let e=0;e<2;e++){let n=e?G.thighR:G.thighL;this.place(n);let r=e?-.15:.15;this.ik(n,c[e],[Math.sin(r),0,Math.cos(r)],[Math.sin(r),0,Math.cos(r)]);let i=Math.atan((t(o[e],s[e]+.12)-t(o[e],s[e]-.06))/.18);this.foot(e,r,i,i)}this.arm(0,.03+.01*a,.08+.01*i,.18,.35),n===`none`?this.arm(1,.03+.01*a,.08-.01*i,.18,.35):this.hold(n,e.time,.004*a)}sit(e,t){let n=e.time+e.phase*3.7,r=Math.sin(Ar*3*n/12),i=[0,.53-nr[G.thighL][1],-.26];this.torso(i,[-.12,0,0],[.08+.01*r,0,0],[.04,0,0],[.03,0,0],[.02,.3*Math.sin(Ar*2*n/12)*Math.sin(Ar*n/12+e.phase),0]);for(let e=0;e<2;e++){let t=e?G.thighR:G.thighL;this.place(t);let n=e?-1:1;this.ik(t,[n*.12,nr[G.footL][1],.17],[n*.15,.2,1],[n*.15,.2,1]),this.foot(e,n*.12,0,0)}this.reach(0,[.15,.6,.02],[0,-.3,1],[0,1,.2]),t===`none`?this.reach(1,[-.15,.6,.02],[0,-.3,1],[0,1,.2]):this.hold(t,e.time,0)}ride(e){let t=nr[G.thighL],n=[0,U.seat[1]+.045-t[1],U.seat[2]+.02];this.torso(n,[.08,0,0],[.32,0,0],[.22,0,0],[-.25,0,0],[-.25,0,0]);for(let t=0;t<2;t++){let n=e.phase+(t?Math.PI:0),r=U.crank[1]+U.pedal*Math.cos(n),i=U.crank[2]+U.pedal*Math.sin(n),a=-.18+.14*Math.cos(n),o=-nr[G.footL][1]+nr[G.toeL][1]-.02,s=sr-nr[G.footL][2],c=o*Math.cos(-a)-s*Math.sin(-a),l=o*Math.sin(-a)+s*Math.cos(-a),u=t?G.thighR:G.thighL,d=t?-1:1;this.place(u),this.ik(u,[d*.11,r-c,i-l],[d*.1,0,1],[d*.1,0,1]),this.foot(t,0,a,a),this.reach(t,[d*U.bars[0],U.bars[1],U.bars[2]],[0,-.5,1],[-d,.1,0])}}},Ur=()=>0;function Wr(e,t){return pr(t,e[0],e[3],e[6],e[1],e[4],e[7],e[2],e[5],e[8])}var Gr=function(e){return e[e.Walk=0]=`Walk`,e[e.Wait=1]=`Wait`,e[e.Turn=2]=`Turn`,e[e.Idle=3]=`Idle`,e}({}),Kr=[.55,.9,1.3,0,.9,0],qr=class{n;cap;count=0;time=0;minute=720;weekend=!1;wet=!1;demand=1;focus={x:0,z:0,r:260};view={x:0,z:0,r:0};stats={spawned:0,removed:0};alive;mode;walk;dir;u;speed;side;phase;stride;timer;trip;look;umbrella;fx;fz;tx;tz;next;x;z;lift;heading;random;pois;poiXY;cand=[];weights=new Float64Array;total=0;key=``;tick=0;pt=[0,0,0,0];traffic=null;constructor(e,t){this.n=e;let r=this.cap=t.capacity;this.random=n(t.seed??3),this.pois=t.pois??[],this.poiXY=t.poiXY??[],this.alive=new Uint8Array(r),this.mode=new Uint8Array(r),this.walk=new Int32Array(r).fill(-1),this.dir=new Int8Array(r),this.u=new Float64Array(r),this.speed=new Float32Array(r),this.side=new Float32Array(r),this.phase=new Float64Array(r),this.stride=new Float32Array(r),this.timer=new Float64Array(r),this.trip=new Float64Array(r),this.look=new Uint32Array(r),this.umbrella=new Uint8Array(r),this.fx=new Float64Array(r),this.fz=new Float64Array(r),this.tx=new Float64Array(r),this.tz=new Float64Array(r),this.next=new Int32Array(r).fill(-1),this.x=new Float64Array(r),this.z=new Float64Array(r),this.lift=new Float32Array(r),this.heading=new Float64Array(r)}goal(){return this.reweigh(),Math.min(this.cap,Math.round(this.total*this.demand*(this.wet?.55:1)))}reweigh(){let e=this.focus,t=Math.round(e.x/25)+`:`+Math.round(e.z/25)+`:`+Math.round(e.r/20)+`:`+Math.round(this.minute/20)+this.weekend;if(t===this.key)return;this.key=t;let n=this.n;this.cand.length=0;let r=[],i=0;for(let t of n.walks){if(t.kind===1)continue;let a=(t.ax+t.bx)/2,o=(t.az+t.bz)/2;if(Math.hypot(a-e.x,o-e.z)>e.r)continue;let s=Kr[n.links[t.link].cls];for(let e=0;e<this.poiXY.length;e++){let t=Math.hypot(this.poiXY[e][0]-a,this.poiXY[e][1]-o);t<90&&(s+=1.6*Zn(this.pois[e].k,this.minute,this.weekend)*(1-t/90))}i+=t.length*.045*s,this.cand.push(t.id),r.push(i)}this.weights=Float64Array.from(r),this.total=i}setFocus(e,t,n){this.focus.x=e,this.focus.z=t,this.focus.r=n}setView(e,t,n){this.view.x=e,this.view.z=t,this.view.r=n}fill(){let e=this.goal();for(let t=0;t<e*3&&this.count<e;t++)this.spawn(!0)}pick(){let e=this.random()*this.total,t=this.weights,n=0,r=t.length-1;for(;n<r;){let i=n+r>>1;t[i]<e?n=i+1:r=i}return this.cand[n]}spawn(e){if(!this.cand.length)return-1;let t=-1;for(let e=0;e<this.cap;e++)if(!this.alive[e]){t=e;break}if(t<0)return-1;let n=this.random,r=this.n.walks[this.pick()];if(this.walk[t]=r.id,this.dir[t]=n()<.5?1:-1,this.u[t]=n()*r.length,this.place(t),!e&&this.view.r>0&&Math.hypot(this.x[t]-this.view.x,this.z[t]-this.view.z)<this.view.r)return this.walk[t]=-1,-1;this.alive[t]=1,this.count++,this.stats.spawned++;let i=Math.floor(n()*4294967296),a=dr(i);return this.look[t]=i,this.speed[t]=(1.15+n()*.35)*(1-.35*Math.max(0,a.age-.6)),this.side[t]=.15+n()*.75,this.stride[t]=lr*a.scale,this.phase[t]=n()*Math.PI*2,this.trip[t]=80+n()*600,this.umbrella[t]=this.wet&&n()<.7?1:0,this.mode[t]=n()<.12?3:0,this.timer[t]=10+n()*70,this.next[t]=-1,this.place(t),t}remove(e){this.mode[e]===0&&this.walk[e]>=0&&this.n.walks[this.walk[e]].kind===1&&this.traffic&&this.traffic.crossBusy[this.walk[e]]--,this.alive[e]=0,this.walk[e]=-1,this.count--,this.stats.removed++}endCorner(e,t){return t===1?e.cb:e.ca}step(e){this.time+=e;let t=this.n,n=this.random;for(let r=0;r<this.cap;r++){if(!this.alive[r])continue;let i=this.mode[r];if(i===3){this.timer[r]-=e,this.timer[r]<=0&&(this.mode[r]=0);continue}if(i===1){this.mayCross(this.next[r])&&this.begin(r,this.next[r]);continue}let a=this.speed[r]*(this.wet?1.08:1)*e;if(this.phase[r]+=a/this.stride[r]*Math.PI*2,this.trip[r]-=a,i===2){let e=Math.hypot(this.tx[r]-this.fx[r],this.tz[r]-this.fz[r]);this.u[r]+=a,this.u[r]>=e?this.begin(r,this.next[r]):this.place(r);continue}let o=t.walks[this.walk[r]];if(this.u[r]+=a,this.u[r]<o.length){this.place(r);continue}o.kind===1&&this.traffic&&this.traffic.crossBusy[o.id]--;let s=this.endCorner(o,this.dir[r]);if(s<0||this.trip[r]<=0&&!this.seen(r)){this.remove(r);continue}let c=t.corners[s],l=this.dir[r]===1?o.bx:o.ax,u=this.dir[r]===1?o.bz:o.az,d=this.dir[r]===1?o.bx-o.ax:o.ax-o.bx,f=this.dir[r]===1?o.bz-o.az:o.az-o.bz,p=0,m=[];for(let e of c.walks){if(e===o.id&&c.walks.length>1)continue;let n=t.walks[e],r=Math.hypot(n.ax-c.x,n.az-c.z)<=Math.hypot(n.bx-c.x,n.bz-c.z),i=r?n.bx-n.ax:n.ax-n.bx,a=r?n.bz-n.az:n.az-n.bz,s=(i*d+a*f)/(Math.hypot(i,a)*Math.hypot(d,f)||1),l=(n.kind===1?.7:1)*(.25+Math.max(0,s)*1.5);p+=l,m.push([e,p])}let h=n()*p,g=m.find(e=>e[1]>=h)?.[0]??o.id,_=t.walks[g],v=Math.hypot(_.ax-c.x,_.az-c.z)<=Math.hypot(_.bx-c.x,_.bz-c.z);this.fx[r]=l,this.fz[r]=u,this.tx[r]=v?_.ax:_.bx,this.tz[r]=v?_.az:_.bz,this.next[r]=g*2+ +!!v,this.u[r]=0,this.mode[r]=2,this.place(r)}(this.tick+=e)>=.5&&(this.tick=0,this.balance())}seen(e){return this.view.r>0&&Math.hypot(this.x[e]-this.view.x,this.z[e]-this.view.z)<this.view.r}mayCross(e){let t=this.n.walks[e>>1];if(t.kind!==1)return!0;let n=this.n.junctions[t.junction],r=n.legs[t.side];return n.signal?jn(n.signal,r.phase,this.time)===0&&Mn(n.signal,1-r.phase,this.time)>t.length/1.2+2:!this.traffic||this.traffic.clear(n.id,t.side)}begin(e,t){let n=this.n.walks[t>>1];n.kind===1&&!this.mayCross(t)?(this.mode[e]=1,this.next[e]=t,this.place(e)):(n.kind===1&&this.traffic&&this.traffic.crossBusy[n.id]++,this.walk[e]=n.id,this.dir[e]=t&1?1:-1,this.u[e]=0,this.mode[e]=0,this.place(e))}place(e){let t=this.n,n=this.pt,r=this.mode[e];if(r===2||r===1){let t=Math.hypot(this.tx[e]-this.fx[e],this.tz[e]-this.fz[e])||1,n=r===1?1:Math.min(1,this.u[e]/t),i=r===1?((this.look[e]&255)/255-.5)*1.6:0,a=(this.tx[e]-this.fx[e])/t,o=(this.tz[e]-this.fz[e])/t;this.x[e]=this.fx[e]+(this.tx[e]-this.fx[e])*n-o*i-(r===1?a*(.6+(this.look[e]>>8&255)/255):0),this.z[e]=this.fz[e]+(this.tz[e]-this.fz[e])*n+a*i-(r===1?o*(.6+(this.look[e]>>8&255)/255):0),(r===2||t>.2)&&(this.heading[e]=Math.atan2(a,o)),this.lift[e]=Sn;return}let i=t.walks[this.walk[e]],a=this.dir[e];if(i.kind===1){let t=Math.min(1,this.u[e]/(i.length||1)),n=a===1?t:1-t,r=(i.bx-i.ax)/(i.length||1),o=(i.bz-i.az)/(i.length||1),s=this.side[e]*1.2*a;this.x[e]=i.ax+(i.bx-i.ax)*n-o*s,this.z[e]=i.az+(i.bz-i.az)*n+r*s,this.heading[e]=Math.atan2(r*a,o*a);let c=Math.min(t,1-t)*(i.length||1);this.lift[e]=Sn*Math.max(0,1-c/1.6);return}On(t.links[i.link],a===1?i.from+this.u[e]:i.to-this.u[e],n);let o=i.lateral+(i.kind===2?.6:.95)*this.side[e]*a,s=n[2]*a,c=n[3]*a;this.x[e]=n[0]-n[3]*o,this.z[e]=n[1]+n[2]*o,this.heading[e]=Math.atan2(s,c),this.lift[e]=i.kind===0?Sn:0}balance(){let e=this.goal();if(this.count<e){let t=Math.min(e-this.count,2+Math.ceil((e-this.count)*.1));for(let n=0;n<t*2&&this.count<e;n++)this.spawn(!1)}let t=this.focus,n=this.count>e*1.1;for(let e=0;e<this.cap;e++){if(!this.alive[e]||this.seen(e))continue;let r=Math.hypot(this.x[e]-t.x,this.z[e]-t.z);(r>t.r*1.15||n&&r>t.r*.7&&this.mode[e]!==1)&&this.remove(e)}}};function Jr(e,t=!1){let n=e[0].index!==null,r=new Set(Object.keys(e[0].attributes)),i=new Set(Object.keys(e[0].morphAttributes)),a={},o={},s=e[0].morphTargetsRelative,c=new Me;c.morphTargetsRelative=s;let l=0;for(let u=0;u<e.length;++u){let d=e[u],f=0,p=0;if(n!==(d.index!==null))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`),null;for(let e in d.attributes){if(!r.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure "`+e+`" attribute exists among all geometries, or in none of them.`),null;a[e]===void 0&&(a[e]=[]),a[e].push(d.attributes[e]),f++}if(f!==r.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of attributes.`),null;if(s!==d.morphTargetsRelative)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. .morphTargetsRelative must be consistent throughout all geometries.`),null;for(let t in d.morphAttributes){if(!i.has(t))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`.  .morphAttributes must be consistent throughout all geometries.`),null;if(d.morphAttributes[t].length!==e[0].morphAttributes[t].length)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have the same number of morph targets for the "`+t+`" morph attribute.`),null;o[t]===void 0&&(o[t]=[]),o[t].push(d.morphAttributes[t]),p++}if(p!==i.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of morph attributes.`),null;if(t){let e;if(n)e=d.index.count;else if(d.attributes.position!==void 0)e=d.attributes.position.count;else return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. The geometry must have either an index or a position attribute`),null;c.addGroup(l,e,u),l+=e}}if(n){let t=0,n=[];for(let r=0;r<e.length;++r){let i=e[r].index;for(let e=0;e<i.count;++e)n.push(i.getX(e)+t);t+=e[r].attributes.position.count}c.setIndex(n)}for(let e in a){let t=Yr(a[e]);if(!t)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` attribute.`),null;c.setAttribute(e,t)}for(let e in o){let t=o[e][0].length;if(t!==0){c.morphAttributes=c.morphAttributes||{},c.morphAttributes[e]=[];for(let n=0;n<t;++n){let t=[];for(let r=0;r<o[e].length;++r)t.push(o[e][r][n]);let r=Yr(t);if(!r)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` morphAttribute.`),null;c.morphAttributes[e].push(r)}}}return c}function Yr(e){let t,n,r,i=-1,a=0;for(let o=0;o<e.length;++o){let s=e[o];if(t===void 0&&(t=s.array.constructor),t!==s.array.constructor)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`),null;if(n===void 0&&(n=s.itemSize),n!==s.itemSize)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`),null;if(r===void 0&&(r=s.normalized),r!==s.normalized)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`),null;if(i===-1&&(i=s.gpuType),i!==s.gpuType)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`),null;a+=s.count*n}let o=new t(a),s=new Oe(o,n,r),c=0;for(let t=0;t<e.length;++t){let r=e[t];if(r.isInterleavedBufferAttribute){let e=c/n;for(let t=0,i=r.count;t<i;t++)for(let i=0;i<n;i++){let n=r.getComponent(t,i);s.setComponent(t+e,i,n)}}else o.set(r.array,c);c+=r.count*n}return i!==void 0&&(s.gpuType=i),s}var Xr=new z;function Zr(e,t,n,r,i,a){let o=2*Math.PI*i/4,s=Math.max(a-2*i,0),c=Math.PI/4;Xr.copy(t),Xr[r]=0,Xr.normalize();let l=.5*o/(o+s),u=1-Xr.angleTo(e)/c;return Math.sign(Xr[n])===1?u*l:s/(o+s)+l+l*(1-u)}var Qr=class e extends de{constructor(e=1,t=1,n=1,r=2,i=.1){let a=r*2+1;if(i=Math.min(e/2,t/2,n/2,i),super(1,1,1,a,a,a),this.type=`RoundedBoxGeometry`,this.parameters={width:e,height:t,depth:n,segments:r,radius:i},a===1)return;let o=this.toNonIndexed();this.index=null,this.attributes.position=o.attributes.position,this.attributes.normal=o.attributes.normal,this.attributes.uv=o.attributes.uv;let s=new z,c=new z,l=new z(e,t,n).divideScalar(2).subScalar(i),u=this.attributes.position.array,d=this.attributes.normal.array,f=this.attributes.uv.array,p=u.length/6,m=new z,h=.5/a;for(let r=0,a=0;r<u.length;r+=3,a+=2)switch(s.fromArray(u,r),c.copy(s),c.x-=Math.sign(c.x)*h,c.y-=Math.sign(c.y)*h,c.z-=Math.sign(c.z)*h,c.normalize(),u[r+0]=l.x*Math.sign(s.x)+c.x*i,u[r+1]=l.y*Math.sign(s.y)+c.y*i,u[r+2]=l.z*Math.sign(s.z)+c.z*i,d[r+0]=c.x,d[r+1]=c.y,d[r+2]=c.z,Math.floor(r/p)){case 0:m.set(1,0,0),f[a+0]=Zr(m,c,`z`,`y`,i,n),f[a+1]=1-Zr(m,c,`y`,`z`,i,t);break;case 1:m.set(-1,0,0),f[a+0]=1-Zr(m,c,`z`,`y`,i,n),f[a+1]=1-Zr(m,c,`y`,`z`,i,t);break;case 2:m.set(0,1,0),f[a+0]=1-Zr(m,c,`x`,`z`,i,e),f[a+1]=Zr(m,c,`z`,`x`,i,n);break;case 3:m.set(0,-1,0),f[a+0]=1-Zr(m,c,`x`,`z`,i,e),f[a+1]=1-Zr(m,c,`z`,`x`,i,n);break;case 4:m.set(0,0,1),f[a+0]=1-Zr(m,c,`x`,`y`,i,e),f[a+1]=1-Zr(m,c,`y`,`x`,i,t);break;case 5:m.set(0,0,-1),f[a+0]=Zr(m,c,`x`,`y`,i,e),f[a+1]=1-Zr(m,c,`y`,`x`,i,t)}}static fromJSON(t){return new e(t.width,t.height,t.depth,t.segments,t.radius)}},$r=new V,ei=new b,ti=new Le;function K(e,t,n,r=0,i=0,a=0,o=1,s=1,c=1){return new ke().compose(new z(e,t,n),ti.setFromEuler(ei.set(r,i,a)),new z(o,s,c))}var q=class{parts=[];add(e,t,n){let r=e.index?e.toNonIndexed():e.clone();e.dispose();for(let e of Object.keys(r.attributes))e!==`position`&&e!==`normal`&&r.deleteAttribute(e);r.morphAttributes={},n&&r.applyMatrix4(n),r.attributes.normal||r.computeVertexNormals();let i=r.attributes.position.count;$r.set(t.color??0xffffff);let a=new Float32Array(i*3),o=new Float32Array(i).fill(t.paint??0),s=new Float32Array(i*3),c=new Float32Array(i).fill(t.lamp??0),[l,u,d]=t.glow??[0,0,0];for(let e=0;e<i;e++)a[e*3]=$r.r,a[e*3+1]=$r.g,a[e*3+2]=$r.b,s[e*3]=l,s[e*3+1]=u,s[e*3+2]=d;return r.setAttribute(`color`,new Oe(a,3)),r.setAttribute(`paint`,new Oe(o,1)),r.setAttribute(`glow`,new Oe(s,3)),r.setAttribute(`lamp`,new Oe(c,1)),r.groups=[],this.parts.push(r),this}soup(e,t,n){if(!e.length)return this;let r=new Me;return r.setAttribute(`position`,new m(e,3)),r.setAttribute(`normal`,new m(t,3)),this.add(r,n)}box(e,t,n,r,i,a,o,s=0,c=0,l=0,u=0){let d=s>0?new Qr(e,t,n,1,Math.min(s,e/2,t/2,n/2)):new de(e,t,n);return this.add(d,o,K(r,i,a,c,l,u))}drum(e,t,n,r,i,a,o=10){return this.add(new H(e,e,t,o),a,K(n,r,i,0,0,Math.PI/2))}rod(e,t,n,r,i=5){let a=new z(e[0],e[1],e[2]),o=new z(t[0],t[1],t[2]),s=a.distanceTo(o),c=new H(n,n,s,i,1,!0),l=new Le().setFromUnitVectors(new z(0,1,0),o.clone().sub(a).normalize()),u=new ke().compose(a.clone().add(o).multiplyScalar(.5),l,new z(1,1,1));return this.add(c,r,u)}panel(e,t,n,r){let i=v.triangulateShape(e.map(([e,t])=>new E(e,t)),[]),a=[];for(let[r,o,s]of i){let i=e[r],c=e[o],l=e[s],u=(c[1]-i[1])*(l[0]-i[0])-(c[0]-i[0])*(l[1]-i[1]),d=Math.sign(u)===n?[i,c,l]:[i,l,c];for(let[e,n]of d)a.push(t,n,e)}let o=new Me;return o.setAttribute(`position`,new m(a,3)),o.computeVertexNormals(),this.add(o,r)}face(e,t,n,r){let i=v.triangulateShape(e.map(([e,t])=>new E(e,t)),[]),a=[],o=[];for(let[r,s,c]of i){let i=e[r],l=e[s],u=e[c],d=(l[0]-i[0])*(u[1]-i[1])-(l[1]-i[1])*(u[0]-i[0]),f=Math.sign(d)===n?[i,l,u]:[i,u,l];for(let[e,r]of f)a.push(e,r,t),o.push(0,0,n)}return this.soup(a,o,r)}get triangles(){return this.parts.reduce((e,t)=>e+t.attributes.position.count/3,0)}build(){let e=Jr(this.parts,!1);return this.parts.forEach(e=>e.dispose()),this.parts=[],e.computeBoundingBox(),e.computeBoundingSphere(),e}},ni=[0,8.66,2.24],ri=6.2,ii=[[0,5.96,3.3],[0,5.96,5.75]],ai=[0,2.95,.16],oi={color:9212310,paint:-4},si={color:2830131,paint:-5},ci={color:1780273,paint:-1},li={color:8230044,paint:-1},ui={color:0xaaa69c};function di(){let e=new q;return e.add(new H(.075,.13,8.4,12,1,!0),oi,K(0,4.4,0)),e.add(new H(.19,.23,.62,12),{color:5198936,paint:-5},K(0,.31,0)),e.add(new H(.15,.19,.08,12),{color:5198936,paint:-5},K(0,.66,0)),e.box(.1,.26,.02,0,.34,.2,{color:4080198,paint:-5}),e.rod([0,8.3,0],[0,8.62,.95],.055,oi,8),e.rod([0,8.62,.95],[0,8.76,1.95],.048,oi,8),e.box(.36,.15,.84,0,8.8,2.18,{color:9080981,paint:-5},.07,-.07),e.box(.3,.05,.62,0,8.715,2.22,{color:6120038,paint:-5},.02,-.07),e.build()}function fi(e){let t=[e[0]*16,e[1]*16,e[2]*16];return new q().box(.26,.035,.52,0,0,0,{color:0xeae6dc,paint:-1,glow:t,lamp:W.night},0,-.07).build()}function pi(){let e=new q,t={color:7107190,paint:-4};return e.add(new H(.13,.17,6.6,8,1,!0),t,K(0,3.3,0)),e.add(new H(.11,.11,.06,8),t,K(0,6.63,0)),e.box(.46,.5,.46,0,.25,0,{color:6120038,paint:-5}),e.add(new H(.065,.11,ri,6,1,!0),t,K(0,6.05,ri/2,Math.PI/2)),e.rod([0,6.55,0],[0,6.12,2.6],.025,t,4),e.box(.03,.34,1.5,0,6.42,ri*.55,{color:0xf2f2ee}),e.box(.04,.28,1.44,0,6.42,ri*.55,{color:1927738}),e.box(.045,.05,1,0,6.42,ri*.55,{color:0xf2f2ee}),e.box(.12,.18,.08,0,1.12,.19,{color:0xc9a623,paint:-5}),e.build()}function mi(){let e=new q;return e.box(.68,1.36,.02,0,-.68,-.15,{color:0xd6b21c,paint:-5}),e.box(.6,1.28,.025,0,-.68,-.145,{color:789774,paint:-5}),e.box(.38,1.12,.28,0,-.66,0,{color:1776927,paint:-5}),e.rod([0,0,0],[0,-.12,0],.03,si,4),[[3803142,9,.6],[3810822,9,4.5],[405534,.4,9]].forEach(([t],n)=>{let r=-.31-n*.35,i=n===0?[9,.6,.25]:n===1?[9,4.5,.3]:[.4,9,4.5];e.add(new H(.125,.125,.03,12),{color:t,paint:-1,glow:i,lamp:W.sigX+n},K(0,r,.14,Math.PI/2)),e.box(.3,.025,.2,0,r+.15,.24,{color:1382170},0,.25)}),e.build()}function hi(){let e=new q;e.box(.44,.44,.22,0,0,.11,{color:1776927}),e.box(.38,.38,.01,0,0,.225,{color:394758});let t={color:3808518,paint:-1,glow:[9,3.2,.4],lamp:W.sigX},n={color:3158842,paint:-1,glow:[7,8,8.5],lamp:W.sigW},r=.233;e.box(.09,.08,.01,-.07,.06,r,t);for(let n=0;n<4;n++)e.box(.018,.06,.01,-.1+n*.022,.13,r,t);return e.box(.04,.018,.01,-.005,.07,r,t,0,0,0,.5),e.box(.035,.035,.01,.09,.15,r,n),e.box(.03,.08,.01,.09,.085,r,n,0,0,0,-.15),e.box(.018,.08,.01,.07,0,r,n,0,0,0,-.45),e.box(.018,.08,.01,.11,0,r,n,0,0,0,.4),e.box(.016,.06,.01,.066,.09,r,n,0,0,0,.7),e.box(.016,.06,.01,.115,.09,r,n,0,0,0,-.7),e.build()}function gi(){let e=new q;e.box(.05,2.55,.05,0,1.28,-.05,oi);let t=(t,n,r)=>e.add(new H(t,t,.015,8),{color:r},K(0,2.28,n,Math.PI/2,Math.PI/8,0));t(.38,-.01,0xf3f3f0),t(.35,0,0xb3121a);let n={color:0xf3f3f0},r=(t,r,i,a)=>e.box(i,a,.006,t,2.28+r,.01,n),i=[-.195,-.065,.065,.195];return r(i[0],.06,.09,.022),r(i[0],0,.09,.022),r(i[0],-.06,.09,.022),r(i[0]-.034,.03,.022,.06),r(i[0]+.034,-.03,.022,.06),r(i[1],.06,.09,.022),r(i[1],-.01,.024,.13),r(i[2],.06,.08,.022),r(i[2],-.06,.08,.022),r(i[2]-.034,0,.022,.12),r(i[2]+.034,0,.022,.12),r(i[3],.06,.08,.022),r(i[3],.005,.08,.022),r(i[3]-.034,-.005,.022,.13),r(i[3]+.034,.035,.022,.05),e.build()}function _i(){let e=new q,t={color:0xd8a514,paint:-5},n={color:0xb8b9b4,paint:-5};e.add(new H(.16,.17,.07,10),t,K(0,.035,0)),e.add(new H(.115,.125,.52,10,1,!0),t,K(0,.32,0)),e.add(new H(.05,.14,.14,10),t,K(0,.65,0)),e.add(new H(.03,.03,.06,6),n,K(0,.74,0));for(let t of[1,-1])e.drum(.045,.12,t*.15,.42,0,n,8);return e.add(new H(.065,.065,.12,8),n,K(0,.4,.15,Math.PI/2)),e.build()}function vi(){let e=new q,t={color:2046507,paint:-5};return e.add(new H(.29,.27,.88,12,1,!0),t,K(0,.46,0)),e.add(new H(.31,.31,.06,12),t,K(0,.92,0)),e.add(new C(.29,12,3,0,Math.PI*2,0,Math.PI/2),t,K(0,.94,0,0,0,0,1,.45,1)),e.box(.26,.08,.05,0,.98,.25,{color:329222}),e.box(.06,.06,.06,0,.02,0,si),e.build()}function yi(){let e=new q,t={color:8016434};for(let t of[-.75,.75])e.box(.06,.45,.06,t,.225,.18,si),e.box(.06,.85,.06,t,.43,-.2,si,0,-.18),e.box(.06,.05,.48,t,.42,0,si);for(let n=0;n<3;n++)e.box(1.8,.04,.12,0,.46,.15-n*.14,t);for(let n=0;n<2;n++)e.box(1.8,.11,.035,0,.66+n*.16,-.24-n*.03,t,0,-.18);return e.build()}function bi(){let e=new q;return e.box(.34,1.32,.26,0,.66,0,{color:2896181,paint:-5}),e.box(.35,.2,.27,0,1.42,0,{color:1923752,paint:-5}),e.box(.2,.13,.01,0,1.12,.132,{color:1056810,paint:-1,glow:[1.4,2,2.6],lamp:W.night}),e.box(.12,.06,.02,0,.92,.135,{color:9080981}),e.box(.42,.02,.34,0,1.58,-.04,{color:1385008,paint:-1},0,-.3),e.build()}function xi(){let e=new q;return e.add(new H(.1,.11,.86,12,1,!0),{color:2764080,paint:-5},K(0,.43,0)),e.add(new H(.102,.102,.08,12,1,!0),{color:0xe8e6dc,paint:-5},K(0,.74,0)),e.add(new C(.1,12,3,0,Math.PI*2,0,Math.PI/2),{color:2764080,paint:-5},K(0,.86,0)),e.build()}function Si(){let e=new q;e.box(.5,.62,.44,0,.62,0,{color:9182493,paint:-5}),e.box(.52,.1,.46,0,.98,0,{color:9182493,paint:-5}),e.box(.4,.26,.01,0,.72,.222,ci),e.box(.12,.08,.03,.12,.9,.23,{color:0x9a9fa3});for(let t of[-.2,.2])e.box(.04,.32,.36,t,.16,0,si);return e.build()}function Ci(){let e=new q,t={color:3753035,paint:-5};e.box(4.3,.09,1.95,0,2.58,-.05,t,0,.04),e.box(4.3,.04,.06,0,2.52,.9,{color:0xc9ccc9});for(let[n,r]of[[-2.05,-.76],[2.05,-.76],[-2.05,.72],[2.05,.72],[0,-.76]])e.box(.08,2.56,.08,n,1.28,r,t);e.box(4,1.9,.02,0,1.3,-.77,li),e.box(.02,1.9,1.3,-2.06,1.3,-.05,li),e.box(.26,1.85,1.28,2.06,1.22,-.05,{color:0xd9d4c4,paint:-1,glow:[2.4,2.3,2.05],lamp:W.night}),e.box(.3,.06,1.34,2.06,2.17,-.05,t),e.box(2.6,.05,.36,-.3,.46,-.52,{color:9410202});for(let n of[-1.4,.8])e.box(.05,.46,.3,n,.23,-.55,t);return e.box(.06,2.9,.06,-2.4,1.45,.85,oi),e.box(.04,.6,.46,-2.4,2.65,.85,{color:1789318}),e.box(.045,.16,.36,-2.4,2.78,.85,{color:0xf3f3f0,glow:[1.6,1.6,1.5],lamp:W.night}),e.build()}function wi(){let e=new q;e.box(30,.3,3,0,.15,0,ui),e.box(30,.012,.6,0,.306,1.15,{color:0xd9b02a}),e.box(30,.02,.12,0,.31,1.44,{color:0xe9e8e2});for(let t of[-15,15])e.box(4,.08,2.6,t+Math.sign(t)*1.95,.12,-.1,ui,0,0,0,Math.sign(t)*-.072);let t={color:3621707,paint:-5};for(let n=0;n<4;n++){let r=-9+n*6;e.box(.14,2.7,.14,r,1.65,-.75,t),e.rod([r,2.9,-.75],[r,3,.9],.05,t,5)}e.box(20,.1,2.5,0,3.05,.05,t,0,-.05);for(let t of[-.2,.7])e.box(18,.04,.09,0,2.97,t,{color:0xeeeae0,paint:-1,glow:[3.6,3.3,2.8],lamp:W.night});for(let t=0;t<3;t++)e.box(5.6,1.9,.02,-6+t*6,1.3,-1.35,li);e.box(1.8,.38,.08,3,2.62,.3,{color:1316892,glow:[3,2.9,2.4],lamp:W.marker}),e.box(.04,.4,.04,3,2.86,.3,t);for(let n of[-5,7]){e.box(1.8,.05,.42,n,.76,-.9,{color:9410202});for(let r of[-.7,.7])e.box(.05,.46,.36,n+r,.53,-.9,t)}return e.box(.55,1.6,.4,-11.5,1.1,-.95,{color:1923752}),e.box(.36,.26,.01,-11.5,1.45,-.745,{color:1056810,paint:-1,glow:[1.4,2,2.6],lamp:W.night}),e.build()}function Ti(){let e=new q;e.box(.055,3.25,.055,0,1.62,0,oi);let t=(t,n)=>{let r=(r,i,a,o)=>n===`x`?e.box(r,i,a,0,t,0,{color:o}):e.box(a,i,r,0,t,0,{color:o});r(.98,.21,.02,0xf2f2ee),r(.95,.18,.028,1927738),r(.62,.045,.032,0xf2f2ee)};return t(3,`x`),t(3.22,`z`),e.build()}function Ei(){let e=new q;for(let t of[-.45,.45]){let n=[t,0,-.36],r=[t,0,.36];e.rod(n,[t,.72,-.36],.024,oi,8),e.rod(r,[t,.72,.36],.024,oi,8),e.add(new h(.36,.024,6,10,Math.PI),oi,K(t,.72,0,0,Math.PI/2,0))}return e.build()}function Di(){let e=new q;e.box(1.5,.55,.62,0,.275,0,ui,.04),e.box(1.38,.04,.5,0,.53,0,{color:2760728,paint:-3});let t=new te(1,1),n=t.attributes.position;for(let e=0;e<n.count;e++){let t=1+.18*Math.sin(n.getX(e)*5.1+n.getZ(e)*3.3)*Math.cos(n.getY(e)*4.2);n.setXYZ(e,n.getX(e)*t,n.getY(e)*t,n.getZ(e)*t)}for(let n of[-.4,.38])e.add(t.clone(),{color:3955242,paint:-3},K(n,.78,0,0,n,0,.42,.34,.3));return t.dispose(),e.build()}function Oi(){let e=new q;e.box(.05,2.5,.05,0,1.25,-.03,oi),e.box(.32,.46,.012,0,2.2,0,{color:0xf1f1ec}),e.box(.28,.035,.006,0,2.38,.009,{color:0xb3121a});for(let t=0;t<4;t++)e.box(.2-t%2*.06,.022,.006,0,2.3-t*.055,.009,{color:2236962});return e.drum(.07,.006,0,0,0,{color:0xb3121a},12),e.parts[e.parts.length-1].applyMatrix4(K(0,2.06,.009,0,Math.PI/2,0)),e.build()}function ki(){let e=new q;e.box(.055,2.6,.055,0,1.3,-.035,oi),e.box(.6,.76,.012,0,2.15,0,{color:0xf3f3ee});let t={color:1381653};for(let[n,r,i,a]of[[.54,.018,0,2.51],[.54,.018,0,1.79],[.018,.7,-.27,2.15],[.018,.7,.27,2.15],[.4,.04,0,2.4],[.12,.02,-.08,2],[.02,.2,-.12,2.08],[.12,.02,-.08,2.18],[.12,.02,.1,2.18],[.12,.02,.1,1.98],[.02,.2,.04,2.08],[.02,.2,.16,2.08]])e.box(n,r,.006,i,a,.009,t);return e.build()}function Ai(){let e=new q,t={color:1916024,paint:-5};e.box(.5,.78,.52,0,.62,0,t,.02),e.add(new H(.26,.26,.5,12,1,!1,0,Math.PI),t,K(0,1.01,0,0,0,Math.PI/2)),e.box(.3,.05,.02,0,.92,.265,{color:1053724});for(let t of[-.2,.2])for(let n of[-.2,.2])e.box(.04,.24,.04,t,.12,n,si);return e.build()}function ji(){let e=new q;return e.add(new H(.035,.04,1.15,8),si,K(0,.575,0)),e.box(.2,.3,.16,0,1.3,0,{color:3159612,paint:-5},.03),e.box(.12,.07,.01,0,1.36,.082,{color:1056810,paint:-1,glow:[.8,1.4,1.8],lamp:W.night}),e.box(.08,.05,.02,0,1.23,.085,{color:9080981}),e.build()}function Mi(e=[1,.84,.64]){return{lampPost:di(),lampHead:fi(e),signalPole:pi(),signalHead:mi(),walkHead:hi(),stopSign:gi(),hydrant:_i(),bin:vi(),bench:yi(),payStation:bi(),bollard:xi(),newsBox:Si(),shelter:Ci(),platform:wi(),streetSign:Ti(),bikeRack:Ei(),planter:Di(),signPost:Oi(),speedSign:ki(),mailbox:Ai(),meter:ji()}}var Ni=`
varying vec3 vWorld;
varying vec3 vWorldNormal;
uniform float csmOn;
uniform float hazeDensity;
uniform float hazeHeight;
uniform float veil;
uniform float stamp;
uniform vec3 hazeCap;
uniform vec3 sunDir;
uniform float hazeWet;
${St}
${Pt}
${Ft}
${Dt}
${It}
// Rain falls in shafts a kilometre or two across that drift with the wind: the air under them is thicker. Sampled where
// the ray from the eye meets the ground and half-way along it (explicit level: valid in any control flow).
float rainShaft(vec2 p){
  // one lattice cell of the noise map per 1.6 km (64 cells to the tile)
  vec4 n=textureLod(noiseMap,(p+wind*2.4)*(1./(1600.*64.))+vec2(.31,.73),0.);
  return smoothstep(.38,.78,n.r*.65+n.b*.35);
}
vec3 aerial(vec3 color,vec3 p){
  vec3 v=p-cameraPosition;float d=length(v);vec3 dir=v/max(d,1e-3);
  float h0=max(cameraPosition.y,0.)+60.,h1=max(p.y,0.)+60.;
  float dh=h1-h0;
  float k=abs(dh)>1.?hazeHeight*(exp(-h0/hazeHeight)-exp(-h1/hazeHeight))/dh:exp(-h0/hazeHeight);
  float od=hazeDensity*d*k+veil*d*.7e-4;
  if(hazeWet>0.){
    // in rain the near city stays crisp and the distance closes in: the veil builds with range, heavier under shafts
    float shafts=mix(.55,1.9,.6*rainShaft(p.xz)+.4*rainShaft(mix(cameraPosition.xz,p.xz,.5)));
    od*=mix(1.,1.7*d/(d+2000.)*shafts,hazeWet);
  }
  float t=exp(-od);
  // the haze layer is denser than the sky model's aerosol, so cap its forward-scatter glare; air seen downward from
  // altitude scatters more of the Rayleigh blue than the horizon sky shows, so lean toward the sky a little higher up
  vec3 hz=skyAt(normalize(vec3(dir.x,max(dir.y,.02),dir.z)));
  vec3 up=skyAt(normalize(vec3(dir.x,.12,dir.z)));
  float lean=.5*smoothstep(150.,2500.,cameraPosition.y);
  vec3 sky=min(mix(hz,up,lean),hazeCap*mix(1.,1.15,lean));
  return color*t+sky*(1.-t);
}
float farShadow(vec3 p,vec3 n){
  return shadow(p+n*1.6,.00003);
}
`,Pi=`directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;`,Fi=`getSunLightInfo( sunLight, directLight );`,Ii=u.lights_fragment_begin;if(!Ii.includes(Pi)||!Ii.includes(Fi))throw Error(`three sun light chunk changed`);var Li=Ii.replace(Pi,``).replace(Fi,`${Fi}
		float sunVisibility = farShadow( vWorld, vWorldNormal ) * cloudShadow( vWorld );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		if ( csmOn > .5 ) {
			float nearShadow = getSunShadow( sunShadowMap[ i ], sunLightShadows[ i ], UNROLLED_LOOP_INDEX );
			float reach = sunShadowCascade[ 1 ].y;
			float blend = smoothstep( reach * .72, reach * .96, vSunShadowWorldPosition.w );
			sunVisibility = mix( nearShadow * cloudShadow( vWorld ), sunVisibility, blend );
		}
		#endif
		directLight.color *= sunVisibility;`);function Ri(e,t,n){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,t,n.uniforms??{}),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vWorld;
varying vec3 vWorldNormal;
${n.vertexPars??``}`).replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>\n${n.preVertex??``}`).replace(`#include <begin_vertex>`,`#include <begin_vertex>\n${n.displace??``}`).replace(`#include <project_vertex>`,`#include <project_vertex>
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
${n.vertex??``}`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\n${Ni}\n${n.fragmentPars??``}`).replace(`#include <color_fragment>`,`#include <color_fragment>
vec3 eyeDir=normalize(cameraPosition-vWorld);
vec3 Nw=normalize(vWorldNormal);
${n.surface??``}`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>\n${n.roughness??``}`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>\n${n.metalness??``}`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>\n${n.normal??``}`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>\n${n.emissive??``}`).replace(`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>\n${n.material??``}`).replace(`#include <lights_fragment_begin>`,n.noShadow?Ii.replace(Pi,``):Li).replace(`#include <lights_fragment_maps>`,`#include <lights_fragment_maps>\n${n.ibl??``}`).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>\n${n.occlusion??``}`).replace(`#include <fog_fragment>`,n.noFog?``:`gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWorld);`).replace(`#include <opaque_fragment>`,n.mirror?`gl_FragColor=vec4(outgoingLight,1.-.5*clamp(${n.mirror},0.,1.));`:`#include <opaque_fragment>`)},e.envMapIntensity=n.ibl===void 0?1.2:1.1,e.customProgramCacheKey=()=>`env:`+n.key,e}function zi(e){return{lifeTime:{value:0},lifeWet:{value:0},lifeNight:{value:0},lifeLamp:{value:Array.from({length:8},()=>new B)},lifeBeam:{value:Array.from({length:4},()=>new B)},lifeField:{value:null},lifeFieldBox:{value:new B},lifeLampColor:{value:new V(1,.84,.64)},env:e??null}}var Bi=null,Vi={lifeField:{value:null},lifeFieldBox:{value:new B},lifeLampColor:{value:new V(1,.84,.64)}},Hi=e=>({lifeTime:e.lifeTime,lifeNight:e.lifeNight,lifeWet:e.lifeWet,lifeLamp:e.lifeLamp,lifeBeam:e.lifeBeam,lifeField:e.lifeField??Vi.lifeField,lifeFieldBox:e.lifeFieldBox??Vi.lifeFieldBox,lifeLampColor:e.lifeLampColor??Vi.lifeLampColor}),Ui=`
float lifeLampI(float c){ return ( .45 + 1.1 * ( 1. - c * c ) ) * smoothstep( .15, .35, c ); }
float lifeLampWin(float d2){ return 1. - smoothstep( 1000., 2025., d2 ); }
`,Wi=`
uniform vec4 lifeLamp[8];
uniform vec4 lifeBeam[4];
uniform sampler2D lifeField;
uniform vec4 lifeFieldBox;
uniform vec3 lifeLampColor;
${Ui}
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
  for (int i = 0; i < 8; i++) {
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
`;function Gi(e,t,n,r={}){let i={...Hi(t),...n.uniforms??{}};if(n.lamps!==!1&&(n={...n,fragmentPars:(n.fragmentPars??``)+Wi,emissive:(n.emissive??``)+`
totalEmissiveRadiance += lifeLamps( vWorld, normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ), eyeDir, diffuseColor.rgb, roughnessFactor, metalnessFactor );`}),t.env){Ri(e,t.env,{...n,uniforms:i});let a=e.onBeforeCompile;return e.onBeforeCompile=(t,n)=>{r.pre?.(t),a.call(e,t,n),r.post?.(t)},e}return Bi??=Tt(),e.onBeforeCompile=e=>{r.pre?.(e),Object.assign(e.uniforms,i,{noiseMap:{value:Bi}}),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWorldNormal;\n${n.vertexPars??``}`).replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>\n${n.preVertex??``}`).replace(`#include <begin_vertex>`,`#include <begin_vertex>\n${n.displace??``}`).replace(`#include <project_vertex>`,`#include <project_vertex>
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
${n.vertex??``}`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWorldNormal;\n${Dt}\n${n.fragmentPars??``}`).replace(`#include <color_fragment>`,`#include <color_fragment>\nvec3 eyeDir=normalize(cameraPosition-vWorld);\nvec3 Nw=normalize(vWorldNormal);\n${n.surface??``}`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>\n${n.roughness??``}`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>\n${n.metalness??``}`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>\n${n.normal??``}`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>\n${n.emissive??``}`).replace(`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>\n${n.material??``}`).replace(`#include <opaque_fragment>`,n.mirror?`gl_FragColor=vec4(outgoingLight,1.-.5*clamp(${n.mirror},0.,1.));`:`#include <opaque_fragment>`),r.post?.(e)},e.envMapIntensity=1.5,e.customProgramCacheKey=()=>`life:`+n.key,e}var Ki=`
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
`,qi=`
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
`,Ji=`
varying float vPaint;
varying vec3 vGlow;
varying vec3 vLocal;
varying vec2 vCoat;
float lifeGrime;
`,Yi=`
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
`,Xi=`
if ( vPaint > 1.5 ) roughnessFactor = 0.32;
else if ( vPaint > 0.5 ) roughnessFactor = mix( mix( 0.42, 0.3, vCoat.x ), 0.75, clamp( lifeGrime, 0.0, 1.0 ) * 0.5 );
else if ( vPaint > -0.5 ) roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.55, lifeWet );
else if ( vPaint > -1.5 ) roughnessFactor = mix( 0.06, 0.03, lifeWet );
else if ( vPaint > -2.5 ) roughnessFactor = 0.16;
else if ( vPaint > -3.5 ) roughnessFactor = mix( 0.88, 0.5, lifeWet );
else if ( vPaint > -4.5 ) roughnessFactor = mix( 0.42 + 0.16 * vnoise( vLocal.xy * 7.0 + vLocal.z * 3.0 ), 0.22, lifeWet );
else roughnessFactor = mix( 0.5, 0.2, lifeWet );
`,Zi=`
if ( vPaint > 1.5 ) metalnessFactor = 0.85;
else if ( vPaint > 0.5 ) metalnessFactor = 0.62 * vCoat.x;
else if ( vPaint > -0.5 ) metalnessFactor = 0.0;
else if ( vPaint > -1.5 ) metalnessFactor = 0.0;
else if ( vPaint > -2.5 ) metalnessFactor = 0.92;
else if ( vPaint > -3.5 ) metalnessFactor = 0.0;
else if ( vPaint > -4.5 ) metalnessFactor = 0.85;
else metalnessFactor = 0.0;
`,Qi=`
#ifdef USE_CLEARCOAT
material.clearcoat = ( vPaint > 0.5 && vPaint < 1.5 ) ? 1.0 - 0.7 * clamp( lifeGrime, 0.0, 1.0 ) : 0.0;
material.clearcoatRoughness = mix( 0.035, 0.015, lifeWet );
#endif
`,$i=`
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
`;function ea(e,t={}){let n=t.clearcoat??!0,r=n?new ve({vertexColors:!0,roughness:t.roughness??.55,metalness:0,clearcoat:1,clearcoatRoughness:.03}):new Ae({vertexColors:!0,roughness:t.roughness??.55,metalness:t.metalness??0});return r.side=t.side??0,t.coat&&(r.defines={LIFE_COAT:``}),Gi(r,e,{key:`vehicle-3`+(t.coat?`c`:``)+(n?`k`:``)+(r.side===2?`d`:``),vertexPars:Ki+`
uniform float lifeTime;
uniform float lifeNight;`,vertex:qi,fragmentPars:Ji+`
uniform float lifeWet;
uniform float lifeNight;`,surface:Yi,roughness:Xi,metalness:Zi,material:Qi,emissive:$i})}function ta(e,t={}){return ea(e,{roughness:t.roughness??.6,clearcoat:!1})}function na(e){return Gi(new ve({color:1713195,roughness:.03,metalness:0,transparent:!0,opacity:.42,depthWrite:!1,side:0}),e,{key:`glass-1`,fragmentPars:`uniform float lifeWet;`,roughness:`roughnessFactor = mix( 0.03, 0.06, lifeWet );`},{post:e=>{e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,`{
  float fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 );
  gl_FragColor = vec4( outgoingLight, clamp( mix( opacity, 1.0, 0.8 * fr ) + 0.12 * lifeWet, 0.0, 1.0 ) );
}`)}})}var ra={blending:5,blendEquation:100,blendSrc:204,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201},J={asphalt:0,pavement:1,kerb:2,white:3,yellow:4,gutter:5,junction:6,crossing:7,green:8,tactile:9,concrete:10},ia=`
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
`,aa=`
attribute vec4 road;
varying vec4 vRoad;
`,oa=`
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
`,sa=`
{
  // bump from the procedural height: unnormalised screen-space derivatives keep it independent of distance
  vec3 dpx = dFdx( -vViewPosition ), dpy = dFdy( -vViewPosition );
  float hx = dFdx( sH ), hy = dFdy( sH );
  vec3 r1 = cross( dpy, normal ), r2 = cross( normal, dpx );
  float det = dot( dpx, r1 );
  vec3 grad = sign( det ) * ( hx * r1 + hy * r2 );
  normal = normalize( abs( det ) * normal - grad );
}
`;function ca(e){return Gi(new Ae({vertexColors:!0,roughness:.9,metalness:0}),e,{key:`street-3`,vertexPars:aa,vertex:`vRoad = road;`,fragmentPars:ia,surface:oa,roughness:`roughnessFactor = sRough;`,metalness:`metalnessFactor = sMetal;`,normal:sa,mirror:`sMirror`})}var la=.42,ua=3.4,da=.9,fa=1.55,pa=new WeakMap;function ma(e,t){let r=pa.get(e);r||pa.set(e,r=[]);let i=t>0?0:1;if(r[i])return r[i];let a=[];if(e.cls===0&&e.a!==e.b){let r=e.setA+9,i=e.length-e.setB-9,o=n(e.id*7919+(t>0?17:29));for(let e=r+4+o()*14;e+ua<i;e+=12.4+o()*24)o()<.25||a.push([e,e+ua])}return r[i]=a,a}function ha(e,t,n){let r=1;for(let[i,a]of ma(e,t)){if(n<i-.9||n>a+.9)continue;let e=n<i?(i-n)/da:n>a?(n-a)/da:0;r=Math.min(r,.2+.8*e)}return r}function ga(e,t,n,r=0){for(let[i,a]of ma(e,t))if(n>i-.9-r&&n<a+.9+r)return!0;return!1}function _a(e){return+(e.cls===1&&e.length>60&&e.id%3==0)}function va(e){let t=e.offsets[0][0]??0,n=e.offsets[1][0]??0;return e.oneway?3.4:t&&n?(t+n)/2:t||n||1.8}var ya=250,ba=new Set([`lampPost`,`lampHead`,`signalPole`,`signalHead`,`walkHead`,`shelter`,`platform`]),xa=.06,Sa=.075,Ca={asphalt:[5921112,5657940,5394767,5526354,9341828,5985872],pavement:0xa29e95,kerb:0xb4afa5,gutter:0x9a968d,white:0xe6e6de,yellow:0xd9a31a,green:3112266,tactile:0xd2a422,path:9407103},wa=class{ground;pos=[];col=[];nrm=[];road=[];c=new V;constructor(e){this.ground=e}h(e,t){return this.ground.height(e,t)}put(e,t,n,r,i,a){this.pos.push(e[0],e[1],e[2]),this.col.push(this.c.r,this.c.g,this.c.b),this.nrm.push(t,n,r),this.road.push(e[3],e[4],i,a)}tri(e,t,n,r,i,a=0){this.c.setHex(r);let o=t[0]-e[0],s=t[1]-e[1],c=t[2]-e[2],l=n[0]-e[0],u=n[1]-e[1],d=n[2]-e[2],f=s*d-c*u,p=c*l-o*d,m=o*u-s*l;p<0&&Math.abs(p)>1e-9&&([t,n]=[n,t],f=-f,p=-p,m=-m);let h=Math.hypot(f,p,m)||1;for(let r of[e,t,n])this.put(r,f/h,p/h,m/h,i,a)}wall(e,t,n,r,i,a,o,s,c=0){this.c.setHex(o);let l=n[0]-e[0],u=n[2]-e[2],d=l*a-u*i>0?[e,r,n,e,t,r]:[e,n,r,e,r,t];for(let e of d)this.put(e,i,0,a,s,c)}strip(e,t,n,r,i=0){for(let a=1;a<e.length;a++)this.tri(e[a-1],t[a-1],t[a],n,r,i),this.tri(e[a-1],t[a],e[a],n,r,i)}geometry(){let e=new Me;return e.setAttribute(`position`,new m(this.pos,3)),e.setAttribute(`normal`,new m(this.nrm,3)),e.setAttribute(`color`,new m(this.col,3)),e.setAttribute(`road`,new m(this.road,4)),e.computeBoundingSphere(),e}};function Ta(e,t,n,r,i=[]){let a=[t];for(let r=1;r<e.cum.length-1;r++)e.cum[r]>t+.3&&e.cum[r]<n-.3&&a.push(e.cum[r]);for(let e of i)e>t+.05&&e<n-.05&&a.push(e);a.push(n),a.sort((e,t)=>e-t);let o=[a[0]];for(let e=1;e<a.length;e++){let t=a[e]-a[e-1],n=Math.ceil(t/r);for(let r=1;r<=n;r++)o.push(a[e-1]+t*r/n)}return o}var Ea=1024,Da=[`signalHead`,`walkHead`],Oa=e=>(e=Math.imul(e^e>>>16,73244475),e=Math.imul(e^e>>>16,73244475),((e^e>>>16)>>>0)/4294967296),ka=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},Aa=e=>.2+.5*ka(300,420,e)*(1-ka(1290,1420,e)),ja=[[1,.7,.42,.5],[1,.84,.66,.26],[.78,.88,1,.14],[1,.32,.26,.03],[.36,.58,1,.03],[.5,1,.62,.02],[1,.45,.85,.02]];function Ma(){let e=new se;return e.setAttribute(`position`,new m([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)),e.setIndex([0,1,2,0,2,3]),e.instanceCount=0,e}function Na(e,t,n,r){let i=e.getAttribute(t);if(!i||i.count<r){let a=Math.max(64,2**Math.ceil(Math.log2(Math.max(1,r))));i=new _(new Float32Array(a*n),n).setUsage(S),e.setAttribute(t,i)}return i}var Pa={side:2,transparent:!0,depthTest:!1,depthWrite:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:201,blendDstAlpha:201},Fa=class{box;target=new A(Ea,Ea,{type:j,depthBuffer:!1,generateMipmaps:!1,minFilter:p,magFilter:p});lamps=Ma();spill=Ma();scene=new ze;camera=new Ve(-1,1,1,-1,-1,1);clear=new V;dirty=!1;constructor(e){this.box=e;let t=`gl_Position = vec4( ( w - box.xy ) * box.z * 2. - 1., 0., 1. );`,n=new ie({...Pa,uniforms:{box:{value:e}},vertexShader:`
        attribute vec4 lamp;
        attribute vec3 tint;
        uniform vec4 box;
        varying vec2 vOff;
        varying float vH;
        varying vec3 vTint;
        void main(){
          vOff = position.xy * 45.;
          vH = lamp.z;
          vTint = tint;
          vec2 w = lamp.xy + vOff;
          ${t}
        }`,fragmentShader:`
        ${Ui}
        varying vec2 vOff;
        varying float vH;
        varying vec3 vTint;
        void main(){
          float d2 = dot( vOff, vOff ) + vH * vH;
          float c = vH * inversesqrt( d2 );
          gl_FragColor = vec4( vTint * ( lifeLampI( c ) * c / d2 * lifeLampWin( d2 ) ), 1. );
        }`}),r=new ie({...Pa,uniforms:{box:{value:e}},vertexShader:`
        attribute vec4 seg;
        attribute vec3 spill;
        uniform vec4 box;
        varying vec2 vSt;
        varying float vLen;
        varying vec3 vSpill;
        void main(){
          vec2 t = seg.zw - seg.xy;
          float len = max( length( t ), .01 );
          t /= len;
          vec2 n = vec2( t.y, -t.x );
          float along = ( position.x * .5 + .5 ) * ( len + 3. ) - 1.5;
          float out_ = mix( -.6, 11., position.y * .5 + .5 );
          vSt = vec2( along, out_ );
          vLen = len;
          vSpill = spill;
          vec2 w = seg.xy + t * along + n * out_;
          ${t}
        }`,fragmentShader:`
        varying vec2 vSt;
        varying float vLen;
        varying vec3 vSpill;
        void main(){
          float ends = smoothstep( -1.5, .6, vSt.x ) * smoothstep( -1.5, .6, vLen - vSt.x );
          float across = smoothstep( -.6, .1, vSt.y ) * exp( -max( vSt.y, 0. ) * .26 ) * ( 1. - smoothstep( 7.5, 11., vSt.y ) );
          gl_FragColor = vec4( vSpill * ends * across, 1. );
        }`});for(let[e,t]of[[this.lamps,n],[this.spill,r]]){let n=new Ne(e,t);n.frustumCulled=!1,this.scene.add(n)}this.target.texture.name=`street-life:light-field`}render(e){if(!this.dirty)return;this.dirty=!1;let t=e.getRenderTarget(),n=e.getActiveCubeFace(),r=e.getActiveMipmapLevel(),i=e.autoClear,a=e.getClearAlpha();e.getClearColor(this.clear),e.setRenderTarget(this.target),e.setClearColor(0,0),e.clear(!0,!1,!1),e.autoClear=!1,e.render(this.scene,this.camera),e.autoClear=i,e.setClearColor(this.clear,a),e.setRenderTarget(t,n,r)}dispose(){this.target.dispose();for(let e of this.scene.children)e.geometry.dispose(),e.material.dispose()}},Ia=class{geometry=Ma();mesh;count=0;at;tint;constructor(e){this.mesh=new Ne(this.geometry,new ie({transparent:!0,depthWrite:!1,...ra,vertexShader:`
          attribute vec4 at;
          attribute vec3 tint;
          varying vec2 vUv;
          varying vec3 vTint;
          void main(){
            vec4 mv = modelViewMatrix * vec4( at.xyz, 1. );
            float dist = -mv.z;
            // drawn a little in front of the source so its own housing does not cut the halo
            mv.z += min( at.w * .7, dist * .4 );
            mv.xy += position.xy * at.w;
            vUv = position.xy;
            vTint = tint * smoothstep( 1.5, 6., dist );
            gl_Position = projectionMatrix * mv;
          }`,fragmentShader:`
          varying vec2 vUv;
          varying vec3 vTint;
          void main(){
            float r2 = dot( vUv, vUv );
            float g = ( exp( -r2 * 9. ) * .6 + exp( -r2 * 42. ) * .4 ) * ( 1. - smoothstep( .55, 1., r2 ) );
            gl_FragColor = vec4( vTint * g, 1. );
          }`})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=4,this.mesh.name=e,this.ensure(64)}ensure(e){let t=Na(this.geometry,`at`,4,e);this.at=t.array,this.tint=Na(this.geometry,`tint`,3,e).array}begin(){this.count=0}push(e,t,n,r,i,a,o){let s=this.count++;if(s*4+4>this.at.length){let e=this.at,t=this.tint;this.ensure(s+1),this.at.set(e),this.tint.set(t)}this.at[s*4]=e,this.at[s*4+1]=t,this.at[s*4+2]=n,this.at[s*4+3]=r,this.tint[s*3]=i,this.tint[s*3+1]=a,this.tint[s*3+2]=o}end(){this.geometry.instanceCount=this.count,this.geometry.getAttribute(`at`).needsUpdate=!0,this.geometry.getAttribute(`tint`).needsUpdate=!0,this.mesh.visible=this.count>0}dispose(){this.geometry.dispose(),this.mesh.material.dispose()}},La=class{n;ground;u;geo;group=new D;parked=[];stops=[];tiles=new Map;material;props=new Map;lamps=[];lampTiles=new Map;roadCells=new Map;field;lampGlow=new Ia(`street-life:lamp-halos`);signalGlow=new Ia(`street-life:signal-halos`);lastX=1/0;lastZ=1/0;lastR=0;fieldKey=``;pt=[0,0,0,0];missing=[];bestD=new Float64Array(32);bestI=new Int32Array(32);v3=new z;center;busZones=new Map;visibleTiles=0;constructor(e,n,r,i,a=null){this.n=e,this.ground=n,this.u=i,this.geo=a,this.group.name=`street-life:streetscape`,this.material=ca(i),this.center=r.offer.center;for(let t of e.links)On(t,t.length/2,this.pt),this.tile(this.pt[0],this.pt[1]).links.push(t.id);for(let t of e.junctions)this.tile(t.x,t.z).junctions.push(t.id);a&&a.buildings.forEach((e,n)=>{if(e.p.length<3)return;let[r,i]=t(this.center,e.p[0]);this.tile(r,i).buildings.push(n)});for(let t of e.links)if(!(t.cls>3||t.a===t.b))for(let e=1;e<t.points.length;e++){let n=t.points[e-1],r=t.points[e];for(let e=Math.floor(Math.min(n[0],r[0])/32);e<=Math.floor(Math.max(n[0],r[0])/32);e++)for(let i=Math.floor(Math.min(n[1],r[1])/32);i<=Math.floor(Math.max(n[1],r[1])/32);i++){let n=e*4096+i,r=this.roadCells.get(n);r||this.roadCells.set(n,r=[]),r[r.length-1]!==t.id&&r.push(t.id)}}this.place(r);let o=i.lifeLampColor?.value??new V(1,.84,.64),s=Mi([o.r,o.g,o.b]),c=ta(i);for(let[e,t]of this.groupProps()){let n=s[e];n.setAttribute(`signal`,new _(new Float32Array(t.length*4),4).setUsage(S));let r=new R(n,c,Math.max(1,t.length));r.count=0,r.castShadow=e!==`lampHead`&&e!==`signalHead`&&e!==`walkHead`,r.receiveShadow=!0,r.frustumCulled=!1,r.name=`street-life:`+e,this.group.add(r),this.props.set(e,{mesh:r,list:t})}for(let[e,t]of Object.entries(s))this.props.has(e)||t.dispose();this.field=new Fa(i.lifeFieldBox?.value??new B),i.lifeField&&(i.lifeField.value=this.field.target.texture),this.group.add(this.lampGlow.mesh,this.signalGlow.mesh)}tile(e,t){let n=Math.floor(e/ya),r=Math.floor(t/ya),i=n*1e3+r,a=this.tiles.get(i);return a||this.tiles.set(i,a={mesh:null,links:[],junctions:[],buildings:[],front:null,x:(n+.5)*ya,z:(r+.5)*ya}),a}placements=[];groupProps(){let e=new Map;for(let t of this.placements){let n=e.get(t.kind);n||e.set(t.kind,n=[]),n.push(t)}return e}place(e){let t=this.n,r=this.pt,i=n(4127),a=(e,t,n,r,i,a)=>{let o={kind:e,m:new ke().compose(new z(t,a??this.ground.height(t,n)+.15,n),new Le().setFromAxisAngle(new z(0,1,0),r),new z(1,1,1)),x:t,z:n,...i};return this.placements.push(o),o},o=(e,t,n)=>(On(e,t,r),{x:r[0]-r[3]*n,z:r[1]+r[2]*n,face:Math.atan2(r[3]*Math.sign(n),-r[2]*Math.sign(n)),dx:r[2],dz:r[3]}),s=[],c=e.offer.homes.length+1;for(let t of e.offer.lines)t.points.forEach((n,r)=>{let i=c+r,[a,o]=e.hubs[i],l=r+1<t.points.length?i+1:i-1,u=e.paths[i][l].points,d=a,f=o;for(let e=1;e<u.length;e++){let t=Math.hypot(u[e][0]-a,u[e][1]-o);if(d=u[e][0],f=u[e][1],t>8){let n=8/t;d=a+(u[e][0]-a)*n,f=o+(u[e][1]-o)*n;break}}s.some(e=>Math.hypot(e.x-a,e.z-o)<25&&e.type===t.type)||s.push({x:a,z:o,type:t.type,ax:d,az:f})}),c+=t.points.length;let l=(e,t,n,r=0)=>{if(r>0&&this.lampNear(e,t,r))return;let i=a(`lampPost`,e,t,n),o=new z(...ni).applyMatrix4(i.m);a(`lampHead`,o.x,o.z,n,void 0,o.y);let s=this.lamps.push({x:o.x,y:o.y-.05,z:o.z,g:this.ground.height(o.x,o.z)+xa})-1,c=Math.floor(o.x/ya)*1e3+Math.floor(o.z/ya),l=this.lampTiles.get(c);l||this.lampTiles.set(c,l=[]),l.push(s)};for(let e of t.links){if(e.cls===3&&e.a!==e.b){let t=e.setA+4,n=e.length-e.setB-4,r=0;for(let i=t+12;i<n-4;i+=48){let t=e.oneway?e.oneway:r++%2?1:-1,n=o(e,i,t*(e.half+.9));l(n.x,n.z,n.face,20)}}if(!(e.cls<=3&&e.cls!==3)||e.a===e.b)continue;let t=e.setA+4,n=e.length-e.setB-4;if(n-t<8)continue;let c=e.half+.55,u=e.cls===0?36:32,d=0;for(let r=t+6+i()*8;r<n-4;r+=u){let t=e.cls>=2?[1,-1]:[d++%2?1:-1];for(let i of t){let t=o(e,r+(i<0?u/2:0),i*c);r+(i<0?u/2:0)>n-2||ga(e,i,r+(i<0?u/2:0),.6)||l(t.x,t.z,t.face)}}for(let r=t+10+i()*30;r<n;r+=70+i()*50){let t=i()<.5?1:-1;if(ga(e,t,r,.6))continue;let n=o(e,r,t*(e.half+.45));a(`hydrant`,n.x,n.z,n.face)}if(e.cls>=1)for(let r=t+14+i()*24;r<n;r+=34+i()*40){let t=i()<.5?1:-1,n=i(),s=n<.24?`bench`:n<.46?`bin`:n<.62?`planter`:n<.78?`bikeRack`:n<.88?`newsBox`:n<.94?`mailbox`:`bin`,c=s===`bikeRack`||s===`planter`?e.half+st-.55:e.half+st-.5,l=o(e,r,t*c);a(s,l.x,l.z,s===`bikeRack`||s===`planter`?l.face+Math.PI/2:l.face)}else for(let r=t+25+i()*40;r<n;r+=80+i()*70){let t=i()<.5?1:-1;if(ga(e,t,r,1))continue;let n=o(e,r,t*(e.half+st-.45));a(i()<.5?`bin`:`mailbox`,n.x,n.z,n.face)}if(e.cls>=1&&n-t>50)for(let i of[1,-1]){let s=o(e,i===1?t+8:n-8,i*(e.half+.5));a(`speedSign`,s.x,s.z,Math.atan2(r[2]*i,r[3]*i)+Math.PI)}for(let c of[1,-1]){let l=c===1?1:2;if(!(e.parking&l)||_a(e)===c)continue;let u=c*(e.half-1.05);for(let a=t+4;a<n-3;a+=6.4){if(i()<.32||ga(e,c,a,2.6))continue;let t=o(e,a,u);if(s.some(e=>Math.hypot(e.x-t.x,e.z-t.z)<30))continue;let n=Math.atan2(r[2]*c,r[3]*c);this.parked.push({x:t.x,z:t.z,heading:n,style:Math.floor(i()*256),color:Math.floor(i()*16777216),link:e.id,m:a,side:c})}if(e.cls===1&&n-t>60){let r=o(e,t+12,c*(e.half+.5));a(`payStation`,r.x,r.z,r.face);for(let r=t+20;r<n-6;r+=12.8){let t=o(e,r,c*(e.half+.45));a(`meter`,t.x,t.z,t.face)}}for(let i=t+6;i<n-4;i+=45){if(ga(e,c,i,1))continue;let t=o(e,i,c*(e.half+.4));a(`signPost`,t.x,t.z,Math.atan2(r[2]*c,r[3]*c)+Math.PI)}}}for(let e of t.junctions){let n=e.legs.map((e,t)=>({g:e,i:t})).filter(({g:e})=>t.links[e.link].cls<=2&&t.links[e.link].a!==t.links[e.link].b);if(!(n.length<3)){for(let{g:s,i:c}of n){let n=t.links[s.link],u=s.out===1?n.setA:n.setB,d=s.out===1?u+.8:n.length-u-.8,f=-s.out,p=o(n,d,f*(n.half+.7)),m=Math.atan2(r[2]*s.out,r[3]*s.out);if(e.signal){let t=a(`signalPole`,p.x,p.z,p.face);ii.forEach((r,i)=>{if(i>0&&n.lanes<2&&n.half<5)return;let o=new z(...r).applyMatrix4(t.m);a(`signalHead`,o.x,o.z,m,{j:e.id,leg:c},o.y)});let r=new z(...ai).applyMatrix4(t.m);s.cross>=0&&a(`walkHead`,r.x,r.z,m+Math.PI/2*f,{j:e.id,leg:c,walk:!0},r.y)}else s.stop&&a(`stopSign`,p.x,p.z,m);if(c%2==0){let e=o(n,s.out===1?u+3.5:n.length-u-3.5,s.out*(n.half+.55));l(e.x,e.z,e.face,16)}if(e.signal||e.cls>=1){let t=o(n,s.out===1?u+2.2:n.length-u-2.2,f*(n.half+st-.5)),r=i();if(r<.45)a(`bin`,t.x,t.z,t.face);else if(r<.62)a(`newsBox`,t.x,t.z,t.face);else if(r<.74&&n.cls>=1){let e=o(n,s.out===1?u+4.5:n.length-u-4.5,f*(n.half+st-.55));a(`bikeRack`,e.x,e.z,e.face+Math.PI/2)}if(e.signal&&s.cross>=0&&i()<.5)for(let e of[-.9,.9]){let t=o(n,s.out===1?u-1.5+e:n.length-u+1.5+e,-f*(n.half+.45));a(`bollard`,t.x,t.z,t.face)}}}if(e.cls>=1||e.signal){let{g:e}=n[0],r=t.links[e.link],i=e.out===1?r.setA:r.setB,s=o(r,e.out===1?Math.max(0,i-1):r.length-Math.max(0,i-1),e.out*(r.half+st-.4));a(`streetSign`,s.x,s.z,s.face)}}}for(let e of s){let n=-1,r=1/0,i=0;for(let a of t.links)if(!(a.cls>2||a.a===a.b))for(let t=1;t<a.points.length;t++){let o=a.points[t-1],s=a.points[t],c=s[0]-o[0],l=s[1]-o[1],u=c*c+l*l||1,d=Math.max(0,Math.min(1,((e.ax-o[0])*c+(e.az-o[1])*l)/u)),f=Math.hypot(o[0]+c*d-e.ax,o[1]+l*d-e.az);f<r&&(r=f,n=a.id,i=a.cum[t-1]+Math.sqrt(u)*d)}if(n<0)continue;let s=t.links[n],c=s.setA+8,l=s.length-s.setB-8,u=l>c?Math.max(c,Math.min(l,i)):s.length/2;for(let t of[1,-1])if(e.type===`bus`){let e=this.busZones.get(s.id)??[];e.push({m:u,side:t}),this.busZones.set(s.id,e);let n=o(s,u,t*(s.half+st-.85));a(`shelter`,n.x,n.z,n.face);let r=o(s,u+2.5,t*(s.half+.7));this.stops.push({x:r.x,z:r.z,face:r.face,type:`bus`})}else{let e=o(s,u,t*(s.half+1.5));a(`platform`,e.x,e.z,e.face,void 0,this.ground.height(e.x,e.z)+xa);let n=o(s,u+3,t*(s.half+.9));this.stops.push({x:n.x,z:n.z,face:n.face,type:`rail`})}}}build(e){let t=this.tiles.get(e),n=this.n,r=this.ground,i=new wa(r),a=this.pt;for(let e of t.links){let t=n.links[e];if(t.cls===5)continue;let o=t.cls===4?0:t.setA,s=t.cls===4?t.length:t.length-t.setB;if(s-o<.2)continue;let c=t.half,l=(e,n,i)=>{On(t,e,a);let o=a[0]-a[3]*n,s=a[1]+a[2]*n;return[o,r.height(o,s)+i,s,e,n]},u=[];for(let e of[1,-1])for(let[n,r]of ma(t,e))u.push(n-.9,n,r,r+.9);let d=Ta(t,o,s,t.cls===3?10:6,u),f=t.cls>=4,p=t.cls<=2?la:0,m=(f?[-c,0,c]:p?[-c,-c+p,0,c-p,c]:[-c,0,c]).map(e=>d.map(t=>l(t,e,xa))),h=va(t);for(let e=0;e<m.length-1;e++){let n=p>0&&(e===0||e===m.length-2);f?i.strip(m[e],m[e+1],Ca.path,J.pavement,-1):i.strip(m[e],m[e+1],n?Ca.gutter:Ca.asphalt[t.cls],n?J.gutter:J.asphalt,n?c:h)}if(!f){if(t.cls!==3)for(let e of[1,-1])this.pavement(i,t,d,e,l);this.markings(i,t,d,l)}}for(let e of t.junctions)this.junction(i,n.junctions[e]);if(!i.pos.length)return null;let o=new Ne(i.geometry(),this.material);return o.receiveShadow=!0,o.name=`street-life:tile`,o}pavement(e,t,n,r,i){let a=t.half,o=st,s=Sn,c=this.pt,l=this.ground,u=e=>r*(a+e),d=[[],[],[],[],[],[]];for(let e of n){let n=s*ha(t,r,e);d[0].push(i(e,u(0),xa)),d[1].push(i(e,u(0),xa+n-.015)),d[2].push(i(e,u(.015),xa+n)),d[3].push(i(e,u(.16),xa+n)),d[4].push(i(e,u(.95),xa+s)),d[5].push(i(e,u(o),xa+s))}for(let i=1;i<n.length;i++){On(t,(n[i]+n[i-1])/2,c);let a=c[3]*r,o=-c[2]*r,s=d[0][i-1],u=d[1][i-1],f=d[0][i],p=d[1][i],m=(e,t)=>[e[0],e[1],e[2],e[3],t];e.wall(m(s,0),m(u,u[1]-s[1]),m(f,0),m(p,p[1]-f[1]),a,o,Ca.kerb,J.kerb);let h=d[5][i-1],g=d[5][i],_=[h[0],l.height(h[0],h[2])-.3,h[2],h[3],h[4]],v=[g[0],l.height(g[0],g[2])-.3,g[2],g[3],g[4]];e.wall(_,h,v,g,-a,-o,Ca.kerb,J.kerb)}let f=e=>e.map(e=>[e[0],e[1],e[2],e[3],.3]);e.strip(f(d[1]),f(d[2]),Ca.kerb,J.kerb),e.strip(f(d[2]),f(d[3]),Ca.kerb,J.kerb),e.strip(d[3],d[4],Ca.pavement,J.pavement,a),e.strip(d[4],d[5],Ca.pavement,J.pavement,a)}markings(e,t,n,r){let i=n[0],a=n[n.length-1],o=a-i;if(o<6)return;let s=(e,t)=>{let r=[e];for(let i of n)i>e+.2&&i<t-.2&&r.push(i);return r.push(t),r},c=(t,n,o,c,l,u)=>{let d=s(Math.max(i,t),Math.min(a,n));d[d.length-1]-d[0]<.02||e.strip(d.map(e=>r(e,o,Sa)),d.map(e=>r(e,c,Sa)),l,u)},l=(e,t,n,r=0,o=0,s=i,l=a)=>{let u=n===Ca.yellow?J.yellow:J.white;if(!r)return c(s,l,e-t/2,e+t/2,n,u);for(let i=s+1.5;i+r<l-1;i+=r+o)c(i,i+r,e-t/2,e+t/2,n,u)},u=(t,n,i,a,o,s,c=J.white)=>{let l=i-t,u=a-n,d=Math.hypot(l,u)||1,f=-u/d*(o/2),p=l/d*(o/2),m=r(t+f,n+p,Sa),h=r(t-f,n-p,Sa),g=r(i+f,a+p,Sa),_=r(i-f,a-p,Sa);e.tri(m,h,_,s,c),e.tri(m,_,g,s,c)},d=Ca.white;if(t.oneway){l(-t.half+.5,.12,Ca.yellow),l(t.half-.5,.15,d),l(-1.7,.12,d,3,9),l(1.7,.12,d,3,9);return}t.cls>=1?(l(-.11,.1,Ca.yellow),l(.11,.1,Ca.yellow)):o>70&&l(0,.1,Ca.yellow,3,9);let f=_a(t);if(t.cls===1)for(let e of[1,-1]){let n=e===1?1:2;if(f===e){let n=t.half-la-fa;l(e*n,.15,d);let r=e*(n+.1),o=e*(t.half-la-.05);c(i,i+10,r,o,Ca.green,J.green),c(a-16,a,r,o,Ca.green,J.green);for(let t=i+22;t<a-22;t+=55){let r=e*(n+fa/2),i=e;for(let e of[-.55,.55]){let n=t+e*i;for(let e=0;e<8;e++){let t=e/8*Math.PI*2,i=(e+1)/8*Math.PI*2;u(n+Math.cos(t)*.32,r+Math.sin(t)*.32,n+Math.cos(i)*.32,r+Math.sin(i)*.32,.06,d)}}u(t-.55*i,r,t,r,.06,d),u(t,r,t+.55*i,r,.06,d),u(t-.2*i,r,t+.05*i,r+.38,.06,d),u(t+.05*i,r+.38,t+.35*i,r+.38,.06,d)}}else if(t.parking&n){l(e*2.5,.1,d);for(let t=i+4;t<a-3;t+=6.4)c(t-.05,t+.05,e*2.5,e*3.15,d,J.white)}}if(t.cls===0&&o>30){for(let e of[1,-1])if(t.parking&(e===1?1:2))for(let n=i+4;n<a-3;n+=6.4)ga(t,e,n)||c(n-.05,n+.05,e*(t.half-2.1),e*(t.half-1.7),d,J.white)}if(t.cls===2)for(let e of[1,-1])l(e*3.1,.12,d,3,9),l(e*6.1,.14,d);if(t.cls===3)for(let e of[1,-1])l(e*3.45,.12,d,3,9),l(e*6.55,.12,d,3,9),l(e*9.1,.15,d);if(t.cls>=1&&t.cls<=2&&o>40)for(let n of[1,-1]){if(this.n.junctions[n===1?t.b:t.a].legs.length<3)continue;let o=t.offsets[n===1?0:1],s=n===1?a-14:i+14;for(let t of o){let i=n*t;u(s-3*n,i,s+.6*n,i,.16,d),e.tri(r(s+.5*n,i-.48,Sa),r(s+.5*n,i+.48,Sa),r(s+2.3*n,i,Sa),d,J.white)}}for(let e of this.busZones.get(t.id)??[]){let n=e.side;if(_a(t)===n)continue;let r=e.m-9,i=e.m+9,a=n*(t.half-la-2.6),o=n*(t.half-la-.1);for(let e=r;e<i;e+=1.2)c(e,Math.min(i,e+.6),a-.06,a+.06,d,J.white);c(r-.08,r+.08,a,o,d,J.white),c(i-.08,i+.08,a,o,d,J.white);let s=n,l=(a+o)/2,f=2.1,p=.46,m=e.m-f/2*s,h=(e,t)=>{let n=(e-1)*.62-p/2;for(let[e,r,i,a]of t)u(m+r*f*s,l+(n+e)*s,m+a*f*s,l+(n+i)*s,.12,d)},g=p;h(0,[[0,0,0,1],[0,1,g*.75,1],[0,.5,g*.75,.5],[0,0,g*.75,0],[g*.75,1,g,.78],[g,.78,g*.75,.5],[g*.75,.5,g,.22],[g,.22,g*.75,0]]),h(1,[[0,1,0,.1],[0,.1,g*.2,0],[g*.2,0,g*.8,0],[g*.8,0,g,.1],[g,.1,g,1]]),h(2,[[g,1,g*.15,1],[g*.15,1,0,.9],[0,.9,0,.6],[0,.6,g*.15,.5],[g*.15,.5,g*.85,.5],[g*.85,.5,g,.4],[g,.4,g,.1],[g,.1,g*.85,0],[g*.85,0,0,0]])}}junction(e,t){let n=this.n,r=this.ground,i=this.pt,a=t.legs.filter(e=>n.links[e.link].cls<=3&&n.links[e.link].a!==n.links[e.link].b);if(a.length<2)return;let o=a.map(e=>{let t=n.links[e.link],r=e.out===1?t.setA:t.setB;On(t,e.out===1?r:t.length-r,i);let a=i[2]*e.out,o=i[3]*e.out,s=t.half,c=t.cls===3||t.cls===4?0:st;return{right:[i[0]-o*s,i[1]+a*s],left:[i[0]+o*s,i[1]-a*s],ro:[i[0]-o*(s+c),i[1]+a*(s+c)],lo:[i[0]+o*(s+c),i[1]-a*(s+c)],u:[a,o],cls:t.cls,leg:e,l:t,set:r}}),s=(e,t,n,r,i)=>{let a=-t[0]*r[1]+t[1]*r[0],o=null;if(Math.abs(a)>.05){let i=n[0]-e[0],s=n[1]-e[1],c=(-i*r[1]+s*r[0])/a,l=(t[0]*s-t[1]*i)/a;c>-1&&c<22&&l>-1&&l<22&&(o=[e[0]-t[0]*c,e[1]-t[1]*c])}let s=[];for(let t=0;t<=i;t++){let r=t/i;if(!o)s.push([e[0]+(n[0]-e[0])*r,e[1]+(n[1]-e[1])*r]);else{let t=1-r;s.push([t*t*e[0]+2*t*r*o[0]+r*r*n[0],t*t*e[1]+2*t*r*o[1]+r*r*n[1]])}}return s},c=(e,t,n=0)=>[e[0],r.height(e[0],e[1])+t,e[1],0,n],l=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n],u=[],d=o.length,f=Sn;for(let n=0;n<d;n++){let r=o[n],i=o[(n+1)%d];u.push(r.right,r.left);let a=s(r.left,r.u,i.right,i.u,8);if(u.push(...a.slice(1,-1)),r.cls<=2&&i.cls<=2&&d>1){let n=s(r.lo,r.u,i.ro,i.u,8),o=e=>a.map((t,r)=>l(t,n[r],e)),u=st,d=o(.015/u),p=o(.16/u);e.strip(a.map(e=>c(e,xa+f-.015,.3)),d.map(e=>c(e,xa+f,.3)),Ca.kerb,J.kerb),e.strip(d.map(e=>c(e,xa+f,.3)),p.map(e=>c(e,xa+f,.3)),Ca.kerb,J.kerb),e.strip(p.map(e=>c(e,xa+f)),n.map(e=>c(e,xa+f)),Ca.pavement,J.pavement,-1);for(let n=1;n<a.length;n++){let r=a[n-1],i=a[n],o=t.x-(r[0]+i[0])/2,s=t.z-(r[1]+i[1])/2,l=Math.hypot(o,s)||1;e.wall(c(r,xa,0),c(r,xa+f-.015,f),c(i,xa,0),c(i,xa+f-.015,f),o/l,s/l,Ca.kerb,J.kerb)}}}let p=Ca.asphalt[Math.min(2,t.cls)],m=e=>c(e,xa),h=[];try{h=v.triangulateShape(u.map(e=>new E(e[0],e[1])),[])}catch{h=[]}let g=0;for(let e=0;e<u.length;e++){let t=u[e],n=u[(e+1)%u.length];g+=t[0]*n[1]-n[0]*t[1]}let _=0;for(let[e,t,n]of h){let r=u[e],i=u[t],a=u[n];_+=Math.abs((i[0]-r[0])*(a[1]-r[1])-(a[0]-r[0])*(i[1]-r[1]))}if(h.length&&Math.abs(_-Math.abs(g))<Math.abs(g)*.05+1)for(let[t,n,r]of h)e.tri(m(u[t]),m(u[n]),m(u[r]),p,J.junction);else{let n=[t.x,r.height(t.x,t.z)+xa,t.z,0,0];for(let t=0;t<u.length;t++)e.tri(n,m(u[t]),m(u[(t+1)%u.length]),p,J.junction)}for(let t of o){if(!t.leg.marked||t.cls>2)continue;let n=t.set,a=t.l,o=t.leg.out,s=Math.max(0,n-1-3.2),c=Math.max(0,n-1),l=(e,t,n=Sa)=>{On(a,o===1?e:a.length-e,i);let s=i[2]*o,c=i[3]*o,l=i[0]-c*t,u=i[1]+s*t;return[l,r.height(l,u)+n,u,o===1?e:a.length-e,t]};for(let t=-a.half+.5;t<a.half-.4;t+=1.1)e.strip([l(s,t),l(c,t)],[l(s,t+.55),l(c,t+.55)],Ca.white,J.crossing);e.strip([l(n-.55,-a.half+.2),l(n-.05,-a.half+.2)],[l(n-.55,-.15),l(n-.05,-.15)],Ca.white,J.white);let u=(s+c)/2;for(let t of[1,-1]){let n=xa+Sn+.004,r=t*(a.half+.18),i=t*(a.half+.8);e.strip([l(u-.75,r,n),l(u+.75,r,n)],[l(u-.75,i,n),l(u+.75,i,n)],Ca.tactile,J.tactile)}}}lampNear(e,t,n){let r=Math.floor(e/ya),i=Math.floor(t/ya);for(let a=-1;a<=1;a++)for(let o=-1;o<=1;o++)for(let s of this.lampTiles.get((r+a)*1e3+i+o)??[]){let r=this.lamps[s];if((r.x-e)**2+(r.z-t)**2<n*n)return!0}return!1}nearestLamps(e,t,n,r,i){n=Math.min(n,this.bestD.length);let a=this.bestD,o=this.bestI,s=0,c=Math.floor(e/ya),l=Math.floor(t/ya);for(let r=-1;r<=1;r++)for(let i=-1;i<=1;i++){let u=this.lampTiles.get((c+r)*1e3+l+i);if(u)for(let r of u){let i=this.lamps[r],c=(i.x-e)**2+(i.z-t)**2;if(c>25600||s===n&&c>=a[s-1])continue;let l=s<n?s++:s-1;for(;l>0&&a[l-1]>c;)a[l]=a[l-1],o[l]=o[l-1],l--;a[l]=c,o[l]=r}}r.length=s,i&&(i.length=s);for(let e=0;e<s;e++){let t=this.lamps[o[e]],n=r[e]??=[0,0,0];n[0]=t.x,n[1]=t.y,n[2]=t.z,i&&(i[e]=o[e])}return r}frontages(e){let n=[],r=this.geo;if(!r)return n;let i=this.n;for(let a of e.buildings){let e=r.buildings[a],o=e.p.map(e=>t(this.center,e)),s=o.length;s>3&&o[0][0]===o[s-1][0]&&o[0][1]===o[s-1][1]&&s--;let c=0;for(let e=0;e<s;e++){let t=o[e],n=o[(e+1)%s];c+=t[0]*n[1]-n[0]*t[1]}let l=e.h>=9;for(let e=0;e<s;e++){let t=o[e],r=o[(e+1)%s];c<0&&([t,r]=[r,t]);let u=r[0]-t[0],d=r[1]-t[1],f=Math.hypot(u,d);if(f<3.5)continue;u/=f,d/=f;let p=d,m=-u,h=(t[0]+r[0])/2,g=(t[1]+r[1])/2,_=!1,v=Math.floor(h/32),y=Math.floor(g/32);for(let e=-1;e<=1&&!_;e++)for(let t=-1;t<=1&&!_;t++)for(let n of this.roadCells.get((v+e)*4096+y+t)??[]){let e=i.links[n];for(let t=1;t<e.points.length;t++){let n=e.points[t-1],r=e.points[t],i=r[0]-n[0],a=r[1]-n[1],o=Math.hypot(i,a)||1;if(Math.abs((i*u+a*d)/o)<.75)continue;let s=Math.max(0,Math.min(1,((h-n[0])*i+(g-n[1])*a)/(o*o))),c=n[0]+i*s-h,l=n[1]+a*s-g,f=Math.hypot(c,l)-e.half;if(c*p+l*m>.5&&f>-1&&f<15){_=!0;break}}if(_)break}if(!_)continue;let b=Math.max(1,Math.round(f/7));for(let i=0;i<b;i++){let o=a*7919+e*131+i*17|0,s=Oa(o),c=Oa(o+40503),u=Oa(o+20973),d=ja[0];for(let e=c,t=0;t<ja.length;t++)if((e-=ja[t][3])<=0||t===ja.length-1){d=ja[t];break}let f=l?.45+.6*u:.15+.12*u;l||(d=ja[0]);let p=i/b,m=(i+1)/b;n.push({ax:t[0]+(r[0]-t[0])*p,az:t[1]+(r[1]-t[1])*p,bx:t[0]+(r[0]-t[0])*m,bz:t[1]+(r[1]-t[1])*m,r:d[0]*f,g:d[1]*f,b:d[2]*f,key:l?s:s*2.2})}}}return n}light(e,t,n,r,i,a,o,s=2){let c=this.u.lifeFieldBox?.value;if(!c||!this.u.lifeField||r<.03||n<=0){c&&(c.w=0),this.fieldKey=``,this.lampGlow.begin(),this.lampGlow.end();return}let l=2*n/Ea,u=Math.floor((e-n)/l)*l,d=Math.floor((t-n)/l)*l,f=2*n,p=Math.floor(u/ya),m=Math.floor((u+f)/ya),h=Math.floor(d/ya),g=Math.floor((d+f)/ya),_=0,v=performance.now();for(let e=p;e<=m;e++)for(let t=h;t<=g;t++){let n=this.tiles.get(e*1e3+t);n&&(!n.front&&performance.now()-v<s&&(n.front=this.frontages(n)),n.front&&(_+=n.front.length))}let y=Aa(i),b=u+`,`+d+`,`+f+`,`+Math.round(r*60)+`,`+Math.round(y*60)+`,`+_+`,`+o.join(` `);if(b===this.fieldKey)return;this.fieldKey=b,c.set(u,d,1/f,1);let x=this.u.lifeLampColor?.value,S=x?.r??1,C=x?.g??.84,w=x?.b??.64,T=this.field,E=0;for(let e=p;e<=m;e++)for(let t=h;t<=g;t++)E+=this.lampTiles.get(e*1e3+t)?.length??0;let D=Na(T.lamps,`lamp`,4,E),O=Na(T.lamps,`tint`,3,E),k=D.array,A=O.array,j=120*r,M=1.4+.9*a,N=r*(.3+.55*a),P=0;this.lampGlow.begin();for(let e=p;e<=m;e++)for(let t=h;t<=g;t++)for(let n of this.lampTiles.get(e*1e3+t)??[]){let e=this.lamps[n];e.x<u||e.z<d||e.x>u+f||e.z>d+f||(this.lampGlow.push(e.x,e.y-.1,e.z,M,S*N,C*N,w*N),o.includes(n)||(k[P*4]=e.x,k[P*4+1]=e.z,k[P*4+2]=e.y-e.g,A[P*3]=S*j,A[P*3+1]=C*j,A[P*3+2]=w*j,P++))}this.lampGlow.end(),T.lamps.instanceCount=P,D.needsUpdate=O.needsUpdate=!0;let F=Na(T.spill,`seg`,4,_),ee=Na(T.spill,`spill`,3,_),I=F.array,te=ee.array;P=0;for(let e=p;e<=m;e++)for(let t=h;t<=g;t++)for(let n of this.tiles.get(e*1e3+t)?.front??[])n.key>y||(I[P*4]=n.ax,I[P*4+1]=n.az,I[P*4+2]=n.bx,I[P*4+3]=n.bz,te[P*3]=n.r*r,te[P*3+1]=n.g*r,te[P*3+2]=n.b*r,P++);T.spill.instanceCount=P,F.needsUpdate=ee.needsUpdate=!0,T.dirty=!0}renderField(e){this.field.render(e)}update(e,t,n,r,i=4){let a=n>0;if(this.group.visible=a,!a)return;let o=0,s=this.missing;s.length=0;for(let[r,i]of this.tiles){let a=Math.hypot(i.x-e,i.z-t)-ya*.71,c=a<n;c&&!i.mesh&&s.push([a,r]),i.mesh&&(i.mesh.visible=c),c&&i.mesh&&o++}this.visibleTiles=o,s.sort((e,t)=>e[0]-t[0]);let c=performance.now();for(let[,e]of s){let t=this.tiles.get(e);if(t.mesh=this.build(e)??new Ne,t.mesh.visible=!0,this.group.add(t.mesh),performance.now()-c>i)break}let l=Math.min(n,420);if(Math.hypot(e-this.lastX,t-this.lastZ)>15||Math.abs(l-this.lastR)>20){this.lastX=e,this.lastZ=t,this.lastR=l;for(let[n,{mesh:r,list:i}]of this.props){let a=ba.has(n)?l:Math.min(l,210),o=r.ids??=[],s=0;for(let n of i)Math.abs(n.x-e)>a||Math.abs(n.z-t)>a||(r.setMatrixAt(s,n.m),o[s]=n,s++);r.count=s,r.instanceMatrix.needsUpdate=!0}}let u=this.u.lifeNight.value,d=this.u.lifeWet.value,f=this.signalGlow;f.begin();let p=u*(.45+1.1*d),m=.75+.75*d;for(let n of Da){let i=this.props.get(n);if(!i)continue;let a=i.mesh.ids;if(!a)continue;let o=i.mesh.geometry.getAttribute(`signal`),s=o.array;for(let n=0;n<i.mesh.count;n++){let i=a[n],o=this.n.junctions[i.j],c=o.legs[i.leg];if(!o.signal)continue;let l=-1;if(i.walk){let e=jn(o.signal,c.phase,r)===0&&Mn(o.signal,1-c.phase,r)>8;s[n*4]=+!e,s[n*4+3]=+!!e,l=e?4:3}else{let e=jn(o.signal,c.phase,r);s[n*4]=+(e===0),s[n*4+1]=+(e===1),s[n*4+2]=+(e===2),l=e}if(p<.02||l<0||(i.x-e)**2+(i.z-t)**2>67600)continue;let[u,d,h]=Ra[l],g=this.v3.set(u,d,h).applyMatrix4(i.m),_=za[l];f.push(g.x,g.y,g.z,i.walk?m*.6:m,_[0]*p,_[1]*p,_[2]*p)}o.needsUpdate=!0}f.end()}dispose(){for(let e of this.tiles.values())e.mesh?.geometry.dispose();this.material.dispose();let e=new Set;for(let{mesh:t}of this.props.values())t.geometry.dispose(),e.add(t.material);for(let t of e)t.dispose();this.field.dispose(),this.lampGlow.dispose(),this.signalGlow.dispose(),this.u.lifeField?.value===this.field.target.texture&&(this.u.lifeField.value=null),this.u.lifeFieldBox&&(this.u.lifeFieldBox.value.w=0)}},Ra=[[0,-.31,.17],[0,-.66,.17],[0,-1.01,.17],[-.05,.08,.25],[.09,.08,.25]],za=[[1,.08,.03],[1,.42,.04],[.06,1,.5],[1,.4,.06],[.8,.92,1]],Ba=(e,t,n)=>e+(t-e)*n,Va=(e,t,n)=>Math.min(n,Math.max(t,e)),Ha=(e,t,n)=>{let r=Va((n-e)/(t-e),0,1);return r*r*(3-2*r)},Ua=class{segs=[];constructor(e){let t=e.filter(e=>Number.isFinite(e[0])&&Number.isFinite(e[1])).sort((e,t)=>e[0]-t[0]),n=[];for(let e of t)(!n.length||e[0]>n[n.length-1][0]+1e-6)&&n.push([e[0],e[1]]);let r=t.filter((e,n)=>n===0||e[0]>t[n-1][0]+1e-6).map(e=>e[2]??0);n.length===1&&n.push([n[0][0]+1,n[0][1]]);let i=n[0];for(let e=1;e<n.length;e++){let t=n[e],a=e<n.length-1?r[e]:0;if(a>0){let r=n[e+1],o=Math.min(a,(t[0]-i[0])*.5,(t[0]-n[e-1][0])*.5),s=Math.min(a,(r[0]-t[0])*.5),c=[t[0]-o,t[1]+(n[e-1][1]-t[1])*o/(t[0]-n[e-1][0])],l=[t[0]+s,t[1]+(r[1]-t[1])*s/(r[0]-t[0])];c[0]>i[0]+1e-7&&this.segs.push({z0:i[0],z1:c[0],a:i,k:null,b:c}),this.segs.push({z0:c[0],z1:l[0],a:c,k:t,b:l}),i=l}else this.segs.push({z0:i[0],z1:t[0],a:i,k:null,b:t}),i=t}}at(e){let t=this.segs;if(e<=t[0].z0)return t[0].a[1];if(e>=t[t.length-1].z1)return t[t.length-1].b[1];let n=0,r=t.length-1;for(;n<r;){let i=n+r>>1;t[i].z1<e?n=i+1:r=i}let i=t[n];if(!i.k)return i.a[1]+(i.b[1]-i.a[1])*(e-i.z0)/(i.z1-i.z0||1);let a=i.a[0]-2*i.k[0]+i.b[0],o=2*(i.k[0]-i.a[0]),s=i.a[0]-e,c;if(Math.abs(a)<1e-9)c=-s/o;else{let e=Math.sqrt(Math.max(0,o*o-4*a*s));c=(-o+e)/(2*a),(c<-1e-6||c>1+1e-6)&&(c=(-o-e)/(2*a))}return c=Va(c,0,1),(1-c)**2*i.a[1]+2*c*(1-c)*i.k[1]+c*c*i.b[1]}};function Wa(e){let t=e.length/2,n=t,r=t,i=e.face===`bus`,a=n-e.cornerF,o=-r+e.cornerR,s=e.r+.07,c=Math.abs(e.front)<t&&Math.abs(e.rear)<t,l=e.beltRear??e.deck,u=new Ua(i?[[-r,e.tail[1]],[-r+.6,l,.3],[n-.6,e.cowlY,.3],[n,e.nose[1]]]:[[-r,e.tail[1]],[Ba(-r,e.back,.4),Ba(e.tail[1],l,.8),.2],[e.back,l,.3],[e.cowl,e.cowlY,.4],[Ba(e.cowl,n,.6),Ba(e.cowlY,e.nose[1],.42),.3],[n,e.nose[1]]]),d=new Ua(c?[[-r,e.tail[0]],[Math.max(-r+.15,e.rear-s-.12),e.sill,.3],[Math.min(n-.15,e.front+s+.12),e.sill,.3],[n,e.nose[0]]]:[[-r,e.tail[0]],[-r+Math.max(.15,e.cornerR),e.sill,.1],[n-Math.max(.15,e.cornerF),e.sill,.1],[n,e.nose[0]]]),f=new Ua(c?[[-r,e.tail[0]-.03],[Math.max(-r+.3,e.rear-.3),e.clear,.3],[Math.min(n-.3,e.front+.3),e.clear,.3],[n,e.nose[0]-.03]]:[[-r,e.clear],[n,e.clear]]),p=e.hood??.035,m=new Ua(i?[[-r,e.roof+e.crown],[n,e.roof+e.crown]]:[[e.back,u.at(e.back)+.02],[e.roofEnd,e.roof+e.crown*.86,.32],[e.top,e.roof+e.crown,.16],[e.cowl,u.at(e.cowl)+p]]),h=new Ua(i?[[-r,1],[n,1]]:[[e.back,0],[e.roofEnd,1,.1],[e.top,1,.1],[e.cowl,0]]),g=e.sweep?.[0]??(e.face===`van`?.08:.13),_=e.sweep?.[1]??.05,v=e.face??`car`,y=e.joints?.[0],b=e.joints?.[1],x=e.rake??0,S=[.1,.07,.03,.008,0,.004,.008,.07+x,.1+x,.13+x,.14+x,.13+x],C=Float64Array.from(y?Array(12).fill(0):v===`bus`?S:v===`van`?[.22,.15,.07,.02,0,.02,.05,g,g+.01,g+.02,g+.02,g+.02]:[.3,.2,.1,.03,0,.025,.07,g,g+.01,g+.02,g+.02,g+.02]),w=Float64Array.from(b?Array(12).fill(0):e.rearFace===`cab`?S:v===`car`?[.25,.16,.07,.02,0,.015,.04,_,_+.01,_+.02,_+.02,_+.02]:[.15,.1,.05,.01,0,.005,.01,_,_+.03,_+.06,_+.07,_+.06]);for(let t of[C,w])for(let n=0;n<12;n++)t[n]=Math.min(t[n],(t===C?e.cornerF:e.cornerR)*.8);return{s:e,hf:n,hr:r,z0f:a,z0r:o,nF:e.planN?.[0]??(v===`car`?2.6:v===`van`?3.4:4),nR:e.planN?.[1]??(v===`car`?2.8:5),belt:u,bot:d,floor:f,cabin:m,g:h,sf:C,sr:w,box:i}}function Ga(e,t,n){let r=e.s;return e.box?e.cabin.at(t):t>=r.cowl?n+(r.hood??.035):t<=r.back?n+.02:e.cabin.at(t)}function Ka(e,t){return e.box?1:Va(e.g.at(t),0,1)}var qa=12;function Ja(e,t,n,r){let i=e.s,a=i.width/2,o=e.belt.at(t),s=Math.min(e.bot.at(t),o-.06),c=Math.min(e.floor.at(t),s-.02),l=Ka(e,t),u=o-s,d=Math.min(.11,(i.shoulder??.13)*u),f=Ga(e,t,o);n[0]=0,r[0]=c,n[1]=a-.16,r[1]=c+.008,n[2]=a-.05,r[2]=s,n[3]=a-.012,r[3]=s+.22*u,n[4]=a,r[4]=s+.56*u,n[5]=a-.005,r[5]=o-d,n[6]=a-i.tuck,r[6]=o;let p=o+(i.roof-o)*l;n[7]=a-i.tuck-Ba(.045,i.tumble,l),r[7]=Ba(o+.008,p,l);let m=e.box?0:Ha(i.top-.04,i.top+.1,t)*(1-Ha(i.cowl-.06,i.cowl,t));n[8]=n[7]-(.026+.05*m)*l-.006*(1-l),r[8]=r[7]+(.028+.012*m)*l+.004;let h=Math.max(f,r[8]+.004);n[9]=n[8]*.62,r[9]=h-(h-r[8])*.14,n[10]=0,r[10]=h,n[11]=-n[9],r[11]=r[9]}function Ya(e,t,n){let r=0,i=0;for(let[n,i]of t.S)r+=e[n]*i;for(let[n,r]of t.E)i+=e[n]*r;return t.C<0?r+(i-r)*n:(1-n)**2*r+2*n*(1-n)*e[t.C]+n*n*i}function Xa(e,t){let n=e.length-1;if(n===1)return[{S:[[e[0],1]],C:-1,E:[[e[1],1]],t1:1}];let r=[],i=t?n:n-1;for(let a=1;a<=i;a++){let i=a===1?[[e[0],1]]:[[e[a-1],.5],[e[a],.5]],o,s=1;t&&a===n?(o=[[e[n],.5],[11,.5]],s=.5):o=a===n-1&&!t?[[e[n],1]]:[[e[a],.5],[e[a+1],.5]],r.push({S:i,C:e[a],E:o,t1:s})}return r}var Za={lower:0,shoulder:1,glass:2,rail:3,roof:4},Qa=[[[0,1,2,3,4,5],!1],[[5,6],!1],[[6,7],!1],[[7,8],!1],[[8,9,10],!0]];function $a(e){let t=e===`near`?[[1,2,1,2],[1],[1],[1],[2,2]]:e===`mid`?[[1,1,1,1],[1],[1],[1],[1,2]]:[[1,1,1,1],[1],[1],[1],[1,1]],n=[];return Qa.forEach(([r,i],a)=>{let o=Xa(r,i),s=t[a];e===`far`&&a===0&&(o=Xa([0,2,5],!1),s=[1,1]),n.push({sp:o[0],t:0,group:a}),o.forEach((e,t)=>{let r=s[Math.min(t,s.length-1)];for(let t=1;t<=r;t++)n.push({sp:e,t:e.t1*t/r,group:a})})}),n}function eo(e,t){if(e.face!==`bus`&&t>=e.cowl-.012)return!1;if(e.windows===`cab`)return t>e.pillarB+.055&&t<e.cowl-.012;if(t<=e.glassEnd||Math.abs(t-e.pillarB)<.055||e.pillarC!==void 0&&Math.abs(t-e.pillarC)<.06)return!1;for(let n of e.pillars??[])if(Math.abs(t-n)<.05)return!1;return!0}function to(e){if(e.face===`bus`)return[];let t=e.r+.07,n=[Math.min(e.cowl-.02,e.front-t-.04)];return e.windows===`all`&&e.bed===void 0?n.push(e.pillarB+.045,e.pillarB-.045,e.rear+t+.06):n.push(e.pillarB+.04),e.face===`van`&&n.push(e.pillarB-1.45),n.filter(t=>t<e.length/2-e.cornerF&&t>-e.length/2+e.cornerR)}function no(e,t){let n=Wa(e),r=t===`near`?6:t===`mid`?3:1,i=[];for(let e=0;e<r;e++)i.push({kind:-1,v:Math.PI/2*(1-e/r)});let a=[n.z0r,n.z0f];if(t===`far`&&n.box||a.push(e.cowl,e.top,e.roofEnd,e.back),t===`near`){a.push(e.glassEnd,e.pillarB-.055,e.pillarB+.055),e.pillarC!==void 0&&a.push(e.pillarC-.06,e.pillarC+.06);for(let t of e.pillars??[])a.push(t-.05,t+.05)}if(t!==`far`){let n=e.r+.07,r=t===`near`?7:3;for(let t of[e.front,e.rear])if(!(Math.abs(t)>e.length/2)){for(let e=0;e<=r;e++)a.push(t+n*Math.cos(Math.PI*e/r));a.push(t+n+.04,t-n-.04)}t===`near`&&a.push(...to(e)),e.bed!==void 0&&a.push(e.back-.02)}let o=a.filter(e=>e>=n.z0r-1e-9&&e<=n.z0f+1e-9).sort((e,t)=>e-t),s=[];for(let e of o)(!s.length||e-s[s.length-1]>.012)&&s.push(e);s[s.length-1]<n.z0f-1e-9&&(s[s.length-1]=n.z0f);let c=t===`near`?e.length>8?.4:.24:t===`mid`?e.length>8?1.2:.6:1/0,l=[s[0]];for(let e=1;e<s.length;e++){let t=s[e]-s[e-1],n=Number.isFinite(c)?Math.ceil(t/c-1e-6):1;for(let r=1;r<=n;r++)l.push(s[e-1]+t*r/n)}for(let e of l)i.push({kind:0,v:e});for(let e=1;e<=r;e++)i.push({kind:1,v:Math.PI/2*(e/r)});return i}var ro=new Float64Array(qa),io=new Float64Array(qa);function ao(e,t,n,r,i,a){let o,s=1;if(t===0)o=n;else{let a=t>0?e.nF:e.nR,c=Va(Math.sin(n),0,1)**(2/a);s=n>=Math.PI/2-1e-9?0:Va(Math.cos(n),0,1)**(2/a);let l=Ya(t>0?e.sf:e.sr,r,i);o=t>0?e.z0f+Math.max(.005,e.hf-l-e.z0f)*c:e.z0r-Math.max(.005,e.z0r+e.hr-l)*c}return Ja(e,o,ro,io),a[0]=Ya(ro,r,i)*s,a[1]=Ya(io,r,i),a[2]=o,a}function oo(e,t){let n=[];return e.rows.forEach((e,r)=>e.group===t&&n.push(r)),n}function so(e,t){let n=Wa(e),r=no(e,t),i=$a(t),a=r.length,o=i.length,s=new Float64Array(a*o*3),c=new Float64Array(a*o*3),l=new Uint8Array(a*o),u=[0,0,0],d=[0,0,0],f=[0,0,0];for(let e=0;e<a;e++){let{kind:t,v:a}=r[e];for(let r=0;r<o;r++){let{sp:l,t:p}=i[r],m=(e*o+r)*3;ao(n,t,a,l,p,f),s[m]=f[0],s[m+1]=f[1],s[m+2]=f[2];let h=.015;ao(n,t,a,l,Math.min(l.t1,p+h),u),ao(n,t,a,l,Math.max(0,p-h),d);let g=u[0]-d[0],_=u[1]-d[1],v=u[2]-d[2];if(t===0)ao(n,0,a+.008,l,p,u),ao(n,0,a-.008,l,p,d);else{let e=Math.min(Math.PI/2,a+.006),r=Math.max(0,a-.006);ao(n,t,t>0?e:r,l,p,u),ao(n,t,t>0?r:e,l,p,d)}let y=u[0]-d[0],b=u[1]-d[1],x=u[2]-d[2],S=_*x-v*b,C=v*y-g*x,w=g*b-_*y;f[0]<1e-6&&(S=0);let T=Math.hypot(S,C,w)||1;c[m]=S/T,c[m+1]=C/T,c[m+2]=w/T}let l=Ka(n,r[e].kind===0?r[e].v:r[e].kind>0?n.hf:-n.hr),p=[.45,Ba(.35,0,l),Ba(.55,0,l),Ba(.4,n.box?.5:.35,l)];for(let t=1;t<o;t++){let n=i[t-1].group;if(n===i[t].group)continue;let r=p[n],a=(e*o+t-1)*3,s=(e*o+t)*3,l=[c[a],c[a+1],c[a+2]],u=[c[s],c[s+1],c[s+2]];for(let[e,t,n]of[[a,l,u],[s,u,l]]){let i=t[0]+r*n[0],a=t[1]+r*n[1],o=t[2]+r*n[2],s=Math.hypot(i,a,o)||1;c[e]=i/s,c[e+1]=a/s,c[e+2]=o/s}}}for(let e of[0,a-1])for(let t=0;t<o;t++){let n=(e*o+t)*3;if(!(Math.hypot(c[n],c[n+1],c[n+2])>.5))for(let r=1;r<o;r++){let a=[t-r,t+r].find(n=>n>=0&&n<o&&i[n].group===i[t].group&&Math.hypot(c[(e*o+n)*3],c[(e*o+n)*3+1],c[(e*o+n)*3+2])>.5);if(a!==void 0){c.copyWithin(n,(e*o+a)*3,(e*o+a)*3+3);break}}}let p={P:n,st:r,rows:i,ns:a,nr:o,pos:s,nrm:c,flag:l,arches:[]};return co(p),p}function co(e){let{P:t,ns:n,nr:r,pos:i,nrm:a,flag:o}=e,s=t.s,c=s.r+.07,l=s.width/2-s.tread-.12,u=oo(e,Za.lower);for(let t of[s.front,s.rear]){let d=[];if(e.arches.push(d),!(Math.abs(t)>s.length/2))for(let e=0;e<n;e++){let n=t=>(e*r+t)*3,f=e=>Math.hypot(i[n(e)+1]-s.r,i[n(e)+2]-t),p=e=>i[n(e)]>l-1e-6&&f(e)<c,m=-1;for(let e=u.length-1;e>=0;e--)if(p(u[e])){m=e;break}if(m<0)continue;let h=m;for(;h>0&&p(u[h-1]);)h--;let g=u[m],_=m+1<u.length?u[m+1]:g,v=0;if(_!==g){let e=f(g),t=f(_);v=Va((c-e)/(t-e||1),0,1)}let y=[0,0,0,0,0,0];for(let e=0;e<3;e++)y[e]=Ba(i[n(g)+e],i[n(_)+e],v),y[e+3]=Ba(a[n(g)+e],a[n(_)+e],v);let b=Math.hypot(y[3],y[4],y[5])||1;for(let e=3;e<6;e++)y[e]/=b;d.push([...y,e]);let x=u[h],S=h>0?u[h-1]:x,C=[l,Math.min(i[n(S)+1],i[n(x)+1]),i[n(x)+2]];for(let t=h;t<=m;t++){let s=u[t],c=n(s),l=t===h&&m>h,d=l?C:y;i[c]=d[0],i[c+1]=d[1],i[c+2]=d[2],l||(a[c]=y[3],a[c+1]=y[4],a[c+2]=y[5]),o[e*r+s]=l?1:2}m===h&&h>0&&(o[e*r+u[h-1]]=1)}}}function lo(e,t,n,r){let{P:i,nr:a,pos:o,flag:s,st:c}=e,l=i.s,u=e.rows[n].group,d=[(t*a+n)*3,(t*a+n+1)*3,((t+1)*a+n+1)*3,((t+1)*a+n)*3];if(u===Za.lower&&(s[t*a+n]===1||s[(t+1)*a+n]===1))return`liner`;let f=0,p=0,m=0;for(let e of d)f+=o[e]/4,p+=o[e+1]/4,m+=o[e+2]/4;let h=c[t].kind===0?c[t+1].kind:c[t].kind,g=l.face??`car`;if(u===Za.lower)return p<i.floor.at(m)+.04&&f<l.width/2-.1?`liner`:l.cladding&&p<i.bot.at(m)+.15?`trim`:`paint`;if(u===Za.shoulder)return`paint`;let _=Ka(i,m);if(u===Za.glass){if(h>0&&g===`bus`&&!l.joints?.[0]||h<0&&l.rearFace===`cab`&&!l.joints?.[1])return Math.abs(f)<l.width/2-.22?`glass`:`trim`;if(h!==0&&i.box)return`paint`;if(_>.02){if(eo(l,m))return`glass`;if(l.windows===`all`&&Math.abs(m-l.pillarB)<.06||i.box&&m>l.glassEnd)return`trim`}return`paint`}return l.bed!==void 0&&r===`near`&&m<l.back-.01?`skip`:u===Za.rail?i.box&&eo(l,m)&&h===0?`trim`:`paint`:!i.box&&_>.02&&(m>l.top+(l.header??0)+.004&&m<l.cowl-.004||l.windows===`all`&&m<l.roofEnd-.004&&m>l.back+.004)?`glass`:`paint`}var uo={color:723981,paint:-3},fo={color:1118740,paint:-1},po={color:791062,paint:-1},mo={paint:1},ho={color:0xc9ccd0,paint:-2},go={paint:mo,glass:po,trim:fo,liner:uo};function _o(e,t,n=!1){let{ns:r,nr:i,pos:a,nrm:o,rows:s}=e,c=new Map,l=e=>{let t=c.get(e);return t||c.set(e,t={p:[],n:[]}),t};for(let c=0;c<r-1;c++)for(let r=0;r<i-1;r++){if(s[r].group!==s[r+1].group)continue;let u=lo(e,c,r,t);if(u===`skip`&&!n)continue;let d=(c*i+r)*3,f=(c*i+r+1)*3,p=((c+1)*i+r+1)*3,m=((c+1)*i+r)*3,h=l(u);for(let e of[[d,f,p],[d,p,m]]){let[t,n,r]=e,i=a[n]-a[t],s=a[n+1]-a[t+1],c=a[n+2]-a[t+2],l=a[r]-a[t],u=a[r+1]-a[t+1],d=a[r+2]-a[t+2];if(!(Math.hypot(s*d-c*u,c*l-i*d,i*u-s*l)<1e-9)&&!(Math.abs(a[t])<1e-7&&Math.abs(a[n])<1e-7&&Math.abs(a[r])<1e-7))for(let i of[1,-1]){let s=i>0?e:[t,r,n];for(let e of s)h.p.push(a[e]*i,a[e+1],a[e+2]),h.n.push(o[e]*i,o[e+1],o[e+2])}}}return c}function vo(e,t,n,r){for(let[i,a]of _o(e,r))i!==`skip`&&(i===`glass`&&n?n.soup(a.p,a.n,{...po,paint:-1}):t.soup(a.p,a.n,go[i]))}var yo=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],bo=e=>{let t=Math.hypot(e[0],e[1],e[2])||1;return[e[0]/t,e[1]/t,e[2]/t]},xo=class{sh;o;sym;cells=[];grid=new Map;cell;a0;b0;A;B;D;u;v;d;constructor(e,t,n,r,i,a=!1){this.sh=e,this.o=t,this.sym=a,this.d=bo(n);let o=bo(r);o=bo([o[0]-this.d[0]*yo(o,this.d),o[1]-this.d[1]*yo(o,this.d),o[2]-this.d[2]*yo(o,this.d)]),this.u=o;let s=[this.d[1]*o[2]-this.d[2]*o[1],this.d[2]*o[0]-this.d[0]*o[2],this.d[0]*o[1]-this.d[1]*o[0]];s[1]<0&&(s=[-s[0],-s[1],-s[2]]),this.v=s;let{ns:c,nr:l,pos:u,nrm:d,rows:f}=e,p=c*l;this.A=new Float64Array(p),this.B=new Float64Array(p),this.D=new Float64Array(p);for(let e=0;e<p;e++){let n=[u[e*3]-t[0],u[e*3+1]-t[1],u[e*3+2]-t[2]];this.A[e]=yo(n,this.u),this.B[e]=yo(n,this.v),this.D[e]=yo(n,this.d)}let[m,h,g,_]=i,v=a?Math.min(0,m):m;this.a0=v-.05,this.b0=h-.05,this.cell=Math.max(.02,Math.max(g-v,_-h)/24);for(let e=0;e<c-1;e++)for(let t=0;t<l-1;t++){if(f[t].group!==f[t+1].group)continue;let n=[e*l+t,e*l+t+1,(e+1)*l+t+1,(e+1)*l+t],r=0;for(let e of n)r+=d[e*3]*this.d[0]+d[e*3+1]*this.d[1]+d[e*3+2]*this.d[2];if(r<.2)continue;let i=1/0,a=-1/0,o=1/0,s=-1/0;for(let e of n)i=Math.min(i,this.A[e]),a=Math.max(a,this.A[e]),o=Math.min(o,this.B[e]),s=Math.max(s,this.B[e]);if(a<this.a0||i>g+.05||s<this.b0||o>_+.05)continue;let c=this.cells.length/4;this.cells.push(...n);let u=Math.floor((i-this.a0)/this.cell),p=Math.floor((a-this.a0)/this.cell),m=Math.floor((o-this.b0)/this.cell),h=Math.floor((s-this.b0)/this.cell);for(let e=Math.max(0,u);e<=Math.min(p,4e3);e++)for(let t=Math.max(0,m);t<=Math.min(h,4e3);t++){let n=e*4096+t,r=this.grid.get(n);r||this.grid.set(n,r=[]),r.push(c)}}}hit(e,t,n=0){let r=!1;this.sym&&e<0&&(e=-e,r=!0);let i=Math.floor((e-this.a0)/this.cell)*4096+Math.floor((t-this.b0)/this.cell),a=this.grid.get(i);if(!a)return null;let{pos:o,nrm:s}=this.sh,c=-1/0,l=null;for(let r of a){let i=this.cells.slice(r*4,r*4+4);for(let[r,a,u]of[[i[0],i[1],i[2]],[i[0],i[2],i[3]]]){let i=this.A[r],d=this.B[r],f=this.A[a]-i,p=this.B[a]-d,m=this.A[u]-i,h=this.B[u]-d,g=f*h-p*m;if(Math.abs(g)<1e-12)continue;let _=e-i,v=t-d,y=(_*h-v*m)/g,b=(f*v-p*_)/g,x=1-y-b;if(x<-1e-6||y<-1e-6||b<-1e-6)continue;let S=x*this.D[r]+y*this.D[a]+b*this.D[u];if(S<=c)continue;c=S;let C=[0,0,0],w=[0,0,0];for(let e=0;e<3;e++)C[e]=x*o[r*3+e]+y*o[a*3+e]+b*o[u*3+e],w[e]=x*s[r*3+e]+y*s[a*3+e]+b*s[u*3+e];let T=bo(w);l=[C[0]+T[0]*n,C[1]+T[1]*n,C[2]+T[2]*n,T[0],T[1],T[2]]}}return l&&r&&(l[0]=-l[0],l[3]=-l[3]),l}};function Y(e,t,n,r,i,a=3){let o=[];i=Math.min(i,n/2,r/2);let s=[[e+n/2-i,t-r/2+i,-Math.PI/2],[e+n/2-i,t+r/2-i,0],[e-n/2+i,t+r/2-i,Math.PI/2],[e-n/2+i,t-r/2+i,Math.PI]];for(let[e,t,n]of s)for(let r=0;r<=a;r++){let s=n+Math.PI/2*r/a;o.push([e+Math.cos(s)*i,t+Math.sin(s)*i])}return o}function So(e,t,n=3){let r=[],i=e.length;for(let a=0;a<i;a++){let o=e[a],s=e[(a+i-1)%i],c=e[(a+1)%i],l=Math.hypot(s[0]-o[0],s[1]-o[1]),u=Math.hypot(c[0]-o[0],c[1]-o[1]),d=Math.min(t,l*.45),f=Math.min(t,u*.45),p=[o[0]+(s[0]-o[0])*d/l,o[1]+(s[1]-o[1])*d/l],m=[o[0]+(c[0]-o[0])*f/u,o[1]+(c[1]-o[1])*f/u];for(let e=0;e<=n;e++){let t=e/n;r.push([(1-t)**2*p[0]+2*t*(1-t)*o[0]+t*t*m[0],(1-t)**2*p[1]+2*t*(1-t)*o[1]+t*t*m[1]])}}return r}function Co(e,t){let n=e.reduce((t,n)=>[t[0]+n[0]/e.length,t[1]+n[1]/e.length],[0,0]);return e.map(([e,r])=>{let i=Math.hypot(e-n[0],r-n[1])||1;return[e+(e-n[0])/i*t,r+(r-n[1])/i*t]})}function X(e,t=3,n=.05){let r=[];for(let t=0;t<e.length;t++){let i=e[t],a=e[(t+1)%e.length],o=Math.max(1,Math.ceil(Math.hypot(a[0]-i[0],a[1]-i[1])/n));for(let e=0;e<o;e++)r.push([Ba(i[0],a[0],e/o),Ba(i[1],a[1],e/o)])}let i=r.reduce((e,t)=>[e[0]+t[0]/r.length,e[1]+t[1]/r.length],[0,0]),a=[[i[0],i[1]]],o=r.length;for(let e=1;e<=t;e++)for(let n of r)a.push([Ba(i[0],n[0],e/t),Ba(i[1],n[1],e/t)]);let s=[];for(let e=0;e<o;e++)s.push(0,1+e,1+(e+1)%o);for(let e=1;e<t;e++)for(let t=0;t<o;t++){let n=1+(e-1)*o+t,r=1+(e-1)*o+(t+1)%o,i=1+e*o+t,a=1+e*o+(t+1)%o;s.push(n,i,a,n,a,r)}return{pts:a,tris:s}}function wo(e,t,n=.05){let r=[];for(let t=0;t<e.length-1;t++){let i=e[t],a=e[t+1],o=Math.max(1,Math.ceil(Math.hypot(a[0]-i[0],a[1]-i[1])/n));for(let e=0;e<o;e++)r.push([Ba(i[0],a[0],e/o),Ba(i[1],a[1],e/o)])}r.push(e[e.length-1]);let i=[],a=[];for(let e=0;e<r.length;e++){let n=r[Math.max(0,e-1)],o=r[Math.min(r.length-1,e+1)],s=o[0]-n[0],c=o[1]-n[1],l=Math.hypot(s,c)||1,u=-c/l*(t/2),d=s/l*(t/2);if(i.push([r[e][0]+u,r[e][1]+d],[r[e][0]-u,r[e][1]-d]),e){let t=e*2;a.push(t-2,t-1,t+1,t-2,t+1,t)}}return{pts:i,tris:a}}function Z(e,t,n,r,i,a=!1,o){let s=n.pts.map(([e,n])=>t.hit(e,n,i)),c=[],l=[];for(let e=0;e<n.tris.length;e+=3){let t=[s[n.tris[e]],s[n.tris[e+1]],s[n.tris[e+2]]];if(!t[0]||!t[1]||!t[2])continue;let[r,i,a]=t,o=(i[1]-r[1])*(a[2]-r[2])-(i[2]-r[2])*(a[1]-r[1]),u=(i[2]-r[2])*(a[0]-r[0])-(i[0]-r[0])*(a[2]-r[2]),d=(i[0]-r[0])*(a[1]-r[1])-(i[1]-r[1])*(a[0]-r[0]);if(Math.hypot(o,u,d)<1e-12)continue;let f=o*(r[3]+i[3]+a[3])+u*(r[4]+i[4]+a[4])+d*(r[5]+i[5]+a[5])>=0?[r,i,a]:[r,a,i];for(let e of f)c.push(e[0],e[1],e[2]),l.push(e[3],e[4],e[5])}if(c.length&&(a!==`only`&&e.soup(c,l,r),a)){let t=[],n=[];for(let e=0;e<c.length;e+=9)for(let r of[0,2,1])t.push(-c[e+r*3],c[e+r*3+1],c[e+r*3+2]),n.push(-l[e+r*3],l[e+r*3+1],l[e+r*3+2]);e.soup(t,n,a===`only`?r:o??r)}}function To(e,t,n,r,i,a,o,s){let{nr:c,pos:l,nrm:u}=e,d=[];for(let e=r;e<=i;e++){let t=(e*c+n)*3;d.push([l[t],l[t+1],l[t+2],u[t],u[t+1],u[t+2]])}Do(t,d,a,o,s)}function Eo(e,t,n,r,i,a,o,s){let{nr:c,pos:l,nrm:u,rows:d,flag:f}=e,p=[];for(let e=r;e<=i;e++){if(f[n*c+e]||e>r&&d[e].group!==d[e-1].group)continue;let t=(n*c+e)*3;p.push([l[t],l[t+1],l[t+2],u[t],u[t+1],u[t+2]])}Do(t,p,a,o,s)}function Do(e,t,n,r,i){if(t.length<2)return;let a=[],o=[],s=e=>{let r=t[Math.max(0,e-1)],a=t[Math.min(t.length-1,e+1)],o=t[e],s=bo([a[0]-r[0],a[1]-r[1],a[2]-r[2]]),c=bo([o[4]*s[2]-o[5]*s[1],o[5]*s[0]-o[3]*s[2],o[3]*s[1]-o[4]*s[0]]);return[[o[0]+o[3]*i+c[0]*n/2,o[1]+o[4]*i+c[1]*n/2,o[2]+o[5]*i+c[2]*n/2],[o[0]+o[3]*i-c[0]*n/2,o[1]+o[4]*i-c[1]*n/2,o[2]+o[5]*i-c[2]*n/2],[o[3],o[4],o[5]]]};for(let e=0;e<t.length-1;e++){let[t,n,r]=s(e),[i,c,l]=s(e+1),u=[t,n,c,t,c,i],d=[r,r,l,r,l,l],f=[n[0]-t[0],n[1]-t[1],n[2]-t[2]],p=[c[0]-t[0],c[1]-t[1],c[2]-t[2]],m=yo([f[1]*p[2]-f[2]*p[1],f[2]*p[0]-f[0]*p[2],f[0]*p[1]-f[1]*p[0]],r)<0;for(let e=0;e<6;e+=3){let t=m?[e,e+2,e+1]:[e,e+1,e+2];for(let e of t)a.push(...u[e]),o.push(...d[e])}}for(let t of[1,-1]){let n=[],i=[];for(let e=0;e<a.length;e+=9)for(let r of t>0?[0,1,2]:[0,2,1])n.push(a[e+r*3]*t,a[e+r*3+1],a[e+r*3+2]),i.push(o[e+r*3]*t,o[e+r*3+1],o[e+r*3+2]);e.soup(n,i,r)}}var Oo=[9,8.4,7.4],ko=[4,.15,.08],Ao=[6,.2,.1],jo=[9,4.2,.3],Mo={color:395016,paint:-1},No={color:2369323,paint:-2},Po={color:0xb9bfc6,paint:-2},Fo={color:0xe8eef2,paint:-1,glow:[10,9.4,8.2],lamp:W.head},Io={color:0xe4ebf2,paint:-1,glow:[2.6,2.7,2.9],lamp:12},Lo={color:0xe4ebf2,paint:-1,glow:[2.4,2.5,2.7],lamp:W.head},Ro={color:6031880,paint:-1,glow:ko,lamp:W.tail},zo={color:9049104,paint:-1,glow:[6,.25,.12],lamp:W.tail},Bo={color:0x9a1410,paint:-1,glow:Ao,lamp:W.brake},Vo=e=>({color:0xb06a12,paint:-1,glow:jo,lamp:e?W.left:W.right}),Ho={color:0xd8dadc,paint:-1},Uo={color:526602,paint:-3},Wo={color:1711135,paint:0},Go={color:263172,paint:-3},Ko={color:0xe6e6dc},qo={...Ko,glow:[.5,.5,.46],lamp:W.tail},Jo={color:1911364},Yo={color:0xeef3f6,paint:-1};function Xo(e,t,n){let r=(t*e.nr+n)*3;return[e.pos[r],e.pos[r+1],e.pos[r+2]]}function Zo(e,t){let n=0,r=1/0;return e.st.forEach((e,i)=>{if(e.kind!==0)return;let a=Math.abs(e.v-t);a<r&&(r=a,n=i)}),n}function Qo(e,t,n,r,i,a,o=!1){let s=o?qo:Ko;if(!i)return Z(e,t,X(Y(n,r,.305,.152,.01,1),1,.2),s,a+.003);if(Z(e,t,X(Y(n,r,.33,.175,.015),1,.06),Uo,a),Z(e,t,X(Y(n,r,.305,.152,.01),1,.06),s,a+.003),i){for(let i=0;i<6;i++)Z(e,t,X(Y(n-.11+i*.044+(i>2?.01:0),r-.008,.03,.07,.004,1),1,.1),Jo,a+.005);Z(e,t,X(Y(n,r+.058,.2,.014,.004),1,.06),{color:8006178},a+.005)}}function $o(e,t,n,r){let i=e.P,a=i.s,o=n===`near`,s=a.face??`car`,c=a.width/2,{hf:l,hr:u}=i,d=!!a.joints?.[0],f=!!a.joints?.[1],p=o?1:2.5,m=i.bot.at(l-.05),h=i.belt.at(l-.05),g=i.bot.at(-u+.05),_=i.belt.at(-u+.05),v=e=>Ba(m,h,e),y=e=>Ba(g,_,e),b=new xo(e,[0,0,l+3],[0,0,1],[1,0,0],[-c,0,c,a.roof+a.crown],!0),x=new xo(e,[0,0,-u-3],[0,0,-1],[1,0,0],[-c,0,c,a.roof+a.crown],!0);!d&&s!==`bus`&&S(),!d&&s===`bus`&&w(!0),!f&&a.rearFace===`cab`?w(!1):!f&&s===`bus`?T():f||C(),s!==`bus`&&E(),D();function S(){let n=bo([.62,0,1]),i=v(s===`van`?.74:.8),u=new xo(e,[c*.72+n[0]*3,i,l+n[2]*3],n,[n[2],0,-n[0]],[-.4,-.2,.4,.2]),d=a.lamps??(s===`van`?`square`:`slim`),f=d===`slim`?.26:d===`round`?.2:.22,m=d===`slim`?.085:d===`round`?.11:s===`van`?.13:.12,h=So(d===`slim`?[[-f,-m*.55],[f*.85,-m*.9],[f*1.1,m*.55],[-f*.92,m*.75]]:d===`round`?[[-f,-m*.7],[f,-m*.85],[f*1.05,m*.6],[-f*.95,m*.75]]:[[-f,-m*.5],[f,-m*.5],[f,m*.5],[-f,m*.5]],d===`round`?.05:d===`slim`?.035:.018,o?4:2);if(Z(t,u,X(Co(h,.012),1,.07),Mo,.002*p,!0),o){Z(t,u,X(h,1,.06),No,.004,!0);for(let e of[-f*.45,f*.2])Z(t,u,X(Y(e,-m*.05,m*.95,m*.95,m*.47,3),1,.05),Po,.006,!0),Z(t,u,X(Y(e,-m*.05,m*.5,m*.5,m*.25,2),1,.05),Fo,.008,!0);Z(t,u,wo([[-f*.9,m*.55],[f*.75,m*.42],[f*1.02,m*.3]],.016,.03),Io,.009,!0),Z(t,u,wo([[-f*.9,m*.55-.016],[f*.75,m*.42-.016]],.008,.04),Lo,.0085,!0),Z(t,u,X(Y(f*.95,-m*.25,.07,m*.45,.01),1,.04),Vo(!0),.009,!0,Vo(!1)),r&&Z(r,u,X(Co(h,.008),1,.06),Yo,.013,!0)}else Z(t,u,X(h,1,.1),{...Fo,color:0xbfc6cc},.006,!0),Z(t,u,X(Y(f*.95,-m*.25,.07,m*.45,.01),1,.1),Vo(!0),.008,!0,Vo(!1));let g=Math.max(.24,c*.72-f-.04),_=v(s===`van`?.78:a.cladding?.82:.74),y=v(s===`van`?.42:a.cladding?.38:.5),x=So([[-g*.9,y],[g*.9,y],[g,_],[-g,_]],.04,o?3:1);(s===`van`||a.cladding)&&Z(t,b,X(So([[-c*.93,v(0)+.01],[c*.93,v(0)+.01],[c*.9,v(.24)],[-c*.9,v(.24)]],.04,2),1,o?.1:.4),fo,.0018*p);let S=a.cladding||s===`van`?ho:Wo;if(Z(t,b,X(Co(x,.018),o?2:1,o?.08:.2),S,.0025*p),Z(t,b,X(x,o?2:1,o?.08:.2),Uo,.0045*p),o){let e=a.cladding?3:4;for(let n=1;n<=e;n++){let r=Ba(y,_,n/(e+1)),i=Ba(g*.9,g,n/(e+1))-.03;Z(t,b,wo([[-i,r],[i,r]],a.cladding?.024:.012,.05),a.cladding?ho:{color:2895924,paint:-1},.006)}}let C=v(.3),w=v(.08),T=g*1.2;if(Z(t,b,X(So([[-T,w],[T,w],[T*.94,C],[-T*.94,C]],.03,o?2:1),o?2:1,o?.09:.3),Uo,.0035*p),o&&!a.cladding)for(let e of[1,-1])Z(t,b,X(Y(e*(T+.17),Ba(w,C,.5),.13,.06,.025,3),1,.03),{color:3817026,paint:-2},.004);if(Qo(t,b,0,Ba(C,y,.5)-.01,o,.007*p),a.sign){let n=Xo(e,Zo(e,(a.top+a.roofEnd)/2),e.nr-1),r=n[2]-.05;if(t.box(.78,.2,.26,0,n[1]+.11,r,{color:0xf3e4a6,glow:[2.6,2.25,1],lamp:W.marker}),t.box(.6,.03,.2,0,n[1]+.005,r,Uo),o){let e=[[-.21,.082,.08,.018,0],[-.21,0,.018,.1,0],[-.12,0,.018,.1,0],[-.06,0,.018,.1,0],[-.09,.082,.06,.018,0],[-.09,.045,.06,.016,0],[.04,0,.018,.112,.45],[.04,0,.018,.112,-.45],[.16,0,.018,.1,0]],i=n[1]+.06;for(let[n,a,o,s,c]of e)for(let e of[1,-1])t.add(new ae(o,s),{color:1381132},K(e*n,i+a+s/2,r+e*.132,0,e>0?0:Math.PI,e*c))}}}function C(){let n=bo([.7,0,-1]),l=y(s===`van`?.5:a.bed===void 0?.8:.62),d=new xo(e,[c*.74+n[0]*3,l,-u+n[2]*3],n,[-n[2],0,n[0]],[-.4,-.3,.4,.3]),f=s===`van`||a.bed!==void 0,m=f?.09:.25,h=f?.22:.075,_=So([[-m,-h*.8],[m*1.05,-h*.8],[m*1.15,h*.7],[-m*.85,h*.9]],.025,o?3:2);if(Z(t,d,X(Co(_,.01),1,o?.07:.15),{color:1704707,paint:-1},.002*p,!0),Z(t,d,X(_,1,o?.06:.15),Ro,.0045*p,!0),o?(Z(t,d,f?wo([[-m*.4,h*.75],[-m*.4,-h*.1]],.03,.03):wo([[-m*.8,h*.6],[m*.9,h*.45],[m*1.05,0]],.014,.03),zo,.007,!0),Z(t,d,X(f?Y(m*.35,h*.35,m*.9,h*.5,.01):Y(m*.1,0,m*1.1,h*.55,.012),1,.04),Bo,.0065,!0),Z(t,d,X(f?Y(0,-h*.45,m*1.3,h*.3,.01):Y(-m*.55,-h*.5,m*.6,h*.4,.008),1,.04),Vo(!0),.0068,!0,Vo(!1)),Z(t,d,X(f?Y(0,-h*.78,m*1.2,h*.14,.008):Y(m*.55,-h*.55,m*.6,h*.3,.008),1,.04),Ho,.0066,!0),r&&Z(r,d,X(Co(_,.006),1,.06),{color:0xd0a0a0,paint:-1},.011,!0)):Z(t,d,X(Y(m*.1,0,m*1.1,h*.55,.012),1,.1),Bo,.007*p,!0),s===`car`&&!a.bed&&o&&a.name!==`suv`){let e=y(.86);Z(t,x,wo([[-c*.5,e],[c*.5,e]],.012,.04),zo,.006)}let v=s===`car`&&!a.bed&&!a.cladding?y(.5):y(.3);o&&Z(t,x,X(Y(0,v,.4,.22,.03),1,.08),Uo,.003*p),Qo(t,x,0,v,o,.006*p,!0);let b=c*.78;if(Z(t,x,X(So([[-b,y(0)+.02],[b,y(0)+.02],[b*.98,y(.12)],[-b*.98,y(.12)]],.03,o?2:1),1,o?.1:.4),Uo,.003*p),s!==`bus`){let n=s===`van`?-u:a.windows===`all`&&!a.bed?a.roofEnd-.03:a.back+.02,r=Xo(e,Zo(e,Math.max(i.z0r,n)),e.nr-1);t.box(.34,.03,.03,0,r[1]-.03,s===`van`?-u+.02:r[2],{color:4851718,paint:-1,glow:Ao,lamp:W.brake})}if(s===`van`&&o){let e=(a.roof+y(.62))/2;for(let n of[1,-1])Z(t,x,X(Y(n*c*.42,e,c*.62,.42,.04),1,.06),po,.004);Z(t,x,wo([[0,y(.1)],[0,a.roof]],.008,.06),Go,.0045)}o&&s===`car`&&t.rod([c*.45,g+.04,-u+.2],[c*.45,g+.04,-u-.03],.035,ho,8)}function w(e){let n=e?b:x,r=e?v(.36):y(.36);for(let i of[1,-1]){let a=i*(c-.36);Z(t,n,X(Y(a,r,.5,.2,.05,3),1,.05),Mo,.003*p),e?(Z(t,n,X(Y(a-i*.08,r+.01,.2,.13,.04,3),1,.04),Fo,.006*p),Z(t,n,X(Y(a+i*.15,r+.01,.1,.12,.03,3),1,.04),Vo(i>0),.006*p),Z(t,n,wo([[a-i*.22,r+.085],[a+i*.22,r+.085]],.018,.05),Io,.006*p)):(Z(t,n,X(Y(a-i*.08,r+.01,.2,.13,.04,3),1,.04),{color:0x9aa2a8,paint:-1},.006*p),Z(t,n,X(Y(a+i*.14,r+.01,.12,.13,.03,3),1,.04),Ro,.006*p),Z(t,n,X(Y(a+i*.14,r-.09,.12,.04,.01,3),1,.04),Bo,.006*p))}let i=a.roof-.06;Z(t,n,X(Y(0,i-.17,a.width-.4,.34,.05),1,.08),Uo,.004*p),Z(t,n,X(Y(0,i-.17,a.width-.9,.22,.02),1,.08),{color:1709062,glow:[5.2,3.4,.5],lamp:W.marker},.006*p);let s=e?v(.02):y(.02);if(Z(t,n,X(Y(0,s+.1,a.width-.1,.2,.06),1,.08),Uo,.003*p),a.r<1&&Qo(t,n,0,s+.32,o,.006*p,!e),e&&o)for(let n of[1,-1]){let r=(e?v(1):y(1))+.08,i=b.hit(n*.5,r,.02);i&&t.rod([i[0]-n*.45,i[1],i[2]],[i[0]+n*.35,i[1]+.05,i[2]-.01],.012,Uo,4)}}function T(){for(let e=0;e<5;e++){let n=y(.25)+e*.09;Z(t,x,wo([[-c*.6,n],[c*.6,n]],.03,.1),Uo,.004*p)}Z(t,x,X(Y(0,(a.roof+y(1))/2+.15,a.width-.5,.75,.06),1,.1),po,.004*p),Z(t,x,X(Y(0,a.roof-.1,.9,.18,.02),1,.1),{color:1709062,glow:[4.6,3,.4],lamp:W.marker},.006*p);for(let e of[1,-1]){let n=e*(c-.17);Z(t,x,X(Y(n,y(.55),.22,.6,.05),1,.06),Mo,.003*p),Z(t,x,X(Y(n,y(.72),.16,.2,.04),1,.06),Ro,.006*p),Z(t,x,X(Y(n,y(.52),.16,.14,.04),1,.06),Bo,.006*p),Z(t,x,X(Y(n,y(.35),.16,.12,.04),1,.06),Vo(e>0),.006*p)}Qo(t,x,0,y(.12),o,.006*p,!0),Z(t,x,X(Y(0,y(0)+.06,a.width-.1,.14,.05),1,.08),Uo,.003*p)}function E(){let n=oo(e,Za.lower),r=oo(e,Za.shoulder),l=r[r.length-1];if(o){let r=n[Math.min(3,n.length-1)];for(let n of to(a))Eo(e,t,Zo(e,n),r,l,.007,Go,.0012);let o=oo(e,Za.rail)[0],d=Zo(e,a.cowl+.02);s!==`van`&&To(e,t,o,d,e.ns-1,.008,Go,.0012),a.windows===`all`&&a.bed===void 0&&s===`car`&&a.back>-u+.3&&To(e,t,o,0,Zo(e,a.back-.03),.008,Go,.0012);let f=[a.pillarB+.16];a.windows===`all`&&a.bed===void 0&&f.push(a.rear+a.r+.32),s===`van`&&f.push(a.pillarB-.3);for(let n of f){let r=i.belt.at(n)-.1,o=new xo(e,[c+3,r,n],[1,0,0],[0,0,1],[-.2,-.1,.2,.1]);Z(t,o,X(Y(-.02,0,.2,.05,.022,3),1,.04),Uo,.002,!0),Z(t,o,X(Y(-.02,.006,.18,.03,.014,3),1,.04),a.cladding?ho:mo,.009,!0)}if(a.windows===`all`&&a.bed===void 0){let n=a.rear+a.r+.08,r=new xo(e,[c+3,i.belt.at(n)-.14,n],[1,0,0],[0,0,1],[-.2,-.2,.2,.2]),o=Y(0,0,.17,.12,.02,2);Z(t,r,wo([...o,o[0]],.005,.03),Go,.0012)}let p=Xo(e,Zo(e,a.cowl-.05),e.nr-1);for(let e of[1,-1]){let n=[e*.08,p[1]+.025,p[2]+.01],r=[e*(c-.3),p[1]+.01,p[2]-.03];t.rod(e>0?n:r,e>0?r:n,.008,Uo,4),t.rod([e*.15,p[1]+.012,p[2]+.06],[e*.5,p[1]+.03,p[2]+.005],.007,Uo,4)}}{let n=a.cowl-.2,r=Xo(e,Zo(e,n),l),i=s===`van`||a.bed!==void 0,c=i?.24:.12;for(let e of[1,-1]){t.box(.12,.035,.07,e*(r[0]+.04),r[1]+.03,n+.02,fo);let l=e*(r[0]+.15),u=r[1]+(i?.15:.075);t.box(.2,c,.09,l,u,n,s===`car`&&!a.cladding?mo:fo,o?.04:0),t.box(.17,c-.03,.006,l,u,n-.046,{color:0x9ba4ac,paint:-2}),o&&t.box(.09,.014,.012,l+e*.03,u-c*.32,n+.044,Vo(e>0))}}for(let n of e.arches){if(n.length<2)continue;let e=n.map(e=>e.slice(0,6)),r=[],i=[],o=Math.abs(n[0][2]-a.front)<Math.abs(n[0][2]-a.rear)?a.front:a.rear,s=a.cladding?.06:.032,c=a.cladding?.014:.004;for(let t=0;t<e.length-1;t++){let n=e=>{let t=e[1]-a.r,n=e[2]-o,r=Math.hypot(t,n)||1;return[[e[0]+e[3]*c,e[1]+e[4]*c,e[2]+e[5]*c],[e[0]-s*.8,e[1]-t/r*s*.4,e[2]-n/r*s*.4],[e[3],e[4],e[5]],bo([-1,-t/r,-n/r])]},[l,u,d,f]=n(e[t]),[p,m,h,g]=n(e[t+1]),_=[l,u,m,l,m,p],v=[d,f,g,d,g,h],y=[u[0]-l[0],u[1]-l[1],u[2]-l[2]],b=[m[0]-l[0],m[1]-l[1],m[2]-l[2]],x=yo([y[1]*b[2]-y[2]*b[1],y[2]*b[0]-y[0]*b[2],y[0]*b[1]-y[1]*b[0]],d)<0;for(let e=0;e<6;e+=3)for(let t of x?[e,e+2,e+1]:[e,e+1,e+2])r.push(..._[t]),i.push(...v[t])}for(let e of[1,-1]){let n=[],o=[];for(let t=0;t<r.length;t+=9)for(let a of e>0?[0,1,2]:[0,2,1])n.push(r[t+a*3]*e,r[t+a*3+1],r[t+a*3+2]),o.push(i[t+a*3]*e,i[t+a*3+1],i[t+a*3+2]);t.soup(n,o,a.cladding?fo:mo)}}if(a.rails){let n=Zo(e,a.top-.05),r=Zo(e,a.roofEnd+.08),i=oo(e,Za.roof)[0];for(let a=r;a<n;a+=2){let r=Xo(e,a,i),o=Xo(e,Math.min(n,a+2),i),s=o[2]-r[2];for(let e of[1,-1])t.box(.04,.03,s+.01,e*(r[0]-.035),(r[1]+o[1])/2+.05,(r[2]+o[2])/2,{color:1842463,paint:-2},0,Math.atan2(o[1]-r[1],s))}for(let a of[n,r]){let n=Xo(e,a,i);for(let e of[1,-1])t.box(.05,.06,.1,e*(n[0]-.035),n[1]+.03,n[2],{color:1842463,paint:-2})}}if(o&&s===`car`&&!a.sign){let n=Xo(e,Zo(e,a.roofEnd+.15),e.nr-1);t.box(.05,.06,.15,0,n[1]+.025,n[2],fo)}}function D(){let e=a.r+.07;for(let n of[a.front,a.rear]){if(Math.abs(n)>a.length/2)continue;let r=c-a.tread-.12,i=es(new H(e-.012,e-.012,c-.02-r,o?12:6,1,!0,0,Math.PI));for(let e of[1,-1])t.add(i.clone(),uo,K(e*(r+c-.02)/2,a.r,n,0,0,Math.PI/2));i.dispose();for(let i of[1,-1])t.add(new Pe(e-.012,o?12:6,0,Math.PI),uo,K(i*r,a.r,n,0,i*-Math.PI/2,0));if(o)for(let e of[1,-1]){let r=c-.04-a.tread/2;t.drum(a.r*.56,.026,e*(r-a.tread*.3),a.r,n,{color:7040624,paint:-2},12),t.box(.05,.11,.1,e*(r-a.tread*.28),a.r+a.r*.38,n-.09,{color:2764080})}}}}function es(e){let t=e.toNonIndexed();e.dispose();let n=t.attributes.position;for(let e=0;e<n.count;e+=3){let t=n.getX(e+1),r=n.getY(e+1),i=n.getZ(e+1);n.setXYZ(e+1,n.getX(e+2),n.getY(e+2),n.getZ(e+2)),n.setXYZ(e+2,t,r,i)}return t.computeVertexNormals(),t}function ts(e){let t=Wa(e),n=e.width/2-e.tuck-.1,r=Math.max(e.sill+.06,t.floor.at(e.pillarB)+.1);return{floor:r,top:r+.24,x:n/2+.02,front:e.pillarB+.3,cw:n}}function ns(e,t){let n=Wa(e),{floor:r,top:i,cw:a,x:o}=ts(e),s=n.belt.at(e.cowl-.3),c={color:855568,paint:-3},l={color:526602,paint:0},u={color:1316120,paint:-3},d={color:2829616,paint:-2},f=Math.max(.6,e.cowl-Math.max(e.back,e.glassEnd)-.1);t.box(a*2,.03,f,0,r,e.cowl-f/2-.05,{color:394759,paint:-3}),t.box(a*2+.06,.16,.55,0,s-.02,e.cowl-.25,l),t.box(a*2-.04,.24,.1,0,s-.16,e.cowl-.55,l),t.box(a*2-.1,.012,.012,0,s-.07,e.cowl-.605,d),t.box(.24,.14,.02,0,s+.06,e.cowl-.5,{color:660504,paint:-1,glow:[.25,.4,.55],lamp:W.night},0,-.3);let p=s+.02,m=e.cowl-.72;t.add(new h(.185,.019,4,14),l,K(o,p,m,-.42,0,0)),t.box(.1,.07,.04,o,p,m+.01,l,0,-.42),t.rod([o,p,m+.02],[o,s-.1,e.cowl-.5],.03,l,6),t.box(.32,.08,.16,o,s+.05,e.cowl-.6,l),t.box(.22,.2,.7,0,r+.12,e.pillarB+.2,u),((e,n,r)=>{for(let a of n){t.box(r,.12,.5,a,i-.06,e+.16,c),t.box(r,.6,.12,a,i+.27,e-.1,c,0,-.18);for(let n of[-1,1])t.box(.07,.42,.14,a+n*r/2,i+.22,e-.08,u,0,-.18)}})(e.pillarB-.12,[o,-o],.5);for(let n of[o,-o])t.box(.24,.17,.1,n,i+.68,e.pillarB-.28,u,0,-.1);if(e.windows===`all`&&e.bed===void 0&&e.face!==`van`&&e.roofEnd<e.pillarB-.9){let r=Math.max(e.roofEnd+.4,e.pillarB-.98);t.box(a*2-.1,.13,.5,0,i-.05,r+.16,c),t.box(a*2-.1,.58,.13,0,i+.25,r-.12,c,0,-.22);for(let e of[-a*.6,a*.6])t.box(.22,.15,.09,e,i+.63,r-.22,u,0,-.12);e.back>-e.length/2+.4&&t.box(a*2,.02,.45,0,n.belt.at(e.back+.2)-.02,e.back+.25,u)}}function rs(e,t){let n=e.length/2,r=e.width/2-.12,i=.4,a={color:1450026,paint:-3},o={color:0xd8b02a,paint:-2},s={color:3817026,paint:0};t.box(r*2,.02,e.length-.6,0,i,0,{color:2500908,paint:-3});for(let e=n-2.7;e>-n+1;e-=.82)if(!(Math.abs(e+.55)<.75)){for(let i of[1,-1]){let o=i*(r-.45);i<0&&e>n-2.1||(t.box(.86,.1,.42,o,.8500000000000001,e,a),t.box(.86,.52,.08,o,1.13,e-.2,a,0,-.12),t.box(.86,.06,.06,o,1.4,e-.22,s))}t.rod([.52,i,e-.3],[.52,2.6,e-.3],.02,o,6)}t.rod([r-.2,2.45,n-1.5],[r-.2,2.45,-n+1],.018,o,5),t.rod([-r+.2,2.45,n-1.5],[-r+.2,2.45,-n+1],.018,o,5),t.box(.5,.5,.5,r-.5,.9500000000000001,n-1.25,a),t.box(r*2,.35,.6,0,1.05,n-.45,{color:1382170}),t.add(new h(.24,.02,4,12),{color:1382170},K(r-.5,1.25,n-.9,-1.05,0,0));for(let n of[1,-1])t.box(.12,.02,e.length-2.5,n*(r-.35),e.roof-.02,0,{color:0xf2efe6,glow:[1.6,1.55,1.4],lamp:W.night})}function is(e,t){let n=e.P,r=n.s,i=r.length/2,a=r.width/2-r.tuck-.04,o=r.bed,s={color:1908256,paint:-3},c=r.back+i-.08;t.box(a*2,.03,c,0,o,r.back-c/2-.02,s);let l=n.belt.at(r.back-.3);t.box(a*2+.06,l-o,.05,0,(l+o)/2,r.back-.04,s);let u=r.r+.1;for(let e of[1,-1])t.box(.28,u+r.r-o,u*2,e*(a-.14),(o+r.r+u)/2,r.rear,s,.04);t.box(a*2,l-o-.02,.04,0,(l+o)/2,-i+.09,s)}function as(e,t){let n=new q,r=t===`near`?new q:null,i=so(e,t);vo(i,n,r,t),t!==`far`&&$o(i,n,t,r),t===`near`&&(e.face===`bus`?rs:ns)(e,n),e.bed!==void 0&&t===`near`&&is(i,n);let a=n.triangles+(r?.triangles??0);return{body:n.build(),glass:r&&r.parts.length?r.build():null,triangles:a,shell:i}}function os(e){let t=new q,n=e?20:10,r=e?[[.66,-.4],[.78,-.5],[.92,-.48],[.985,-.38],[1,-.2],[.982,-.15],[.982,.15],[1,.2],[.985,.38],[.92,.48],[.78,.5],[.66,.4]]:[[.66,-.42],[.9,-.5],[1,-.3],[1,.3],[.9,.5],[.66,.42]];t.add(new k(r.map(([e,t])=>new E(e,t)),n),{color:1447448,paint:-3},K(0,0,0,0,0,Math.PI/2));let i={paint:2};if(!e){for(let e of[1,-1])t.add(new Pe(.66,10),i,K(e*.38,0,0,0,e*Math.PI/2,0)),t.add(new Pe(.22,6),{color:2763823},K(e*.385,0,0,0,e*Math.PI/2,0));return t.build()}t.add(new k([[.6,-.36],[.69,-.42],[.68,-.39],[.68,.39],[.69,.42],[.6,.36]].map(([e,t])=>new E(e,t)),n),i,K(0,0,0,0,0,Math.PI/2)),t.add(new H(.6,.6,.66,n,1,!0),{color:1974306,paint:-2},K(0,0,0,0,0,Math.PI/2));for(let e of[1,-1]){let n=[],r=(t,r,i,a)=>{let o=e>0?[t,r,i,t,i,a]:[t,i,r,t,a,i];for(let t of o)n.push(t[0]*e,t[1],t[2])};for(let e=0;e<10;e++){let t=Math.floor(e/2)/5*Math.PI*2+(e%2?.16:-.16),n=(e,n,r)=>{let i=Math.cos(t),a=Math.sin(t);return[[r,i*e-a*n,a*e+i*n],[r,i*e+a*n,a*e-i*n]]},i=.21,a=.63,[o,s]=n(i,.036,.3),[c,l]=n(a,.026,.37),[u,d]=n(i,.036,.24),[f,p]=n(a,.026,.31);r(o,c,l,s),r(s,l,p,d),r(u,f,c,o)}let a=new Me;a.setAttribute(`position`,new m(n,3)),a.computeVertexNormals(),t.add(a,i),t.add(new H(.2,.22,.05,12,1,!0),i,K(e*.29,0,0,0,0,Math.PI/2)),t.add(new Pe(.2,12),{color:6974832,paint:-2},K(e*.315,0,0,0,e*Math.PI/2,0)),t.add(new Pe(.08,8),{color:2763823,paint:-2},K(e*.318,0,0,0,e*Math.PI/2,0));for(let n=0;n<5;n++){let r=n/5*Math.PI*2+Math.PI/5;t.add(new Pe(.03,6),{color:9080208,paint:-2},K(e*.32,Math.cos(r)*.14,Math.sin(r)*.14,0,e*Math.PI/2,0))}}return t.build()}function ss(e,t={}){let n=ea(e,t),r=n.onBeforeCompile;n.onBeforeCompile=(e,t)=>{r.call(n,e,t),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute float run;`).replace(`#include <fog_vertex>`,`#include <fog_vertex>
if ( lamp > 11.5 && lamp < 12.5 ) vGlow = glow * run;`)};let i=n.customProgramCacheKey();return n.customProgramCacheKey=()=>i+`:fleet-1`,n}function cs(e,t=.42){return Gi(new ve({color:659218,roughness:.02,metalness:0,transparent:!0,depthWrite:!1,side:0}),e,{key:`vglass-1`,fragmentPars:`uniform float lifeWet;`,roughness:`roughnessFactor = mix( 0.02, 0.05, lifeWet );`},{post:e=>{e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,`{
  float cosv = saturate( dot( normal, normalize( vViewPosition ) ) );
  float F = 0.04 + 0.96 * pow( 1.0 - cosv, 5.0 );
  float a = clamp( 1.0 - ( 1.0 - F ) * ${t.toFixed(3)} + 0.08 * lifeWet, 0.05, 1.0 );
  gl_FragColor = vec4( outgoingLight / a, a );
}`)}})}var ls={name:`sedan`,length:4.88,width:1.84,r:.34,front:1.46,rear:-1.37,clear:.15,sill:.26,nose:[.27,.72],tail:[.36,.99],cowl:.96,cowlY:.98,top:.04,roof:1.37,crown:.075,roofEnd:-1.12,back:-1.84,deck:1.04,beltRear:1.05,tumble:.17,tuck:.06,cornerF:.62,cornerR:.5,pillarB:-.46,pillarC:-1.3,glassEnd:-1.56,windows:`all`,tread:.235,shoulder:.15},us=[ls,{name:`hatch`,lamps:`round`,length:4.28,width:1.79,r:.315,front:1.26,rear:-1.37,clear:.14,sill:.25,nose:[.27,.72],tail:[.33,.97],cowl:.66,cowlY:.96,top:-.24,roof:1.38,crown:.08,roofEnd:-1.74,back:-2.03,deck:1,tumble:.15,tuck:.06,cornerF:.56,cornerR:.26,pillarB:-.62,pillarC:-1.42,glassEnd:-1.68,windows:`all`,tread:.215,planN:[2.6,3.2]},{name:`suv`,lamps:`square`,length:4.62,width:1.87,r:.37,front:1.42,rear:-1.29,clear:.2,sill:.38,nose:[.42,.96],tail:[.48,1.12],cowl:.84,cowlY:1.13,top:-.1,roof:1.62,crown:.08,roofEnd:-1.94,back:-2.19,deck:1.15,tumble:.13,tuck:.06,cornerF:.56,cornerR:.3,pillarB:-.42,pillarC:-1.33,glassEnd:-1.86,windows:`all`,cladding:!0,rails:!0,tread:.25,planN:[3,3.4]},{name:`van`,length:5.4,width:2.02,r:.36,front:1.86,rear:-1.64,clear:.2,sill:.36,nose:[.4,1.05],tail:[.42,2.06],cowl:1.62,cowlY:1.18,top:.6,header:.36,roof:2.2,crown:.1,roofEnd:-2.6,back:-2.68,deck:2.06,beltRear:1.2,tumble:.06,tuck:.04,cornerF:.6,cornerR:.18,pillarB:.92,glassEnd:-2.5,windows:`cab`,face:`van`,tread:.235,sweep:[.09,.02]},{name:`pickup`,lamps:`square`,length:5.6,width:2,r:.41,front:1.9,rear:-1.62,clear:.24,sill:.47,nose:[.52,1.14],tail:[.54,1.25],cowl:.8,cowlY:1.25,top:.06,roof:1.84,crown:.08,roofEnd:-.7,back:-.78,deck:1.26,beltRear:1.27,tumble:.11,tuck:.05,cornerF:.5,cornerR:.14,pillarB:-.04,glassEnd:-.62,windows:`all`,bed:.85,cladding:!0,tread:.26,sweep:[.08,.02],planN:[3.6,6]}];us.push({...ls,name:`taxi`,sign:!0});var ds={name:`bus`,length:12,width:2.55,r:.5,front:3.45,rear:-2.85,clear:.3,sill:.34,nose:[.36,1.12],tail:[.4,1.15],cowl:5.99,cowlY:1.12,top:5.84,roof:2.92,crown:.18,roofEnd:-5.86,back:-5.99,deck:1.6,beltRear:1.15,tumble:.04,tuck:.03,cornerF:.36,cornerR:.3,pillarB:4.4,pillars:[3.1,1.8,.5,-.8,-2.1,-3.4,-4.7],glassEnd:-5.6,windows:`all`,face:`bus`,tread:.3,sweep:[.06,.02]};function fs(e,t,n){let r=as(e,t);if(!n)return r;let i=new q;i.parts.push(r.body);let a=i.triangles;return n(r.shell,i,t),{...r,body:i.build(),triangles:r.triangles+i.triangles-a}}function ps(e,t=!0,n){let r=fs(e,t?`near`:`mid`,n),i=t?fs(e,`mid`,n):null,a=e.width/2-.04-e.tread/2,o=ts(e);return{name:e.name,geometry:r.body,glass:r.glass??void 0,mid:i?.body,triangles:[r.triangles,i?.triangles??r.triangles],length:e.length,width:e.width,height:e.roof+e.crown,wheels:[e.front,e.rear].flatMap(t=>[{x:a,z:t,r:e.r,w:e.tread},{x:-a,z:t,r:e.r,w:e.tread}]),driver:[o.x,o.top,o.front],shell:r.shell}}var ms=[`sedan`,`hatch`,`suv`,`van`,`pickup`,`taxi`];function hs(){return[...us,ds]}function gs(){return us.map(e=>ps(e))}function _s(){return ps(ls)}function vs(e={body:1477551,band:872294,stripe:0xf0d395}){return ps(ds,!0,(t,n,r)=>ys(t,n,r,e))}function ys(e,t,n,r){let i=e.P.s,a=i.width/2,o=i.length/2,s=n===`near`,c=new xo(e,[a+3,1.4,0],[1,0,0],[0,0,1],[-o,-1.4,o,2]),l=s?.25:1;Z(t,c,wo([[-o+.35,.62-1.4],[o-.4,.62-1.4]],.5,l),{color:r.band},.004,!0),r.stripe!==void 0&&Z(t,c,wo([[-o+.4,1-1.4],[o-.45,1-1.4]],.07,l),{color:r.stripe},.005,!0),Z(t,new xo(e,[0,0,-o-3],[0,0,-1],[1,0,0],[-a,0,a,3],!0),X(Y(0,.62,i.width-.3,.5,.05),1,s?.2:1),{color:r.band},.0035);for(let e of[o-1.05,-.55])if(Z(t,c,X(Y(e,1.55-1.4,1.26,2.38,.06),1,s?.15:1),{color:1382426,paint:-1},.008,`only`),s){for(let n of[-.305,.305])Z(t,c,X(Y(e+n,1.6-1.4,.52,2.12,.04),1,.15),{color:791576,paint:-1},.012,`only`);Z(t,c,wo([[e,.55-1.4],[e,2.66-1.4]],.03,.2),{color:2764080},.014,`only`),Z(t,c,X(Y(e,1.42,.32,.06,.02),1,.1),{color:0xf0e6c8,paint:-1,glow:[2.4,2.2,1.6],lamp:W.night},.012,`only`)}}function bs(){let e=ls,t=new q,n=as(e,`far`);t.parts.push(n.body);let r=e.length/2,i=(e,n,r,i,a,o,s)=>t.add(new ae(e,n),s,K(r,i,a,0,o,0));return i(1.3,.12,0,.66,r+.01,0,{color:9411235,paint:-1,glow:Oo,lamp:W.head}),i(1.3,.12,0,.86,-r-.01,Math.PI,{color:6950155,paint:-1,glow:ko,lamp:W.tail}),{name:`far`,geometry:t.build(),length:e.length,width:e.width,height:e.roof+e.crown,wheels:[],driver:[.4,.55,.3]}}function xs(){return os(!0)}function Ss(){return os(!1)}function Cs(){let e=new q,t=U.wheelbase/2,n=[0,U.wheelR,-t],r=[0,U.wheelR,t],i=U.crank,a=[0,.8,-.245],o=[0,.8,.355],s=[0,.64,.395],c={paint:1};e.rod(i,a,.017,c,8),e.rod(a,o,.016,c,8),e.rod(i,s,.021,c,8),e.rod(s,[0,.83,.348],.023,c,8);for(let t of[.055,-.055])e.rod([t*.6,i[1],i[2]],[t,n[1],n[2]],.011,c,5),e.rod([t*.3,a[1]-.02,a[2]-.01],[t,n[1],n[2]],.01,c,5),e.rod([t*.4,s[1],s[2]],[t*.9,r[1],r[2]],.012,{color:2764080,paint:-2},5);let[l,u,d]=U.seat;e.rod(a,[l,u-.04,d+.012],.012,{color:2105892,paint:-2},6),e.box(.13,.05,.27,l,u-.02,d-.02,{color:1382170,paint:-3},.02);let[f,p,m]=U.bars;e.rod([0,.83,.348],[0,p,m-.03],.014,{color:2764080,paint:-2},6),e.rod([f,p,m],[-f,p,m],.012,{color:2764080,paint:-2},6);for(let t of[f,-f])e.rod([t*.7,p,m],[t*1.08,p,m],.018,{color:1118740,paint:-3},6);for(let n of[-t,t]){let t=new h(U.wheelR+.04,.022,3,10,Math.PI*.55);e.add(t,{color:1842720},K(0,U.wheelR,n,0,Math.PI/2,n>0?Math.PI*.32:Math.PI*.13,1,1,1.6))}e.rod([-.07,i[1]+.09,i[2]],[-.07,n[1]+.04,n[2]],.005,{color:3816768,paint:-2},3),e.rod([-.07,i[1]-.09,i[2]],[-.07,n[1]-.04,n[2]],.005,{color:3816768,paint:-2},3),e.box(.05,.05,.12,0,s[1]+.02,s[2]+.07,{color:0x9aa3ab,paint:-1,glow:Oo,lamp:W.head}),e.box(.05,.04,.03,0,a[1]-.05,a[2]-.12,{color:5900808,paint:-1,glow:ko,lamp:W.tail});let g=new q;g.add(new h(U.wheelR-.018,.021,5,20),{color:1316118,paint:-3},K(0,0,0,0,Math.PI/2,0)),g.add(new h(U.wheelR-.042,.008,3,20),{color:0x9a9fa3,paint:-2},K(0,0,0,0,Math.PI/2,0));for(let e=0;e<12;e++){let t=e/12*Math.PI*2,n=Math.cos(t),r=Math.sin(t);g.rod([(e%2-.5)*.04,0,0],[0,r*(U.wheelR-.045),n*(U.wheelR-.045)],.0025,{color:0xb5b9bc,paint:-2},3)}g.drum(.022,.08,0,0,0,{color:7106676,paint:-2},6);let _=new q;_.drum(.1,.008,-.075,0,0,{color:9409430,paint:-2},10);for(let e of[1,-1]){let t=e>0?-1:1;_.box(.016,U.pedal+.02,.03,e*.085,t*U.pedal/2,0,{color:2829873,paint:-2}),_.box(.1,.022,.07,e*.14,t*U.pedal,0,{color:1513498,paint:-3})}return{frame:e.build(),wheel:g.build(),crank:_.build()}}var ws={walk:0,stand:1,ride:2,sit:3,umbrella:4,phone:5,coffee:6,live:-1},Ts={hairLong:1,hairBun:2,hat:3,skirt:4,sleeves:8,shorts:16,backpack:32,bag:64,coat:128,shoeShift:8},Es={sleeve:0,leg:4,coat:8,top:12,bottom:15,shoe:18,pattern:21},Ds={hair:0,recede:4,facial:6,coat:8,open:10,bag:11,iris:13},Os={buzz:1,short:2,medium:3,long:4,bun:5,ponytail:6,curly:7,bald:8},ks=0,As=1,js=2,Ms=3,Ns=0,Ps=1,Fs=2,Is=class{kind;op;k;bone;lo=[0,0,0];hi=[0,0,0];ax=0;ay=0;az=0;bx=0;by=0;bz=0;l2=0;rr=0;a2=0;il2=0;r1=0;r2=0;cx=0;cy=0;cz=0;ex=0;ey=0;ez=0;round=0;m=null;zs=1;constructor(e,t,n,r){this.kind=e,this.op=t,this.k=n,this.bone=r}},Ls=.035;function Rs(e,t,n,r,i,a,o=Ns){let s=new Is(ks,o,t,e);[s.ax,s.ay,s.az]=n,s.bx=r[0]-n[0],s.by=r[1]-n[1],s.bz=r[2]-n[2],s.l2=s.bx*s.bx+s.by*s.by+s.bz*s.bz,s.rr=i-a,s.a2=s.l2-s.rr*s.rr,s.il2=1/s.l2,s.r1=i,s.r2=a;let c=Math.max(i,a)+t+Ls;for(let e=0;e<3;e++)s.lo[e]=Math.min(n[e],r[e])-c,s.hi[e]=Math.max(n[e],r[e])+c;return s}function Q(e,t,n,r,i=null,a=Ns){let o=new Is(As,a,t,e);[o.cx,o.cy,o.cz]=n,[o.ex,o.ey,o.ez]=r,o.m=i;let s=Math.max(...r)+t+Ls;for(let e=0;e<3;e++)o.lo[e]=n[e]-s,o.hi[e]=n[e]+s;return o}function zs(e,t,n,r,i,a=null){let o=new Is(js,Ns,t,e);[o.cx,o.cy,o.cz]=n,[o.ex,o.ey,o.ez]=r,o.round=i,o.m=a;let s=Math.hypot(...r)+t+Ls;for(let e=0;e<3;e++)o.lo[e]=n[e]-s,o.hi[e]=n[e]+s;return o}function Bs(e,t,n=0){let r=new Is(Ms,Fs,n,-1);[r.cx,r.cy,r.cz]=e;let i=Math.hypot(...t);return r.ex=t[0]/i,r.ey=t[1]/i,r.ez=t[2]/i,r.lo=[-1e9,-1e9,-1e9],r.hi=[1e9,1e9,1e9],r}function Vs(e,t,n,r){if(e.kind===ks){let i=t-e.ax,a=n-e.ay,o=(r-e.az)/e.zs,s=i*e.bx+a*e.by+o*e.bz,c=s-e.l2,l=i*e.l2-e.bx*s,u=a*e.l2-e.by*s,d=o*e.l2-e.bz*s,f=l*l+u*u+d*d,p=s*s*e.l2,m=c*c*e.l2,h=Math.sign(e.rr)*e.rr*e.rr*f,g=e.zs<1?e.zs:1;return Math.sign(c)*e.a2*m>h?(Math.sqrt(f+m)*e.il2-e.r2)*g:Math.sign(s)*e.a2*p<h?(Math.sqrt(f+p)*e.il2-e.r1)*g:((Math.sqrt(f*e.a2*e.il2)+s*e.rr)*e.il2-e.r1)*g}let i=t-e.cx,a=n-e.cy,o=r-e.cz,s=e.m;if(s){let e=s[0]*i+s[3]*a+s[6]*o,t=s[1]*i+s[4]*a+s[7]*o,n=s[2]*i+s[5]*a+s[8]*o;i=e,a=t,o=n}if(e.kind===As){let t=i/e.ex,n=a/e.ey,r=o/e.ez,s=Math.sqrt(t*t+n*n+r*r),c=Math.sqrt(t*t/(e.ex*e.ex)+n*n/(e.ey*e.ey)+r*r/(e.ez*e.ez));return c>1e-9?s*(s-1)/c:-Math.min(e.ex,e.ey,e.ez)}if(e.kind===js){let t=e.round,n=Math.abs(i)-e.ex+t,r=Math.abs(a)-e.ey+t,s=Math.abs(o)-e.ez+t,c=n>0?n:0,l=r>0?r:0,u=s>0?s:0;return Math.sqrt(c*c+l*l+u*u)+Math.min(Math.max(n,r,s),0)-t}return i*e.ex+a*e.ey+o*e.ez}var Hs=(e,t,n)=>{if(n<=0)return Math.min(e,t);let r=Math.max(n-Math.abs(e-t),0)/n;return Math.min(e,t)-r*r*n*.25},Us=(e,t,n)=>-Hs(-e,-t,n),Ws=class e{prims;floor;bone=-1;cells=[];cuts;o=[0,0,0];n=[1,1,1];static size=.04;constructor(t,n=-1e9){this.prims=t,this.floor=n;let r=[1e9,1e9,1e9],i=[-1e9,-1e9,-1e9];for(let e of t)if(e.op!==Fs)for(let t=0;t<3;t++)r[t]=Math.min(r[t],e.lo[t]),i[t]=Math.max(i[t],e.hi[t]);let a=e.size;this.o=r,this.n=[0,1,2].map(e=>Math.max(1,Math.ceil((i[e]-r[e])/a)));let o=Array.from({length:this.n[0]*this.n[1]*this.n[2]},()=>[]);t.forEach((e,t)=>{if(e.op===Fs){for(let e of o)e.push(t);return}let n=[0,1,2].map(t=>Math.max(0,Math.floor((e.lo[t]-r[t])/a))),i=[0,1,2].map(t=>Math.min(this.n[t]-1,Math.floor((e.hi[t]-r[t])/a)));for(let e=n[0];e<=i[0];e++)for(let r=n[1];r<=i[1];r++)for(let a=n[2];a<=i[2];a++)o[(e*this.n[1]+r)*this.n[2]+a].push(t)}),this.cells=o.map(e=>Int32Array.from(e)),this.cuts=Int32Array.from(t.flatMap((e,t)=>e.op===Fs?[t]:[]))}list(t,n,r){let i=e.size,a=Math.floor((t-this.o[0])/i),o=Math.floor((n-this.o[1])/i),s=Math.floor((r-this.o[2])/i);return a<0||o<0||s<0||a>=this.n[0]||o>=this.n[1]||s>=this.n[2]?this.cuts:this.cells[(a*this.n[1]+o)*this.n[2]+s]}sample(e,t,n){let r=1e9,i=1e9;this.bone=-1;let a=this.prims,o=this.list(e,t,n);for(let s=0;s<o.length;s++){let c=a[o[s]];if(c.op!==Fs&&(e<c.lo[0]||e>c.hi[0]||t<c.lo[1]||t>c.hi[1]||n<c.lo[2]||n>c.hi[2]))continue;let l=Vs(c,e,t,n);c.op===Ns?(l<i&&(i=l,this.bone=c.bone),r=Hs(r,l,c.k)):r=c.op===Ps?Us(r,-l,c.k):Us(r,l,c.k)}return Math.max(r,this.floor-t)}bones(e,t,n,r){r.fill(1/0);let i=this.list(e,t,n);for(let a=0;a<i.length;a++){let o=this.prims[i[a]];if(o.op!==Ns||e<o.lo[0]||e>o.hi[0]||t<o.lo[1]||t>o.hi[1]||n<o.lo[2]||n>o.hi[2])continue;let s=Vs(o,e,t,n);s<r[o.bone]&&(r[o.bone]=s)}return r}},Gs=nr,Ks=e=>e>=G.thighL&&e<=G.toeL?e+4:e>=G.armL&&e<=G.handL?e+3:e,qs=e=>[-e[0],e[1],e[2]];function Js(e){return[...e(e=>e,e=>e,1),...e(qs,Ks,-1)]}var Ys=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n],Xs=(e,t)=>{let n=Dr[e],r=Gs[e];return[r[0]+n[0]*t[0]+n[1]*t[1]+n[2]*t[2],r[1]+n[3]*t[0]+n[4]*t[1]+n[5]*t[2],r[2]+n[6]*t[0]+n[7]*t[1]+n[8]*t[2]]},Zs=e=>Float64Array.from(Dr[e]);function Qs(e,t){let n=(t,n)=>t+(n-t)*e,r=e=>e*t,i=1-.08*e,a=[Q(G.pelvis,.04,[0,.93,-.008],[n(.152,.168)+r(.035),n(.11,.112),n(.102,.108)+r(.03)]),Q(G.pelvis,.05,[0,.975,.03],[n(.125,.13)+r(.03),.075,.07+r(.05)]),...Js(e=>[Q(G.pelvis,.045,e([n(.064,.072),n(.872,.868),-.052]),[n(.074,.083)+r(.015),n(.088,.094),n(.066,.078)+r(.02)])]),Q(G.spine,.07,[0,1.075,-.002],[n(.136,.124)+r(.045),.12,n(.098,.092)+r(.04)]),Q(G.spine,.06,[0,1.045,.035+r(.02)],[.1+r(.045),.085+r(.03),.055+r(.055)]),Q(G.chest,.06,[0,1.255,-.01],[n(.152,.136)+r(.03),.158,n(.105,.097)+r(.025)]),Q(G.chest,.05,[0,1.335,-.048],[n(.15,.132)+r(.02),.105,.072]),...Js(e=>[Q(G.chest,.06,e([n(.064,.06),n(1.29,1.268),n(.03,.04)]),[n(.064,.062)+r(.01),n(.05,.056),n(.046,.052)+r(.012)]),Rs(G.chest,.05,e([0,1.445,-.04]),e([n(.148,.132),1.412,-.035]),n(.05,.044)+r(.01),n(.044,.038))]),Rs(G.neck,.04,[0,1.4,-.034],[0,1.635,-.012],n(.056,.049)+r(.012),n(.049,.043)+r(.008))];return a.push(...Js((e,t)=>{let a=Gs[G.armL],o=Gs[G.foreL],s=Gs[G.handL],c=Zs(t(G.armL)),l=Zs(t(G.foreL)),u=t=>e(Xs(G.handL,t));return[Q(t(G.armL),.03,e([n(.18,.166),1.383,-.03]),[n(.05,.043)+r(.014),.066,n(.054,.047)+r(.012)],c),Rs(t(G.armL),.025,e(Ys(a,o,.08)),e(o),n(.045,.039)+r(.012),n(.035,.03)+r(.008)),Q(t(G.armL),.025,e(Ys(a,o,.45)),[n(.039,.034)+r(.01),.08,n(.04,.035)+r(.01)],c),Rs(t(G.foreL),.025,e(o),e(s),n(.034,.03)+r(.008),n(.025,.022)+r(.003)),Q(t(G.foreL),.025,e(Ys(o,s,.27)),[n(.036,.031)+r(.008),.07,n(.034,.03)+r(.008)],l),Q(t(G.handL),.014,u([-.003,-.052*i,-.004]),[.016*i,.047*i,.04*i],l),Q(t(G.handL),.012,u([-.007,-.122*i,.004]),[.013*i,.042*i,.035*i],l),Rs(t(G.handL),.01,u([-.012,-.028*i,.026]),u([-.02,-.082*i,.04]),.0115*i,.009*i)]})),a.push(...Js((e,t)=>[Rs(t(G.thighL),.03,e([.088,.92,-.006]),e([.092,.5,.01]),n(.084,.088)+r(.025),.05+r(.008)),Q(t(G.thighL),.035,e([.092,.71,.022]),[.067+r(.016),.16,.063+r(.016)]),Q(t(G.thighL),.04,e([n(.11,.122),.84,-.012]),[n(.058,.064)+r(.012),.085,.068]),Q(t(G.shinL),.025,e([.093,.49,.012]),[.041,.046,.04]),Rs(t(G.shinL),.025,e([.093,.48,.006]),e([.094,.11,-.018]),.046+r(.006),.03),Q(t(G.shinL),.03,e([.094,.355,-.028]),[.044+r(.01),.1,.047+r(.01)]),Q(t(G.footL),.02,e([.094,.062,-.034*i]),[.039,.058,.052*i]),Q(t(G.footL),.03,e([.096,.045,.045*i]),[.044,.041,.09*i]),zs(t(G.footL),.008,e([.096,.012,.055*i]),[.046,.012,.135*i],.011),Q(t(G.toeL),.025,e([.097,.034,.14*i]),[.041,.03,.057*i])])),a}var $s=[0,1.637,-.012];function ec(e,t){let n=(t,n)=>t+(n-t)*e,r=e=>e*t;return[Q(G.head,0,$s,[n(.077,.074),.094,n(.097,.094)]),Q(G.head,.03,[0,1.585,.029],[n(.062,.058)+r(.01),.078,.067]),...Js(e=>[Rs(G.head,.035,e([n(.046,.043),1.578,0]),e([.02,1.518,n(.058,.055)]),n(.019,.016)+r(.009),.015),Q(G.head,.008,e([.077,1.603,-.008]),[.01,.028,.018])]),Q(G.head,.02,[0,1.513,n(.07,.066)],[n(.024,.02),.02,.018]),Q(G.head,.03,[0,1.637,.07],[.056,n(.014,.011),.02]),Rs(G.head,.018,[0,1.626,.09],[0,1.59,.103],.007,n(.0095,.0085)),Q(G.head,.014,[0,1.585,.1],[.012,.01,.01]),Q(G.head,.016,[0,1.547,.086],[.02,.011,.009]),...Js(e=>[Q(G.head,.014,e([.031,1.617,.1]),[.017,.011,.009],null,Ps)]),...Js(e=>[Q(G.head,.002,e([.031,1.616,.082]),[.0125,.0125,.0125])]),Rs(G.neck,.03,[0,1.44,-.034],[0,1.6,-.012],n(.052,.045)+r(.012),n(.046,.04)+r(.008))]}var tc={body:0,hairLong:1,bun:2,ponytail:3,cap:4,skirt:5,coat:6,backpack:7,bag:8,canopy:9,phone:10,cup:11,tote:12,shaft:13,screen:14,lid:15,strap:16};function nc(e,t,n,r,i){let a=[],o=t.map(e=>{let t=[e[0],e[1],e[2]];for(let e=0;e<4;e++){let e=r.sample(t[0],t[1],t[2])-i-n,a=cc(r,t[0],t[1],t[2]),o=a[0]*a[0]+a[1]*a[1]+a[2]*a[2]||1;t=[t[0]-a[0]*e/o,t[1]-a[1]*e/o,t[2]-a[2]*e/o]}return t});for(let t=1;t<o.length;t++){let r=o[t-1],i=o[t];a.push(Rs(e,.006,r,i,n,n))}return a}var rc=e=>Float64Array.from([1,0,0,0,Math.cos(e),-Math.sin(e),0,Math.sin(e),Math.cos(e)]),ic=e=>e>=0?G.thighL:G.thighR,ac=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function oc(e){let t=e=>[G.chest,G.head,ac(1.42,1.53,e[1])],n=e=>[G.pelvis,ic(e[0]),.5*ac(.95,.55,e[1])*ac(.01,.07,Math.abs(e[0]))],r=Bs([0,0,.026],[0,0,1]),i=Gs[G.handR],a=e=>{let t=Dr[G.handR];return[i[0]+t[0]*e[0]+t[1]*e[1]+t[2]*e[2],i[1]+t[3]*e[0]+t[4]*e[1]+t[5]*e[2],i[2]+t[6]*e[0]+t[7]*e[1]+t[8]*e[2]]},o=Gs[G.handL],s=e=>{let t=Dr[G.handL];return[o[0]+t[0]*e[0]+t[1]*e[1]+t[2]*e[2],o[1]+t[3]*e[0]+t[4]*e[1]+t[5]*e[2],o[2]+t[6]*e[0]+t[7]*e[1]+t[8]*e[2]]},c=Float64Array.from(Dr[G.handL]);return[{part:tc.hairLong,prims:[Q(G.head,.04,[0,1.646,-.016],[.088,.104,.109]),Rs(G.chest,.05,[0,1.6,-.05],[0,1.37,-.082],.086,.07),...Js(e=>[Rs(G.head,.04,e([.06,1.62,-.01]),e([.07,1.47,-.03]),.03,.022)]),r],lo:[-.13,1.3,-.19],hi:[.13,1.76,.06],weights:t},{part:tc.bun,prims:[Q(G.head,.01,[0,1.676,-.1],[.04,.038,.035])],lo:[-.06,1.62,-.15],hi:[.06,1.73,-.05]},{part:tc.ponytail,prims:[Q(G.head,.01,[0,1.665,-.098],[.02,.02,.02]),Rs(G.head,.02,[0,1.66,-.11],[0,1.45,-.125],.026,.013)],lo:[-.05,1.42,-.17],hi:[.05,1.7,-.07],weights:t},{part:tc.cap,prims:[Q(G.head,0,[0,1.669,-.01],[.0875,.074,.101]),Bs([0,1.654,0],[0,-1,0]),Q(G.head,.004,[0,1.661,.088],[.079,.0075,.072])],lo:[-.11,1.63,-.13],hi:[.11,1.76,.17]},{part:tc.skirt,prims:[Object.assign(Rs(G.pelvis,0,[0,.97,-.01],[0,.5,-.01],.168,.25),{zs:.78}),Bs([0,.5,0],[0,-1,0]),Bs([0,.915,0],[0,1,0])],lo:[-.3,.48,-.25],hi:[.3,1.02,.25],weights:n,morphs:!0},{part:tc.coat,prims:[Object.assign(Rs(G.pelvis,0,[0,.98,-.01],[0,.46,-.01],.19,.226),{zs:.72}),Bs([0,.46,0],[0,-1,0]),Bs([0,.97,0],[0,1,0])],lo:[-.27,.44,-.22],hi:[.27,1.04,.22],weights:e=>[G.pelvis,ic(e[0]),.35*ac(.95,.55,e[1])*ac(.01,.07,Math.abs(e[0]))],morphs:!0},{part:tc.backpack,prims:[zs(G.chest,.02,[0,1.2,-.162],[.135,.175,.06],.045,rc(.08)),zs(G.chest,.015,[0,1.11,-.225],[.1,.075,.02],.016,rc(.08))],lo:[-.18,.98,-.31],hi:[.18,1.42,-.1],weights:e=>[G.spine,G.chest,ac(1.12,1.34,e[1])]},{part:tc.strap,prims:[...Js(t=>nc(G.chest,[t([.085,1.34,-.135]),t([.1,1.46,-.06]),t([.11,1.45,.02]),t([.105,1.38,.09]),t([.1,1.29,.12]),t([.11,1.17,.1])],.011,e,.006))],lo:[-.18,1.1,-.18],hi:[.18,1.5,.16]},{part:tc.bag,prims:[zs(G.pelvis,.01,[-.205,.96,-.02],[.034,.1,.125],.02),...nc(G.chest,[[-.2,1.06,.05],[-.13,1.17,.11],[-.02,1.29,.12],[.07,1.39,.09],[.11,1.46,0],[.08,1.4,-.1],[-.04,1.27,-.12],[-.17,1.12,-.1],[-.205,1.06,-.07]],.009,e,.004)],lo:[-.26,.84,-.18],hi:[.16,1.5,.16],weights:e=>[G.pelvis,G.chest,ac(1.04,1.12,e[1])]},{part:tc.tote,prims:[zs(G.handL,.01,s([.012,-.28,0]),[.028,.15,.16],.014,c),Rs(G.handL,.006,s([0,-.075,0]),s([.008,-.135,.07]),.008,.008),Rs(G.handL,.006,s([0,-.075,0]),s([.008,-.135,-.07]),.008,.008)],lo:[.15,.35,-.22],hi:[.42,.86,.2],weights:()=>[G.handL,G.handL,0]},{part:tc.cup,prims:[Rs(G.handR,.004,a([.012,-.075,-.06]),a([.012,-.075,.07]),.034,.041)],lo:[-.42,.68,-.16],hi:[-.18,.86,.12],weights:()=>[G.handR,G.handR,0]}]}var sc=[0,0,0];function cc(e,t,n,r,i=4e-4){let a=e.sample(t+i,n-i,r-i),o=e.sample(t-i,n-i,r+i),s=e.sample(t-i,n+i,r-i),c=e.sample(t+i,n+i,r+i),l=1/(4*i);return sc[0]=(a-o-s+c)*l,sc[1]=(-a-o+s+c)*l,sc[2]=(-a+o-s+c)*l,sc}var lc=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];function uc(e,t,n,r,i=0){let a=Math.max(1,Math.ceil((n[0]-t[0])/r)),o=Math.max(1,Math.ceil((n[1]-t[1])/r)),s=Math.max(1,Math.ceil((n[2]-t[2])/r)),c=o+1,l=s+1,u=(e,t,n)=>(e*c+t)*l+n,d=new Float32Array((a+1)*c*l).fill(NaN),f=(n,a,o)=>{let s=u(n,a,o);return Number.isNaN(d[s])&&(d[s]=e.sample(t[0]+n*r,t[1]+a*r,t[2]+o*r)-i),d[s]},p=4*r*1.9;for(let e=0;e<a;e+=4)for(let t=0;t<o;t+=4)for(let n=0;n<s;n+=4){let r=Math.min(a,e+4),i=Math.min(o,t+4),c=Math.min(s,n+4),l=1/0,m=-1/0;for(let a of[e,r])for(let e of[t,i])for(let t of[n,c]){let n=f(a,e,t);l=Math.min(l,n),m=Math.max(m,n)}let h=l>p||m<-p;for(let a=e;a<=r;a++)for(let e=t;e<=i;e++)for(let t=n;t<=c;t++)if(h){let n=u(a,e,t);Number.isNaN(d[n])&&(d[n]=l>0?l:m)}else f(a,e,t)}let m=new Int32Array(a*o*s).fill(-1),h=(e,t,n)=>m[(e*o+t)*s+n],g=[],_=new Float64Array(8);for(let e=0;e<a;e++)for(let n=0;n<o;n++)for(let i=0;i<s;i++){let a=0;for(let t=0;t<8;t++)_[t]=d[u(e+(t&1),n+(t>>1&1),i+(t>>2&1))],_[t]<0&&(a|=1<<t);if(a===0||a===255)continue;let c=0,l=0,f=0,p=0;for(let[e,t]of lc){if(_[e]<0==_[t]<0)continue;let n=_[e]/(_[e]-_[t]);c+=(e&1)+((t&1)-(e&1))*n,l+=(e>>1&1)+((t>>1&1)-(e>>1&1))*n,f+=(e>>2&1)+((t>>2&1)-(e>>2&1))*n,p++}m[(e*o+n)*s+i]=g.length/3,g.push(t[0]+(e+c/p)*r,t[1]+(n+l/p)*r,t[2]+(i+f/p)*r)}let v=[],y=(e,t,n,r)=>{e>=0&&t>=0&&n>=0&&r>=0&&v.push(e,t,n,r)};for(let e=0;e<a;e++)for(let t=1;t<o;t++)for(let n=1;n<s;n++)d[u(e,t,n)]<0!=d[u(e+1,t,n)]<0&&y(h(e,t-1,n-1),h(e,t,n-1),h(e,t,n),h(e,t-1,n));for(let e=0;e<o;e++)for(let t=1;t<a;t++)for(let n=1;n<s;n++)d[u(t,e,n)]<0!=d[u(t,e+1,n)]<0&&y(h(t-1,e,n-1),h(t,e,n-1),h(t,e,n),h(t-1,e,n));for(let e=0;e<s;e++)for(let t=1;t<a;t++)for(let n=1;n<o;n++)d[u(t,n,e)]<0!=d[u(t,n,e+1)]<0&&y(h(t-1,n-1,e),h(t,n-1,e),h(t,n,e),h(t-1,n,e));let b=g.length/3,x=new Float32Array(g),S=new Float32Array(b*3),C=i*.5;for(let t=0;t<b;t++){let n=g[t*3],i=g[t*3+1],a=g[t*3+2];for(let t=0;t<1;t++){let t=e.sample(n,i,a)-C,o=cc(e,n,i,a),s=o[0]*o[0]+o[1]*o[1]+o[2]*o[2];if(s<1e-8)break;let c=t/s,l=Math.abs(c)*Math.sqrt(s);l>r&&(c*=r/l),n-=o[0]*c,i-=o[1]*c,a-=o[2]*c}let o=cc(e,n,i,a),s=Math.hypot(o[0],o[1],o[2])||1;x.set([n,i,a],t*3),S.set([o[0]/s,o[1]/s,o[2]/s],t*3)}let w=[],T=(e,t)=>x[e*3+t],E=(e,t,n)=>{let r=T(t,0)-T(e,0),i=T(t,1)-T(e,1),a=T(t,2)-T(e,2),o=T(n,0)-T(e,0),s=T(n,1)-T(e,1),c=T(n,2)-T(e,2),l=i*c-a*s,u=a*o-r*c,d=r*s-i*o;l*(S[e*3]+S[t*3]+S[n*3])+u*(S[e*3+1]+S[t*3+1]+S[n*3+1])+d*(S[e*3+2]+S[t*3+2]+S[n*3+2])>=0?w.push(e,t,n):w.push(e,n,t)},D=(e,t)=>(T(e,0)-T(t,0))**2+(T(e,1)-T(t,1))**2+(T(e,2)-T(t,2))**2;for(let e=0;e<v.length;e+=4){let[t,n,r,i]=[v[e],v[e+1],v[e+2],v[e+3]];D(t,r)<=D(n,i)?(E(t,n,r),E(t,r,i)):(E(t,n,i),E(n,r,i))}return{pos:x,nrm:S,idx:w}}var dc=new Map;{let e=(e,t)=>{let n=[Gs[t][0]-Gs[e][0],Gs[t][1]-Gs[e][1],Gs[t][2]-Gs[e][2]],r=Math.hypot(...n);return[n[0]/r,n[1]/r,n[2]/r]};dc.set(G.spine,{r:.07,axis:[0,1,0]}),dc.set(G.chest,{r:.09,axis:[0,1,0]}),dc.set(G.neck,{r:.045,axis:[0,1,0]}),dc.set(G.head,{r:.035,axis:[0,1,0]});for(let t of[0,1]){let n=t?G.thighR:G.thighL,r=t?G.armR:G.armL;dc.set(n+1,{r:.05,axis:e(n,n+1)}),dc.set(n+2,{r:.035,axis:e(n+1,n+2)}),dc.set(n+3,{r:.022,axis:[0,0,1]}),dc.set(r+1,{r:.045,axis:e(r,r+1)}),dc.set(r+2,{r:.028,axis:e(r+1,r+2)})}}var fc=new Float64Array(19);function pc(e,t,n,r){e.bones(t,n,r,fc);let i=-1,a=-1;for(let e=0;e<19;e++)fc[e]<1/0&&(i<0||fc[e]<fc[i]?(a=i,i=e):(a<0||fc[e]<fc[a])&&(a=e));if(i<0)return[G.chest,G.chest,0];if(a<0)return[i,i,0];let o=Qn[a]===i?a:Qn[i]===a?i:-1,s=o>=0?dc.get(o):void 0;if(s){let e=Gs[o],i=(t-e[0])*s.axis[0]+(n-e[1])*s.axis[1]+(r-e[2])*s.axis[2],a=ac(-s.r,s.r,i);return[Qn[o],o,a]}let c=.5*Math.max(0,1-(fc[a]-fc[i])/.028);return[i,a,c]}function mc(e,t,n,r,i,a,o){let s=0,c=1;for(let l=1;l<=4;l++){let u=.017*l,d=t+i*u,f=n+a*u,p=r+o*u,m=f;for(let t of e)m=Math.min(m,t.sample(d,f,p));s+=Math.max(0,u-m)*c,c*=.7}return Math.min(1,Math.max(.12,1-7*s))}function hc(e,t,n,r,i,a,o=!0){let s=e.sample(n,r,i)-t.sample(n,r,i);for(let e=0;o&&e<1;e++){let e=t.sample(n+a[0]*s,r+a[1]*s,i+a[2]*s);s-=e}return Math.max(-.07,Math.min(.07,s))}function gc(e,t){return Math.round(Math.max(0,Math.min(1,e))*127)*2048+Math.round((Math.max(-.08,Math.min(.08,t))+.08)/.16*2047)}function _c(e,t,n,r,i,a,o,s){let c=e.pos.length/3,l=new Float32Array(c*4),u=new Float32Array(c*4);for(let d=0;d<c;d++){let c=e.pos[d*3],f=e.pos[d*3+1],p=e.pos[d*3+2],m=[e.nrm[d*3],e.nrm[d*3+1],e.nrm[d*3+2]],[h,g,_]=t(c,f,p);_>.5&&([h,g]=[g,h],_=1-_),_<.004&&(g=h),l[d*4]=h+32*g,l[d*4+1]=g===h?0:_,l[d*4+2]=(o?o(c,f,p,h):h)+32*n(c,f,p);let v=i?i(c,f,p,m):0;l[d*4+3]=s?s(c,f,p,[m[0]*v,m[1]*v,m[2]*v]):0,u[d*4]=m[0]*v,u[d*4+1]=m[1]*v,u[d*4+2]=m[2]*v,u[d*4+3]=gc(r(c,f,p,m),a?a(c,f,p,m):0)}return{pos:e.pos,nrm:e.nrm,idx:e.idx,skin:l,morph:u}}function vc(e,t,n,r=[0,-.075,0]){let i=new k(e.map(([e,t])=>new E(Math.max(1e-4,e),t)),t);i.rotateX(Math.PI/2);let a=Dr[G.handR],o=Gs[G.handR],s=i.attributes.position,c=i.attributes.normal,l=s.count,u=new Float32Array(l*3),d=new Float32Array(l*3);for(let e=0;e<l;e++){let t=[s.getX(e)+r[0],s.getY(e)+r[1],s.getZ(e)+r[2]],n=[c.getX(e),c.getY(e),c.getZ(e)];for(let r=0;r<3;r++)u[e*3+r]=o[r]+a[r*3]*t[0]+a[r*3+1]*t[1]+a[r*3+2]*t[2],d[e*3+r]=a[r*3]*n[0]+a[r*3+1]*n[1]+a[r*3+2]*n[2]}let f=Array.from(i.index.array),p=new Float32Array(l*4),m=new Float32Array(l*4),h=e.length;for(let e=0;e<l;e++)p[e*4]=G.handR*33,p[e*4+2]=G.handR+32*n(e%h),m[e*4+3]=gc(1,0);return i.dispose(),{pos:u,nrm:d,idx:f,skin:p,morph:m}}function yc(e){let t=e>=2?3:6,n=[[1e-4,-.1],[.012,-.095],[.012,.02],[.006,.03],[.006,.565]],r=[[.03,.575],[.49,.582]];for(let e=t;e>=0;e--){let n=e/t;r.push([.5*Math.sin(n*Math.PI/2)**.9+1e-4,.808-.21*(1-Math.cos(n*Math.PI/2))])}return r.push([1e-4,.83]),vc([...n,...r],e>=2?8:16,e=>e<n.length?tc.shaft:tc.canopy)}function bc(){let e=new de(.009,.148,.071),t=Dr[G.handR],n=Gs[G.handR],r=e.attributes.position,i=e.attributes.normal,a=r.count,o=new Float32Array(a*3),s=new Float32Array(a*3),c=new Float32Array(a*4),l=new Float32Array(a*4);for(let e=0;e<a;e++){let a=[r.getX(e)+.024,r.getY(e)-.085,r.getZ(e)+.005],u=[i.getX(e),i.getY(e),i.getZ(e)];for(let r=0;r<3;r++)o[e*3+r]=n[r]+t[r*3]*a[0]+t[r*3+1]*a[1]+t[r*3+2]*a[2],s[e*3+r]=t[r*3]*u[0]+t[r*3+1]*u[1]+t[r*3+2]*u[2];c[e*4]=G.handR*33,c[e*4+2]=G.handR+32*(i.getX(e)>.5?tc.screen:tc.phone),l[e*4+3]=gc(1,0)}let u=Array.from(e.index.array);return e.dispose(),{pos:o,nrm:s,idx:u,skin:c,morph:l}}var xc=[{body:.035,head:.015,part:.046,fat:.003},{body:.062,head:.03,part:.068,fat:.01},{body:.075,head:.04,part:.08,fat:.018}],Sc=new Map;function Cc(){return{top:[Object.assign(Rs(G.chest,.05,[0,1.36,-.012],[0,.85,-.008],.158,.168),{zs:.69}),...Js((e,t)=>[Rs(t(G.armL),.02,e(Ys(Gs[G.armL],Gs[G.foreL],.1)),e(Gs[G.foreL]),.06,.05),Rs(t(G.foreL),.02,e(Gs[G.foreL]),e(Gs[G.handL]),.05,.043)])],legs:[...Js((e,t)=>[Object.assign(Rs(t(G.thighL),.02,e([.094,.86,-.004]),e([.1,.075,0]),.095,.058),{zs:.95})]),Q(G.pelvis,.05,[0,.9,-.02],[.17,.1,.125])]}}var wc=.002,Tc=e=>Math.max(0,Math.min(31,Math.round(e/wc))),Ec=null;function Dc(){let e=new Ws(Qs(0,0),0),t=Cc();return{garmentTop:new Ws(t.top),garmentLegs:new Ws(t.legs),body:e,head:new Ws(ec(0,0)),bodyF:new Ws(Qs(1,0),0),bodyH:new Ws(Qs(0,1),0),headF:new Ws(ec(1,0)),headH:new Ws(ec(0,1)),whole:new Ws([...Qs(0,0),...ec(0,0)].filter(e=>e.op===Ns),0),parts:oc(e).map(e=>({def:e,field:new Ws(e.prims)}))}}function Oc(e){let t=xc[Math.max(0,Math.min(2,e))],{body:n,head:r,bodyF:i,bodyH:a,headF:o,headH:s,whole:c,parts:l,garmentTop:u,garmentLegs:d}=Ec??=Dc(),f=(e,t,n,r)=>{let i=ac(1.43,1.31,t),a=(e,t,n)=>Math.max(0,-u.sample(e,t,n))*i,o=(e,t,n)=>Math.max(0,-d.sample(e,t,n));return Tc(a(e,t,n))+32*Tc(a(e+r[0],t+r[1],n+r[2]))+1024*Tc(o(e,t,n))+32768*Tc(o(e+r[0],t+r[1],n+r[2]))},p=[],m=(e,t,n,r)=>mc([c],e,t,n,r[0],r[1],r[2]),h=uc(n,[-.36,-.005,-.2],[.36,1.6,.3],t.body,t.fat);p.push(_c(h,(e,t,r)=>pc(n,e,t,r),()=>tc.body,m,(e,t,r,a)=>hc(n,i,e,t,r,a),(e,t,r,i)=>hc(n,a,e,t,r,i),void 0,f));let g=uc(r,[-.115,1.462,-.135],[.115,1.755,.13],t.head,t.fat*.4);p.push(_c(g,(e,t,n)=>pc(r,e,t,n),()=>tc.body,m,(e,t,n,i)=>hc(r,o,e,t,n,i),(e,t,n,i)=>hc(r,s,e,t,n,i)));for(let{def:r,field:o}of l){if(e>=2&&(r.part===tc.cup||r.part===tc.strap||r.part===tc.tote||r.part===tc.ponytail))continue;let s=uc(o,r.lo,r.hi,r.part===tc.cup?Math.min(t.part,.014):t.part,t.fat*(r.part===tc.cap?.6:.4)),l=r.weights;p.push(_c(s,(e,t,n)=>l?l([e,t,n]):pc(o,e,t,n),()=>r.part,(e,t,n,r)=>mc([c,o],e,t,n,r[0],r[1],r[2]),r.morphs?(e,t,r,a)=>hc(n,i,e,t,r,a,!1):null,r.morphs?(e,t,r,i)=>hc(n,a,e,t,r,i,!1):null,(e,t,n,i)=>r.part===tc.hairLong||r.part===tc.ponytail?G.head:i))}p.push(yc(e)),e<2&&(p.push(bc()),p.push(vc([[.042,.07],[.043,.076],[.038,.083],[1e-4,.083]],e?10:16,()=>tc.lid,[.012,-.075,0])));let _=0,v=0;for(let e of p)_+=e.pos.length/3,v+=e.idx.length;let y=new Float32Array(_*3),b=new Float32Array(_*3),x=new Float32Array(_*4),S=new Float32Array(_*4),C=_>65535?new Uint32Array(v):new Uint16Array(v),w=0,T=0;for(let e of p){y.set(e.pos,w*3),b.set(e.nrm,w*3),x.set(e.skin,w*4),S.set(e.morph,w*4);for(let t of e.idx)C[T++]=t+w;w+=e.pos.length/3}let E={attrs:{position:new Oe(y,3),normal:new Oe(b,3),skin:new Oe(x,4),morph:new Oe(S,4)},index:new Oe(C,1),triangles:v/3};return Sc.set(e,E),E}function kc(e=0){let t=Sc.get(e)??Oc(e),n=new Me;for(let[e,r]of Object.entries(t.attrs))n.setAttribute(e,r);return n.setIndex(t.index),n.boundingSphere=new L(new z(0,1,0),2.2),n.boundingBox=new xe(new z(-.7,-.05,-.7),new z(.7,2.2,.9)),n}var Ac=[{kind:`walk`,hold:`none`,frames:32,period:0},{kind:`walk`,hold:`umbrella`,frames:32,period:0},{kind:`walk`,hold:`phone`,frames:32,period:0},{kind:`walk`,hold:`coffee`,frames:32,period:0},{kind:`stand`,hold:`none`,frames:48,period:12},{kind:`stand`,hold:`umbrella`,frames:48,period:12},{kind:`stand`,hold:`phone`,frames:48,period:12},{kind:`stand`,hold:`coffee`,frames:48,period:12},{kind:`sit`,hold:`none`,frames:48,period:12},{kind:`ride`,hold:`none`,frames:32,period:0}],jc=[[0,4],[4,4],[9,9],[8,8],[1,5],[2,6],[3,7]],Mc=57,Nc=null,Pc=[];function Fc(){if(Nc)return Nc;let e=Ac.reduce((e,t)=>e+t.frames+1,0),t=new Uint16Array(Mc*4*e),n=new Hr,r=new Float32Array(228),i=0;for(let e of Ac){Pc.push(new B(i,e.frames,e.period,0));for(let a=0;a<=e.frames;a++){let o=a%e.frames/e.frames;n.pose({kind:e.kind,hold:e.hold,phase:e.period?0:o*Math.PI*2,speed:1.35,time:e.period*o}),n.skin(r);for(let e=0;e<r.length;e++)t[i*Mc*4+e]=re.toHalfFloat(r[e]);i++}}return Nc=new Re(t,Mc,e,g,j),Nc.minFilter=Nc.magFilter=p,Nc.generateMipmaps=!1,Nc.needsUpdate=!0,Nc}function Ic(){let e=new Uint16Array(Mc*4),t=new Float32Array(228),n=new Re(e,Mc,1,g,j);return n.minFilter=n.magFilter=p,n.generateMipmaps=!1,n.needsUpdate=!0,{texture:n,write(r){r.skin(t);for(let n=0;n<t.length;n++)e[n]=re.toHalfFloat(t[n]);n.needsUpdate=!0}}}var Lc=null,Rc=()=>Lc??=Ic().texture;(()=>{let e=new Hr,t=[0,0,0];for(let n=0;n<8;n++){e.pose({kind:`walk`,hold:`umbrella`,phase:n/8*Math.PI*2,speed:1.35,time:0});let r=e.point(G.handR,...Xs(G.handR,[0,-.075,0]));for(let e=0;e<3;e++)t[e]+=r[e]/8}return t})();var zc=e=>{let t=new V(e);return`vec3(${t.r.toFixed(4)},${t.g.toFixed(4)},${t.b.toFixed(4)})`},Bc=(e,t)=>{let n=t.map(zc);return`vec3 ${e}(float t){t=clamp(t,0.,1.)*${(n.length-1).toFixed(1)};`+n.slice(0,-1).map((e,t)=>`if(t<${(t+1).toFixed(1)})return mix(${e},${n[t+1]},t-${t.toFixed(1)});`).join(``)+`return ${n.at(-1)};}`},Vc=(e,t)=>`vec3 ${e}(int i){${t.map((e,t)=>`if(i==${t})return ${zc(e)};`).join(``)}return ${zc(t[0])};}`,Hc=[0xefd5c5,0xe2bea6,0xd0a58a,0xb98c6e,0x9d7155,8279614,6242350,4335902],Uc=[1380623,2825493,4665375,7031344,9399109,0xb99363,8010274,9341831,0xcdcac3],Wc=[1447446,0xe7e5df,3810326,1778227,0x9a9890,5978658,855309,8002845],Gc=[2759184,4861466,3885658,5069370],Kc=`
#define L_SKIN 0
#define L_TOP 1
#define L_BOTTOM 2
#define L_SHOE 3
#define L_HAIR 4
#define L_COAT 5
#define L_INNER 6
#define L_SOCK 7
#define L_SOLE 8
#define L_ACC 9
#define L_STRAP 10
#define L_DARK 11
#define L_EYE 12
#define L_IRIS 13
#define L_LIP 14
#define L_BROW 15
#define L_BELT 16
#define L_SCREEN 17
#define L_CUP 18
#define L_LID 19
#define L_CANOPY 20
#define L_SHAFT 21
struct Outfit {
  int hair; int recede; int facial; int coatKind; int bag; int iris;
  bool skirt; bool coat; bool open; bool backpack; bool hat;
  float sleeve; float leg; float coatLen;
  int top; int bottom; int shoe; int pattern; int shoeColour;
};
Outfit crowdOutfit(float style, float dp, float bp){
  int s = int(style + .5), d = int(dp + .5), b = int(bp + .5);
  Outfit o;
  int hs = s & 3;
  o.hat = hs == 3;
  o.skirt = (s & 4) != 0;
  o.backpack = (s & 32) != 0;
  o.coat = (s & 128) != 0;
  o.shoeColour = (s >> 8) & 7;
  int sl = d & 15, lg = (d >> 4) & 15, cl = (d >> 8) & 15;
  o.sleeve = sl > 0 ? float(sl) / 15. : ((s & 8) != 0 ? 1. : .3);
  o.leg = lg > 0 ? float(lg) / 15. : ((s & 16) != 0 ? .42 : (o.skirt ? .45 : 1.));
  o.coatLen = cl > 0 ? float(cl) / 15. : .2;
  o.top = (d >> 12) & 7; o.bottom = (d >> 15) & 7; o.shoe = (d >> 18) & 7; o.pattern = (d >> 21) & 7;
  int h = b & 15;
  o.hair = h > 0 ? h : (hs == 1 ? 4 : hs == 2 ? 5 : 2);
  o.recede = (b >> 4) & 3; o.facial = (b >> 6) & 3; o.coatKind = (b >> 8) & 3; o.open = ((b >> 10) & 1) != 0;
  o.bag = (s & 64) != 0 ? 1 + ((b >> 11) & 3) : 0;
  o.iris = (b >> 13) & 3;
  return o;
}
// hairline height around the skull (a: angle from the front, 0…π), raised at the front by recession
// skin above the neckline (front: crew, open collar or v; back: the nape), shirt collars excepted
bool crowdNeckSkin(Outfit o, vec3 p){
  float ax = abs(p.x);
  if ((o.top == 1 || o.top == 5) && p.z < .03 && p.y < 1.475) return false;
  if (p.z > 0.) return p.y > (o.top == 1 || o.top == 4 ? 1.39 + ax * 1.6 : 1.428 + ax * .4);
  return p.y > 1.452 + ax * .3;
}
float crowdHairline(float a, int recede){
  float y = mix(1.668, 1.652, smoothstep(0., .75, a));
  y = mix(y, 1.6, smoothstep(.95, 1.28, a));
  y = mix(y, 1.627, smoothstep(1.32, 1.58, a));
  y = mix(y, 1.565, smoothstep(1.75, 2.6, a));
  return y + float(recede) * .016 * (1. - smoothstep(.3, 1.2, a));
}
float crowdHairAbove(vec3 p, Outfit o){
  vec3 q = p - vec3(0., 1.637, -.012);
  float a = abs(atan(q.x, q.z));
  if (o.hair == 8) return (a > 1.05 && p.y < 1.665) ? p.y - crowdHairline(a, 0) : -1.;
  // ears stay clear of short hair, fading over a few millimetres rather than cutting
  float ear = o.hair != 4 && p.y < 1.645 ? .03 * smoothstep(.074, .082, abs(q.x)) : 0.;
  return p.y - crowdHairline(a, o.recede) - ear;
}
int crowdLayer(Outfit o, int seg, int part, vec3 p){
  if (part != 0) {
    if (part == 1 || part == 2 || part == 3) return L_HAIR;
    if (part == 4) return L_ACC;
    if (part == 5) return L_BOTTOM;
    if (part == 6) return L_COAT;
    if (part == 7 || part == 8 || part == 12) return L_ACC;
    if (part == 16) return L_STRAP;
    if (part == 9) return L_CANOPY;
    if (part == 13) return L_SHAFT;
    if (part == 10) return L_DARK;
    if (part == 14) return L_SCREEN;
    if (part == 11) return L_CUP;
    if (part == 15) return L_LID;
    return L_ACC;
  }
  float ax = abs(p.x);
  if (seg == 4) return crowdHairAbove(p, o) > 0. ? L_HAIR : L_SKIN;
  bool arm = seg >= 13;
  float coatBottom = mix(.98, .46, o.coatLen);
  if (seg == 3) {
    if (o.coat && p.y < 1.49 && (p.z < .02 || !o.open)) return L_COAT;
    return o.top != 6 && !crowdNeckSkin(o, p) ? L_TOP : L_SKIN;
  }
  if (arm) {
    if (seg == 15 || seg == 18) return L_SKIN;
    float a = clamp((1.4 - p.y) / .528, 0., 1.1);
    if (o.coat && a < .985) return L_COAT;
    if (a < o.sleeve * .985) return L_TOP;
    return L_SKIN;
  }
  // torso and legs by height: the coat, the top down to its hem, then the bottoms, socks and shoes
  // a long coat's skirt is its own surface, so the coat proper stops at the hips; an open coat shows the top between
  // its fronts (the fragment draws the opening a little narrower, so the step of the coat's edge reads as a lapel)
  if (o.coat && p.y > (o.coatLen > .32 ? max(coatBottom, .86) : coatBottom)) {
    bool front = p.z > .02 && ax < .03 + max(0., p.y - 1.2) * .3 - CROWD_EDGE && p.y > .9;
    if (!(o.open && front)) return L_COAT;
  }
  float hem = (o.top == 1 || o.top == 4) && o.bottom != 3 && !o.skirt ? 1. : .9 - .03 * float(o.top == 2 || o.top == 3);
  if (p.y > hem) {
    if (crowdNeckSkin(o, p)) return L_SKIN;
    if (o.top == 6 && ax > .09 && p.y > 1.33) return L_SKIN;
    return L_TOP;
  }
  if (hem > .95 && p.y > .975) return L_BELT;
  if (o.skirt) {
    if (p.y > .78) return L_BOTTOM;
    if (o.bottom == 5 && p.y > .085) return L_SOCK;
  } else if (p.y > mix(.86, .074, o.leg) && !(p.y < .105 && p.z > .035)) return L_BOTTOM;
  float shoeTop = o.shoe == 2 ? .17 : .095 + .022 * smoothstep(-.02, -.07, p.z);
  if (p.y < shoeTop) return p.y < (o.shoe == 1 ? .012 : .022) ? L_SOLE : L_SHOE;
  if (p.y < .14 && !o.skirt && o.leg < .95) return L_SOCK;
  return L_SKIN;
}
bool crowdShown(Outfit o, int part, float pose){
  if (part == 0) return true;
  if (part == 1) return o.hair == 4 && !o.hat;
  if (part == 2) return o.hair == 5 && !o.hat;
  if (part == 3) return o.hair == 6;
  if (part == 4) return o.hat;
  if (part == 5) return o.skirt;
  if (part == 6) return o.coat && o.coatLen > .32;
  if (part == 7 || part == 16) return o.backpack;
  if (part == 8) return o.bag == 1;
  if (part == 12) return o.bag == 2;
  if (part == 9 || part == 13) return abs(pose - 4.) < .5;
  if (part == 10 || part == 14) return abs(pose - 5.) < .5;
  if (part == 11 || part == 15) return abs(pose - 6.) < .5;
  return false;
}
`,qc=`
#define CROWD_EDGE 0.
attribute vec4 skin;
attribute vec4 morph;
attribute vec4 gait;
attribute vec3 bottom;
attribute vec2 tone;
attribute float style;
attribute vec4 dress;
attribute vec4 build;
uniform float lifeTime;
uniform sampler2D crowdClips;
uniform sampler2D crowdLive;
uniform vec4 crowdTexel;
uniform vec4 crowdClip[${Ac.length}];
uniform vec2 crowdPose[${jc.length}];
${Kc}
mat4 crowdRows(vec4 a, vec4 b, vec4 c){ return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
mat4 crowdClipBone(float row, int b){
  float y = (row + .5) * crowdTexel.y, x = (float(b * 3) + .5) * crowdTexel.x;
  return crowdRows(texture2D(crowdClips, vec2(x, y)), texture2D(crowdClips, vec2(x + crowdTexel.x, y)), texture2D(crowdClips, vec2(x + 2. * crowdTexel.x, y)));
}
float cRowA, cRowB, cMix; bool cLive;
mat4 crowdBone(int b){
  if (cLive) {
    float x = (float(b * 3) + .5) * crowdTexel.z;
    return crowdRows(texture2D(crowdLive, vec2(x, .5)), texture2D(crowdLive, vec2(x + crowdTexel.z, .5)), texture2D(crowdLive, vec2(x + 2. * crowdTexel.z, .5)));
  }
  if (cMix > .999) return crowdClipBone(cRowA, b);
  if (cMix < .001) return crowdClipBone(cRowB, b);
  return crowdClipBone(cRowB, b) * (1. - cMix) + crowdClipBone(cRowA, b) * cMix;
}
// Bind-pose shape of this person (morphs, garment thickness, hems, hidden parts), skinned and scaled.
vec3 crowdVertex(out vec3 nrm, out Outfit o, out float ao){
  cLive = gait.z < -.5;
  int pi = int(clamp(gait.z, 0., ${(jc.length-1).toFixed(1)}) + .5);
  vec2 pc = crowdPose[pi];
  vec4 ca = crowdClip[int(pc.x + .5)], cb = crowdClip[int(pc.y + .5)];
  float ph = gait.x / 6.2831853;
  cRowA = ca.x + (ca.z > 0. ? fract(lifeTime / ca.z + ph) : fract(ph)) * ca.y;
  cRowB = cb.x + (cb.z > 0. ? fract(lifeTime / cb.z + ph) : fract(ph)) * cb.y;
  cMix = clamp(gait.y, 0., 1.);
  o = crowdOutfit(style, dress.w, build.w);
  float sp = floor(skin.z / 32. + .001);
  int seg = int(skin.z - sp * 32. + .5), part = int(sp + .5);
  float packed = morph.w;
  float aoq = floor(packed / 2048.);
  ao = aoq / 127.;
  float heavy = (packed - aoq * 2048.) / 2047. * .16 - .08;
  vec3 p = position + morph.xyz * build.x + normal * heavy * build.y;
  // garment ease (bridging the bust, straight trouser legs), only where that garment is worn
  float ep = skin.w;
  float bf = floor(ep / 32768.); ep -= bf * 32768.;
  float bb = floor(ep / 1024.); ep -= bb * 1024.;
  float tf = floor(ep / 32.); float tb = ep - tf * 32.;
  float easeTop = mix(tb, tf, build.x) * ${wc.toFixed(3)}, easeLegs = mix(bb, bf, build.x) * ${wc.toFixed(3)};
  int layer = crowdLayer(o, seg, part, position);
  if (part == 0) {
    float kt = o.top == 0 ? .8 : o.top == 1 ? .95 : o.top == 3 ? 1.15 : o.top == 4 || o.top == 5 ? .85 : o.top == 6 ? .7 : 1.;
    float kb = o.bottom == 0 ? .75 : o.bottom == 3 ? 1.1 : o.bottom == 4 || o.bottom == 5 ? 0. : 1.;
    if (layer == L_TOP) p += normal * easeTop * kt;
    else if (layer == L_COAT) p += normal * (easeTop * 1.15 + (o.coatKind == 2 ? .024 : .01));
    else if (layer == L_BOTTOM) p += normal * easeLegs * kb;
  }
  if (seg == 4 && part == 0) {
    float above = crowdHairAbove(position, o);
    float t = o.hair == 1 ? .002 : o.hair == 2 ? .007 : o.hair == 3 ? .013 : o.hair == 7 ? .028 : o.hair == 8 ? .004 : .008;
    if (o.hat) t = min(t, .004);
    p += normal * t * smoothstep(0., .022, above);
  }
  // garments over the hips end at their own hem: squash what lies below it
  if (part == 5 || part == 6) {
    // the cone's own radius line, so the shortened hem is the cone's section there
    float hemY = part == 6 ? mix(.98, .46, o.coatLen) : mix(.9, .5, o.leg);
    float top = part == 6 ? .98 : .97, bot = part == 6 ? .46 : .5, r0 = part == 6 ? .19 : .168, r1 = part == 6 ? .226 : .25;
    float cz = -.01;
    if (p.y < hemY) {
      float rAt = r0 + (r1 - r0) * (top - p.y) / (top - bot), rHem = r0 + (r1 - r0) * (top - hemY) / (top - bot);
      p.xz = vec2(0., cz) + (p.xz - vec2(0., cz)) * rHem / rAt;
      p.y = hemY;
    }
  }
  // live poses name the held thing in gait.y
  if (!crowdShown(o, part, cLive ? gait.y : gait.z)) p = vec3(0., 1.2, -.02);
  // age: a little stoop above the waist
  if (build.z > .6 && (seg == 1 || seg == 2 || seg == 3 || seg == 4 || seg >= 13 || part == 1 || part == 7)) {
    float a = (build.z - .6) * .32;
    vec3 c = vec3(0., 1.07, -.012);
    vec3 q = p - c;
    p = c + vec3(q.x, q.y * cos(a) - q.z * sin(a), q.y * sin(a) + q.z * cos(a));
  }
  float bones = skin.x;
  int b1 = int(floor(bones / 32. + .001));
  int b0 = int(bones - float(b1) * 32. + .5);
  float w = skin.y;
  mat4 M = crowdBone(b0);
  if (w > 0.) M = M * (1. - w) + crowdBone(b1) * w;
  nrm = normalize(mat3(M) * normal);
  float sc = gait.w > .01 ? gait.w : 1.;
  return (M * vec4(p, 1.)).xyz * sc;
}
float crowdPack(vec3 c){
  vec3 s = clamp(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 0., 1.);
  return floor(s.r * 255. + .5) * 65536. + floor(s.g * 255. + .5) * 256. + floor(s.b * 255. + .5);
}
`,Jc=`
varying vec3 vBind;
varying float vAO;
flat varying vec2 vCrowd;
flat varying vec4 vColA;
flat varying vec4 vColB;
flat varying vec4 vMisc;
`,Yc=`
vec3 objectNormal;
Outfit crowdO;
float crowdAO;
vec3 crowdPos = crowdVertex(objectNormal, crowdO, crowdAO);
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif
vBind = position;
vCrowd = vec2(float(int(skin.z + .5) % 32), floor(skin.z / 32. + .001));
vAO = crowdAO;
#ifdef USE_INSTANCING_COLOR
vColA.x = crowdPack(instanceColor.rgb);
#else
vColA.x = 3816538.;
#endif
vColA.y = crowdPack(dot(bottom, vec3(1.)) > 0. ? bottom : vec3(.05, .06, .09));
vColA.zw = dress.xy;
vColB = vec4(dress.z, dress.w, build.w, style);
vMisc = vec4(tone, gait.z, build.z);
`,Xc=`
#define CROWD_EDGE .006
uniform float lifeWet;
uniform float lifeNight;
${Jc}
${Kc}
${Bc(`crowdSkin`,Hc)}
${Vc(`crowdHairC`,Uc)}
${Vc(`crowdShoeC`,Wc)}
${Vc(`crowdIrisC`,Gc)}
vec3 crowdLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 crowdUnpack(float v){
  float r = floor(v / 65536.), g = floor((v - r * 65536.) / 256.), b = v - r * 65536. - g * 256.;
  return crowdLin(vec3(r, g, b) / 255.);
}
float crowdH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
int cLayer; Outfit cO; float cFabricRough; float cRelief;
`,Zc=`
cO = crowdOutfit(vColB.w, vColB.y, vColB.z);
int cSeg = int(vCrowd.x + .5), cPart = int(vCrowd.y + .5);
cLayer = crowdLayer(cO, cSeg, cPart, vBind);
vec3 cTop = crowdUnpack(vColA.x), cBottom = crowdUnpack(vColA.y);
vec3 cCoat = vColA.z > 0. ? crowdUnpack(vColA.z) : cTop * .55;
vec3 cInner = vColA.w > 0. ? crowdUnpack(vColA.w) : vec3(.62, .62, .6);
vec3 cAcc = vColB.x > 0. ? crowdUnpack(vColB.x) : vec3(.035, .033, .032);
vec3 cSkinC = crowdSkin(vMisc.x);
int cHairI = int(clamp(vMisc.y, 0., 1.) * 8.999);
vec3 cHairC = crowdHairC(cHairI);
vec3 c = cSkinC;
cFabricRough = .85;
vec3 bp = vBind;
float cn = vnoise(bp.xy * 31. + bp.z * 17.);
if (cSeg == 4 && cPart == 0) {
  // the face says little: one skin tone, eyes as soft shade in shallow sockets, a hint of lip and brow, and a
  // hairline that fades over a few millimetres
  c = cSkinC;
  float ax = abs(bp.x);
  vec2 e = vec2(ax - .031, bp.y - 1.6155);
  float front = smoothstep(.066, .08, bp.z);
  c *= 1. - .22 * front * (1. - smoothstep(.005, .014, length(e * vec2(1., 1.7))));
  c = mix(c, crowdIrisC(cO.iris) * .7, .35 * front * (1. - smoothstep(.0028, .0052, length(e))) * step(.083, bp.z));
  float by = 1.634 + .004 * sin(3.1416 * clamp((ax - .012) / .042, 0., 1.));
  c = mix(c, cHairC * .85, .3 * front * (1. - smoothstep(.0018, .0042, abs(bp.y - by))) * smoothstep(.01, .016, ax) * (1. - smoothstep(.046, .056, ax)));
  c *= mix(vec3(1.), vec3(.95, .86, .86), front * (1. - smoothstep(.75, 1.2, length(vec2(bp.x / .022, (bp.y - 1.5465) / .0105)))));
  if (cO.facial > 0) {
    float jaw = smoothstep(1.6, 1.585, bp.y + ax * .25) * smoothstep(.02, .05, bp.z + .03) * smoothstep(1.49, 1.51, bp.y);
    c = mix(c, cHairC * .8, jaw * (cO.facial == 1 ? .25 : cO.facial == 2 ? .55 : .8) * (.75 + .25 * cn));
  }
  float hm = smoothstep(-.002, .006, crowdHairAbove(bp, cO));
  c = mix(c, cHairC * (.82 + .3 * vnoise(vec2(atan(bp.x, bp.z + .012) * 40., bp.y * 9.))), hm);
  cFabricRough = mix(.62, .5, hm);
} else if (cLayer == L_SKIN) {
  c = cSkinC;
  if (cSeg == 4 && cO.facial > 0) {
    float jaw = smoothstep(1.6, 1.585, bp.y + abs(bp.x) * .25) * smoothstep(.02, .05, bp.z + .03) * smoothstep(1.49, 1.51, bp.y);
    float beard = cO.facial == 1 ? .28 : cO.facial == 2 ? .62 : .88;
    c = mix(c, cHairC * .8, jaw * beard * (.75 + .25 * cn));
  }
  cFabricRough = .62;
} else if (cLayer == L_TOP || cLayer == L_INNER) {
  c = cLayer == L_TOP ? cTop : cInner;
  if (cO.pattern == 1 && cLayer == L_TOP) c *= .78 + .32 * step(.5, fract(bp.y * 38.));
  if (cO.pattern == 2 && cLayer == L_TOP) c *= .74 + .16 * step(.5, fract(bp.y * 22.)) + .14 * step(.5, fract((bp.x + bp.z) * 22.));
  if (cO.pattern == 3) c *= .9 + .2 * cn;
  cFabricRough = .95;
} else if (cLayer == L_BOTTOM) {
  c = cBottom;
  // denim: fades on the thighs and knees, darker in the creases
  if (cO.bottom == 0 && cPart == 0) c *= mix(1., 1.22, smoothstep(.75, .55, abs(bp.y - .62) * 8.) * smoothstep(.0, .05, bp.z)) * (.92 + .16 * cn);
  cFabricRough = cO.bottom == 4 ? .7 : .92;
} else if (cLayer == L_COAT) {
  c = cCoat;
  cFabricRough = cO.coatKind == 1 ? .42 : cO.coatKind == 2 ? .5 : .9;
} else if (cLayer == L_SHOE) {
  c = crowdShoeC(cO.shoeColour);
  cFabricRough = cO.shoe == 1 || cO.shoe == 2 ? .38 : .7;
} else if (cLayer == L_SOLE) {
  c = cO.shoe == 1 || cO.shoe == 2 ? vec3(.025) : vec3(.72, .7, .66);
  cFabricRough = .6;
} else if (cLayer == L_SOCK) {
  c = cO.skirt && cO.bottom == 5 ? vec3(.02, .02, .022) : (cHairI % 2 == 0 ? vec3(.75, .74, .71) : vec3(.03));
} else if (cLayer == L_HAIR) {
  c = cHairC * (.82 + .3 * vnoise(vec2(atan(bp.x, bp.z + .012) * 40., bp.y * 9.)));
  cFabricRough = .5;
} else if (cLayer == L_EYE) { c = vec3(.42, .4, .38); cFabricRough = .2; }
else if (cLayer == L_IRIS) { c = length(vec2(abs(bp.x) - .031, bp.y - 1.616)) < .0026 ? vec3(.01) : crowdIrisC(cO.iris); cFabricRough = .15; }
else if (cLayer == L_LIP) { c = cSkinC * vec3(.86, .62, .62); cFabricRough = .45; }
else if (cLayer == L_BROW) { c = mix(cSkinC, cHairC * .75, .62); }
else if (cLayer == L_BELT) { c = vec3(.06, .04, .03); cFabricRough = .45; }
else if (cLayer == L_ACC) { c = cAcc; cFabricRough = cPart == 4 ? .9 : .6; }
else if (cLayer == L_STRAP) { c = cAcc * .5; }
else if (cLayer == L_DARK || cLayer == L_SHAFT) { c = vec3(.02); cFabricRough = .3; }
else if (cLayer == L_SCREEN) { c = vec3(.01); cFabricRough = .08; }
else if (cLayer == L_CUP) { c = cHairI % 3 == 0 ? vec3(.62, .58, .55) : vec3(.38, .25, .14); cFabricRough = .7; }
else if (cLayer == L_LID) { c = vec3(.55, .55, .53); cFabricRough = .4; }
else if (cLayer == L_CANOPY) { c = cAcc; cFabricRough = .5; }
// rain soaks fabric and hair (darker); shells bead and shine
float cAbsorb = cLayer == L_CANOPY || (cLayer == L_COAT && cO.coatKind == 1) || cLayer == L_SKIN || cLayer >= L_EYE ? 0. : 1.;
c *= 1. - lifeWet * (.22 * cAbsorb + .06);
diffuseColor.rgb = c;
`,Qc=`
roughnessFactor = cFabricRough;
if (cLayer == L_CANOPY || (cLayer == L_COAT && cO.coatKind == 1)) roughnessFactor = mix(roughnessFactor, .12, lifeWet);
// soaked cotton and wool darken but stay matte; skin, hair and leather pick up a sheen
else if (cLayer == L_SKIN || cLayer == L_HAIR || cLayer == L_SHOE || cLayer == L_SOLE) roughnessFactor = mix(roughnessFactor, roughnessFactor * .7, lifeWet);
`,$c=`
{
  vec3 q = vBind;
  float h = 0.;
  float ax = abs(q.x);
  bool cloth = cLayer == L_TOP || cLayer == L_BOTTOM || cLayer == L_COAT || cLayer == L_INNER;
  if (cloth) {
    float w = vnoise(q.xz * 23. + q.y * 7.);
    // horizontal creases: elbows, knees (behind), the crotch and hips, sleeve and trouser stacking
    float band = sin(q.y * 150. + w * 5.) * .5 + .5;
    float m = 0.;
    m += smoothstep(.07, .0, abs(q.y - 1.12)) * step(.12, ax);
    m += smoothstep(.06, .0, abs(q.y - .5)) * step(.04, ax) * (.6 + .4 * step(q.z, .0));
    m += smoothstep(.1, .0, abs(q.y - .82)) * smoothstep(.15, .0, ax);
    m += smoothstep(.06, .0, abs(q.y - mix(.86, .074, cO.leg)) - .03) * step(ax, .2) * step(q.y, .5);
    m += smoothstep(.05, .0, abs(q.y - .92)) * step(.08, ax) * step(.15, ax) * .5;
    h += band * m * .0016;
    // waist drape and back folds of tops and coats
    if (cLayer != L_BOTTOM) h += smoothstep(.12, .0, abs(q.y - 1.0)) * sin(q.x * 60. + w * 4.) * .0008;
    // side seams
    h -= smoothstep(.004, .0, abs(abs(q.z + .01) - .0)) * step(.05, ax) * .0006;
    // knit or twill texture
    h += (cO.bottom == 0 && cLayer == L_BOTTOM ? fract((q.y + q.x * .6) * 420.) : vnoise(q.xy * 900.)) * .00018;
  }
  // hems: a raised rolled edge at sleeve ends and trouser cuffs
  if ((cLayer == L_TOP || cLayer == L_COAT) && ax > .15) h += smoothstep(.012, .0, abs((1.4 - q.y) / .528 - (cLayer == L_COAT ? .985 : cO.sleeve * .985)) * .528) * .0012;
  if (cLayer == L_HAIR) h += vnoise(vec2(atan(q.x, q.z + .012) * 60., q.y * 18.)) * .0015;
  if (cLayer == L_SHOE) h += smoothstep(.006, .0, abs(q.y - .03)) * .0006;
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  normal = normalize(abs(det) * normal - grad);
  cRelief = h;
}
`,el=`
if (cLayer == L_TOP || cLayer == L_BOTTOM || cLayer == L_INNER || cLayer == L_SOCK || (cLayer == L_COAT && cO.coatKind != 1) || (cLayer == L_ACC && cPart == 4)) {
  material.specularColor *= .1;
  material.specularF90 = .15;
} else if (cLayer == L_SKIN || cLayer == L_HAIR) {
  material.specularColor *= .55;
  material.specularF90 = .6;
}
`,tl=`
if (cLayer == L_SCREEN) totalEmissiveRadiance += vec3(.55, .7, 1.) * (.6 + 1.6 * lifeNight);
`,nl=`
{
  float a = mix(1., vAO, .92);
  reflectedLight.indirectDiffuse *= a;
  reflectedLight.indirectSpecular *= a;
  reflectedLight.directDiffuse *= mix(1., a, .35);
}
`;function rl(e,t,n){let r=Fc();e.uniforms.lifeTime=t.lifeTime,e.uniforms.crowdClips={value:r},e.uniforms.crowdLive={value:n},e.uniforms.crowdTexel={value:new B(1/Mc,1/r.image.height,1/Mc,1)},e.uniforms.crowdClip={value:Pc},e.uniforms.crowdPose={value:jc.map(([e,t])=>new E(e,t))}}function il(e,t){let n=new Ae({roughness:.8,metalness:0}),r=t??Rc();return Gi(n,e,{key:`crowd-3`,fragmentPars:Xc,surface:Zc,roughness:Qc,normal:$c,material:el,emissive:tl},{pre:t=>{rl(t,e,r),t.uniforms.lifeWet=e.lifeWet,t.uniforms.lifeNight=e.lifeNight,t.vertexShader=t.vertexShader.replace(`#include <common>`,`#include <common>
`+qc+Jc).replace(`#include <beginnormal_vertex>`,Yc).replace(`#include <begin_vertex>`,`vec3 transformed = crowdPos;`)},post:e=>{e.fragmentShader=e.fragmentShader.replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
`+nl)}})}function al(e,t){let n=new Te,r=t??Rc();return n.onBeforeCompile=t=>{rl(t,e,r),t.vertexShader=t.vertexShader.replace(`#include <common>`,`#include <common>
`+qc).replace(`#include <begin_vertex>`,`vec3 crowdN; Outfit crowdO; float crowdAO; vec3 transformed = crowdVertex(crowdN, crowdO, crowdAO);`)},n.customProgramCacheKey=()=>`life-crowd-depth-3`,n}function ol(e=0){return(Sc.get(e)??Oc(e)).triangles}function sl(e,t,n=0,r){let i=kc(n);i.setAttribute(`gait`,new _(new Float32Array(t*4),4).setUsage(S)),i.setAttribute(`bottom`,new _(new Float32Array(t*3),3)),i.setAttribute(`tone`,new _(new Float32Array(t*2),2)),i.setAttribute(`style`,new _(new Float32Array(t),1)),i.setAttribute(`dress`,new _(new Float32Array(t*4),4)),i.setAttribute(`build`,new _(new Float32Array(t*4),4));let a=new R(i,il(e,r),t);return a.instanceColor=new _(new Float32Array(t*3),3),a.customDepthMaterial=al(e,r),a.castShadow=!0,a.receiveShadow=!0,a.frustumCulled=!1,a.count=0,a}var cl=.06,ll=[[0xe9e9e6,24,.05],[1316120,19,.35],[6120038,12,.85],[0xa4a9ad,13,.95],[2311790,8,.8],[9312794,8,.55],[3099194,3,.7],[7232069,3,.75],[0xb9ae95,3,.6],[3882859,2,.8],[0xc56a1c,2,.3],[8097691,3,.9]],ul=ll.reduce((e,t)=>e+t[1],0);function dl(e){let t=e%1e3/1e3*ul;for(let e of ll)if((t-=e[1])<=0)return e;return ll[0]}function fl(e){return dl(e)[0]}function pl(e){for(let t of ll)if(t[0]===e)return t[2];return .1}var ml=[0xb9bdc1,0xb9bdc1,0xa8acb0,4935250,1908256,0xc9ccd0],hl=[1844272,3817286,0xd8d6d0,2308442,5909034,3099194,7040885,1316120],gl={seattle:{mix:[.25,.2,.37,.08,.1],taxi:[0xe9e9e6,2047334,0xf2c230],bus:{body:0xf1f2ee,band:3111514,stripe:0xf0b31c}},nyc:{mix:[.38,.12,.33,.13,.04],taxi:[0xf2b51c],bus:{body:0xeef0f2,band:1920924,stripe:1920924}},chicago:{mix:[.34,.12,.36,.1,.08],taxi:[2050959,0xf2c230,0xe9e9e6],bus:{body:0xeceeef,band:2772879,stripe:0xc8202a}},sf:{mix:[.3,.26,.3,.08,.06],taxi:[0xf2c230,0xe9e9e6,3829413],bus:{body:0xeceae4,band:0xb3242a,stripe:2829099}},dallas:{mix:[.27,.08,.37,.07,.21],taxi:[0xe9e9e6,0xf2c230],bus:{body:0xf0f1ef,band:2060171,stripe:0xf0a020}}},_l={mix:[.32,.18,.32,.09,.09],taxi:[0xf2c230,0xe9e9e6],bus:{body:0xeef0ef,band:2060171,stripe:0xe8b02a}};function vl(e){return e&&gl[e]||_l}function yl(e,t,n,r){let i=e.n,a=i.paths[e.path[t]],o=0,s=0,c=a.kind===1?a.id:e.next[t];if(c>=0){let n=i.paths[c].turn,r=a.kind===1||a.length-e.s[t]<45;r&&n===wn.L&&(o=1),r&&n===wn.R&&(s=1)}let l=e.target[t]>=0&&e.target[t]!==e.path[t]?a.offset-i.paths[e.target[t]].offset:0;return(e.lat[t]>.3||l>.3)&&(o=1),(e.lat[t]<-.3||l<-.3)&&(s=1),r[0]=n,r[1]=+(e.acc[t]<-.7||e.v[t]<.2&&e.stopped[t]>.3),r[2]=o,r[3]=s,r}function bl(e){let t=e.world?.pack.dem.file;return t?t.split(`/`).pop().replace(/\.dem\.bin$/,``):null}function xl(e,t){let n=t*e.reduce((e,t)=>e+t,0);for(let t=0;t<e.length;t++)if((n-=e[t])<0)return t;return e.length-1}var Sl=`max(1.0 - d * d, 0.0)`,Cl=class{traffic;n;ground;u;parked;group=new D;models;styleMeshes;closeMeshes;glassMeshes;wheels;closeWheels;far;bikeFrames;bikeWheels;cranks;riders;beams;m=new ke;q=new Le;e=new b(0,0,0,`YXZ`);v3=new z;s3=new z(1,1,1);c=new V;a=[0,0,0,0];b=[0,0,0,0];frustum=new N;pv=new ke;sphere=new L;taxiShare;fleet;occupants;nearCount=0;farCount=0;constructor(e,t,n,r,i,a){this.traffic=e,this.n=t,this.ground=n,this.u=r,this.parked=i,this.group.name=`street-life:fleet`,this.taxiShare=a.taxis??.06,this.fleet=vl(a.city??bl(n));let o=e.cap,s=a.compact?1:700,c=ss(r,{clearcoat:!1}),l=ss(r,{coat:!0}),u=ss(r,{coat:!0,side:2}),d=cs(r),f=(e,t,n,r=!0,i=c)=>{e.setAttribute(`signal`,new _(new Float32Array(t*4),4).setUsage(S)),e.setAttribute(`run`,new _(new Float32Array(t),1).setUsage(S)),(i===l||i===u)&&e.setAttribute(`coat`,new _(new Float32Array(t*2),2).setUsage(S));let a=new R(e,i,t);return a.instanceColor=new _(new Float32Array(t*3),3).setUsage(S),a.instanceMatrix.setUsage(S),a.count=0,a.frustumCulled=!1,a.castShadow=r,a.receiveShadow=!0,a.name=`street-life:`+n,this.group.add(a),a};this.models=[...gs(),vs(this.fleet.bus)];let p=a.compact?1:40;this.styleMeshes=this.models.map(e=>f(e.mid??e.geometry,s,e.name,!0,l)),this.closeMeshes=this.models.map(e=>f(e.geometry,e.name===`bus`?6:p,e.name+`:close`,!0,u)),this.glassMeshes=this.models.map(e=>{let t=new R(e.glass??new Me,d,e.name===`bus`?6:p);return t.count=0,t.frustumCulled=!1,t.instanceMatrix.setUsage(S),t.renderOrder=2,t.name=`street-life:`+e.name+`:glass`,this.group.add(t),t}),this.wheels=f(Ss(),a.compact?1:s*4,`wheels`),this.closeWheels=f(xs(),a.compact?1:p*6*4,`wheels:close`),this.far=f(bs().geometry,o,`far-traffic`,!1);let m=Cs();this.bikeFrames=f(m.frame,a.compact?1:120,`bicycles`),this.bikeWheels=f(m.wheel,a.compact?1:240,`bicycle-wheels`),this.cranks=f(m.crank,a.compact?1:120,`cranks`),this.riders=sl(r,a.compact?1:120),this.riders.name=`street-life:cyclists`,this.group.add(this.riders),this.occupants=sl(r,a.compact?1:p*2),this.occupants.name=`street-life:occupants`,this.occupants.castShadow=!1,this.group.add(this.occupants);let h=null;if(typeof document<`u`){let e=document.createElement(`canvas`);e.width=32,e.height=64;let t=e.getContext(`2d`),n=t.createImageData(32,64);for(let e=0;e<64;e++)for(let t=0;t<32;t++){let r=e/63,i=(t-15.5)/16,a=.25+.7*r,o=Math.exp(-((i/a)**2)*2.5),s=Math.sin(Math.min(1,r*6)*Math.PI*.5)*(1-r)**1.6,c=Math.max(0,Math.min(1,o*s*1.4))*(1-Math.abs(i)**6);n.data.set([255,255,255,Math.round(c*255)],(e*32+t)*4)}t.putImageData(n,0,0),h=new we(e)}this.beams=new R(new ae(1,1).rotateX(-Math.PI/2),new pe({map:h,color:0xfff1d6,transparent:!0,depthWrite:!1,...ra}),a.compact?1:s),this.beams.count=0,this.beams.frustumCulled=!1,this.beams.renderOrder=3,this.beams.name=`street-life:headlight-beams`,this.group.add(this.beams),this.makeLampPoints(o*2)}styleOf(e){let t=this.traffic;if(t.kind[e]===Bn.Bus)return this.models.length-1;let n=t.style[e]/256;return n<this.taxiShare?ms.indexOf(`taxi`):xl(this.fleet.mix,(n-this.taxiShare)/(1-this.taxiShare))}taxiPaint(e){let t=this.fleet.taxi;return t[(e>>>9)%t.length]}behind(e,t,n){let r=this.traffic,i=this.n,a=i.paths[r.path[e]],o=r.s[e]-t;if(o>=0||r.prev[e]<0)return An(i,a,Math.max(0,o),n,r.lat[e]);let s=i.paths[r.prev[e]];return An(i,s,s.length+o,n,r.lat[e])}update(e){let t=this.traffic,n=this.ground,r=e.camera.position;this.pv.multiplyMatrices(e.camera.projectionMatrix,e.camera.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.pv);let i=e.night>.35||e.wet?1:0,a=Array(this.styleMeshes.length).fill(0),o=0,s=0,c=0,l=0,u=this.a,d=this.b,f=this.m,p=this.e,m=this.q,h=this.v3,g=(e,t,n,r,i,a,o,s=0,c=0,l=0)=>{e.setMatrixAt(t,f),e.setColorAt(t,this.c.setHex(n));let u=e.geometry.getAttribute(`signal`).array;u[t*4]=r,u[t*4+1]=i,u[t*4+2]=a,u[t*4+3]=o;let d=e.geometry.getAttribute(`run`);d&&(d.array[t]=l);let p=e.geometry.getAttribute(`coat`);if(p){let e=p.array;e[t*2]=s,e[t*2+1]=c}},_=Array(this.closeMeshes.length).fill(0),v=0,y=e.near>0?3025:0,b=this.q2,x=this.occupants,S=0,C=(e,t,n,r,i,s,c,l,u,d,p=1)=>{let C=this.models[e],w=t<y&&_[e]<this.closeMeshes[e].instanceMatrix.count,T=w?this.closeMeshes[e]:this.styleMeshes[e],E=w?_[e]++:a[e]++,D=((l>>>4&255)/255)**2*.5;g(T,E,n,r,i,s,c,pl(n),D,p),w&&this.glassMeshes[e].setMatrixAt(E,f);let O=this.base.copy(f);if(w&&p&&C.name!==`bus`){let[e,t,n]=C.driver;for(let r of l&196608?[1]:[1,-1]){if(S>=x.instanceMatrix.count)break;f.makeTranslation(r*e,t-.45,n).premultiply(O),x.setMatrixAt(S,f);let i=l^(r>0?0:0x5bd1e995);x.setColorAt(S,this.c.setHex(hl[(i>>>3)%hl.length]));let a=x.geometry.getAttribute(`gait`)?.array;a&&a.set([0,0,ws.sit,.92+(i>>>8&15)/200],S*4),(x.geometry.getAttribute(`bottom`)?.array)?.set([.04,.05,.08+(i>>>12&7)/60],S*3),(x.geometry.getAttribute(`tone`)?.array)?.set([(i>>>16&255)/255,(i>>>24&255)/255],S*2);let o=x.geometry.getAttribute(`style`)?.array;o&&(o[S]=i>>>5&3),S++}f.copy(O)}let k=C.name===`bus`?0xc4c8ca:C.name===`van`||C.name===`pickup`?l&1?9212052:2763565:ml[(l>>>12)%ml.length],A=w?this.closeWheels:this.wheels;for(let e of C.wheels){let t=w?v:o;if(t>=A.instanceMatrix.count)break;m.setFromAxisAngle(this.xAxis,u/e.r),e.z>0&&d&&m.premultiply(b.setFromAxisAngle(this.up,d)),f.compose(h.set(e.x,e.r,e.z),m,this.s3.set(e.w,e.r,e.r)).premultiply(O),g(A,t,k,0,0,0,0),w?v++:o++}return f.copy(O),w},w=e.near*e.near,T=Math.max(1500,(r.y-n.height(r.x,r.z))*5),E=T*T,D=i>0,O=this.lampPoints.geometry.getAttribute(`position`).array,k=this.lampPoints.geometry.getAttribute(`color`).array,A=0;for(let o=0;o<t.cap;o++){if(!t.alive[o])continue;let _=t.len[o],v=t.kind[o];this.behind(o,_*.5,u);let y=u[0],b=u[1],x=y-r.x,S=b-r.z,T=x*x+S*S;if(T>E||(this.sphere.center.set(y,n.height(y,b)+1,b),this.sphere.radius=_,!this.frustum.intersectsSphere(this.sphere)))continue;let j=T<w,M,N,P,F,ee,I;j||T<36e4?(this.behind(o,_*.18,u),this.behind(o,_*.82,d),M=(u[0]+d[0])/2,N=(u[1]+d[1])/2,P=Math.atan2(u[0]-d[0],u[1]-d[1]),F=n.height(u[0],u[1]),ee=n.height(d[0],d[1]),I=-Math.atan2(F-ee,Math.hypot(u[0]-d[0],u[1]-d[1])||1)):(M=y,N=b,P=Math.atan2(u[2],u[3]),F=ee=this.sphere.center.y-1,I=0);let te=0;v===Bn.Bike&&(te=.95);let ne=(F+ee)/2+cl;p.set(I,P,0),m.setFromEuler(p),h.set(M-Math.cos(P)*te,ne,N+Math.sin(P)*te);let re=yl(t,o,i,this.sig),ie=re[1],ae=re[2],oe=re[3];if(v===Bn.Bike){if(!j||c>=this.bikeFrames.instanceMatrix.count)continue;f.compose(h,m,this.s3.set(1,1,1)),g(this.bikeFrames,c,2841994+(t.color[o]&4144959),i,ie,0,0);let e=f.clone(),n=t.odo[o]/U.wheelR;for(let t of[-U.wheelbase/2,U.wheelbase/2])f.makeRotationX(n).setPosition(0,U.wheelR,t).premultiply(e),g(this.bikeWheels,this.bikeWheelsCount++,0xffffff,0,0,0,0);f.makeRotationX(n/2.6).setPosition(U.crank[0],U.crank[1],U.crank[2]).premultiply(e),g(this.cranks,c,0xffffff,0,0,0,0),this.riders.setMatrixAt(c,e),this.riders.setColorAt(c,this.c.setHex(t.color[o]|2105376));let r=this.riders.geometry.getAttribute(`gait`).array;r[c*4]=n/2.6+Math.PI,r[c*4+1]=1,r[c*4+2]=ws.ride,r[c*4+3]=.95+(t.seed[o]>>8&255)/255*.12;let a=this.riders.geometry.getAttribute(`bottom`).array,s=this.riders.geometry.getAttribute(`tone`).array;a[c*3]=a[c*3+1]=.05+(t.seed[o]>>16&15)/60,a[c*3+2]=.08+(t.seed[o]>>16&15)/50,s[c*2]=(t.seed[o]>>4&255)/255,s[c*2+1]=(t.seed[o]>>12&255)/255,this.riders.geometry.getAttribute(`style`).array[c]=11+(t.seed[o]>>20&1)*32+(t.seed[o]>>21&7)*256,c++;continue}let L=this.styleOf(o),R=L===ms.indexOf(`taxi`)?this.taxiPaint(t.seed[o]):v===Bn.Bus?this.fleet.bus.body:fl(t.seed[o]);if(j&&a[L]<this.styleMeshes[L].instanceMatrix.count){f.compose(h,m,this.s3.set(1,1,1));let r=0;if(T<36e4&&(this.behind(o,_*.18,u),r=Math.max(-.55,Math.min(.55,En(Math.atan2(u[2],u[3])-P)*1.6))),C(L,T,R,i,ie,ae,oe,t.seed[o],t.odo[o],r),i&&e.night>.2&&l<this.beams.instanceMatrix.count){let e=M+Math.sin(P)*(_*.5+6.5),t=N+Math.cos(P)*(_*.5+6.5);f.compose(h.set(e,n.height(e,t)+cl+.03,t),m.setFromAxisAngle(this.up,P),this.s3.set(4.2,1,12)),this.beams.setMatrixAt(l++,f)}}else if(s<this.far.instanceMatrix.count){let e=v===Bn.Bus?1.4:1,t=v===Bn.Bus?2:1,n=v===Bn.Bus?_/4.6:1;if(f.compose(h,m,this.s3.set(e,t,n)),g(this.far,s++,R,i,ie,0,0),D&&A+2<=this.lampCap){let e=Math.sin(P)*_*.5,t=Math.cos(P)*_*.5;O.set([M+e,ne+.7,N+t,M-e,ne+.8,N-t],A*3),k.set([1,.92,.8,1,.06,.03+ie*.02],A*3),ie&&(k[A*3+3]=1.6),A+=2}}}if(this.lampPoints.geometry.setDrawRange(0,A),this.lampPoints.geometry.getAttribute(`position`).needsUpdate=!0,this.lampPoints.geometry.getAttribute(`color`).needsUpdate=!0,this.lampPoints.material.uniforms.strength.value=3.2*Math.max(e.night,e.wet?.5:0),this.lampPoints.visible=A>0,e.near>0){let t=Math.min(e.near,260);for(let e of this.parked){let i=e.x-r.x,o=e.z-r.z;if(i*i+o*o>t*t||(this.sphere.center.set(e.x,n.height(e.x,e.z)+1,e.z),this.sphere.radius=3,!this.frustum.intersectsSphere(this.sphere)))continue;let s=e.style/256,c=s<this.taxiShare*.3?5:xl(this.fleet.mix,s);if(a[c]>=this.styleMeshes[c].instanceMatrix.count)continue;let l=Math.sin(e.heading)*1.6,u=Math.cos(e.heading)*1.6,d=n.height(e.x+l,e.z+u),g=n.height(e.x-l,e.z-u);p.set(-Math.atan2(d-g,3.2),e.heading,0),m.setFromEuler(p),f.compose(h.set(e.x,(d+g)/2+cl,e.z),m,this.s3.set(1,1,1)),C(c,i*i+o*o,c===5?this.taxiPaint(e.color):fl(e.color),0,0,0,0,e.color,e.style*.37,0,0)}}let j=(e,t)=>{e.count=t,e.instanceMatrix.needsUpdate=!0,e.instanceColor&&(e.instanceColor.needsUpdate=!0);let n=e.geometry.getAttribute(`signal`);n&&(n.needsUpdate=!0);let r=e.geometry.getAttribute(`coat`);r&&(r.needsUpdate=!0);let i=e.geometry.getAttribute(`run`);i&&(i.needsUpdate=!0)};this.styleMeshes.forEach((e,t)=>j(e,a[t])),this.closeMeshes.forEach((e,t)=>j(e,_[t])),this.glassMeshes.forEach((e,t)=>{e.count=e.geometry.getAttribute(`position`)?_[t]:0,e.instanceMatrix.needsUpdate=!0}),j(this.wheels,o),j(this.closeWheels,v),j(this.far,s),j(this.bikeFrames,c),j(this.bikeWheels,this.bikeWheelsCount),j(this.cranks,c),x.count=S,x.instanceMatrix.needsUpdate=!0,x.instanceColor&&(x.instanceColor.needsUpdate=!0);for(let e of[`gait`,`bottom`,`tone`,`style`]){let t=x.geometry.getAttribute(e);t&&(t.needsUpdate=!0)}this.riders.count=c,this.riders.instanceMatrix.needsUpdate=!0,this.riders.instanceColor&&(this.riders.instanceColor.needsUpdate=!0);for(let e of[`gait`,`bottom`,`tone`,`style`])this.riders.geometry.getAttribute(e).needsUpdate=!0;this.bikeWheelsCount=0,this.beams.count=l,this.beams.instanceMatrix.needsUpdate=!0,this.beams.material.color.setRGB(1,.94,.82).multiplyScalar(.13*Math.max(0,e.night)*(e.wet?1.15:1)),this.nearCount=a.reduce((e,t)=>e+t,0)+_.reduce((e,t)=>e+t,0)+c,this.closeCount=_.reduce((e,t)=>e+t,0),this.farCount=s}sig=[0,0,0,0];bikeWheelsCount=0;up=new z(0,1,0);xAxis=new z(1,0,0);q2=new Le;base=new ke;closeCount=0;lampCap=0;lampPoints;makeLampPoints(e){this.lampCap=e;let t=new Me;t.setAttribute(`position`,new Oe(new Float32Array(e*3),3).setUsage(S)),t.setAttribute(`color`,new Oe(new Float32Array(e*3),3).setUsage(S)),t.setDrawRange(0,0);let n=new y(t,new ie({uniforms:{strength:{value:0}},transparent:!0,depthWrite:!1,...ra,vertexShader:`
          attribute vec3 color;
          varying vec3 vColor;
          void main(){
            vColor = color;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(1800.0 / -mv.z, 1.6, 5.0);
            gl_Position = projectionMatrix * mv;
          }`,fragmentShader:`
          uniform float strength;
          varying vec3 vColor;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vColor * strength * ${Sl}, 1.0);
          }`}));n.frustumCulled=!1,n.name=`street-life:far-lamps`,this.lampPoints=n,this.group.add(n)}dispose(){this.group.traverse(e=>{if(e instanceof Ne||e instanceof y){e.geometry.dispose();let t=e.material;t.map?.dispose(),t.dispose()}}),this.riders.customDepthMaterial?.dispose()}},wl=[[`seattle`,-122.337,47.614],[`nyc`,-73.987,40.752],[`dallas`,-96.799,32.783],[`sf`,-122.401,37.79],[`chicago`,-87.629,41.882]];function Tl(e){if(!e)return`generic`;for(let[t,n,r]of wl)if(Math.hypot((e[0]-n)*Math.cos(r*Math.PI/180),e[1]-r)<.55)return t;return`generic`}var El={seattle:[22,12,8,2],nyc:[27,18,4,-3],dallas:[33,22,14,3],sf:[20,12,14,8],chicago:[26,15,0,-8],generic:[25,15,8,0]};function Dl(e){let[t,n,r,i]=El[e.locale],a=.5+.5*Math.cos(((e.month??6)-7)/12*Math.PI*2),o=r+(t-r)*a,s=i+(n-i)*a,c=.5-.5*Math.cos((e.minute-330)/1440*Math.PI*2);return s+(o-s)*c-(e.wet?4:0)}function Ol(e,t){let n=0;for(let[e]of t)n+=e;let r=e*n;for(let[e,n]of t)if((r-=e)<0)return n;return t[t.length-1][1]}var kl={seattle:[[52,[.02,.22]],[20,[.12,.34]],[12,[.3,.5]],[9,[.5,.75]],[7,[.72,.98]]],nyc:[[33,[.02,.24]],[15,[.14,.36]],[22,[.3,.55]],[15,[.5,.78]],[15,[.74,1]]],dallas:[[30,[.02,.24]],[10,[.14,.36]],[35,[.3,.55]],[12,[.5,.78]],[13,[.74,1]]],sf:[[38,[.02,.24]],[34,[.12,.34]],[14,[.3,.52]],[7,[.5,.75]],[7,[.72,.98]]],chicago:[[36,[.02,.24]],[8,[.14,.36]],[24,[.3,.55]],[12,[.5,.78]],[20,[.74,1]]],generic:[[40,[.02,.24]],[15,[.14,.36]],[20,[.3,.55]],[12,[.5,.78]],[13,[.74,1]]]},$={black:2434345,ink:2895155,charcoal:3882306,grey:7895938,silver:0xb3b2ad,white:0xe6e4de,cream:0xd6ccb8,navy:2042435,camel:0x9c7650,olive:5790778,brown:5585706,burgundy:6954795,forest:2967354,denim:4020344,sky:9153999,mustard:0xbf952e,rust:0x9e4629,pink:0xd497a3,red:0xa0262b,teal:2780016,lavender:9734328,khaki:0xae9c76,sage:9345662},Al={seattle:[[4,$.navy],[4,$.charcoal],[4,$.black],[3,$.forest],[3,$.grey],[2,$.olive],[2,$.teal],[2,$.white],[2,$.rust],[1,$.mustard],[2,$.denim],[1,$.burgundy],[1,$.sage]],nyc:[[9,$.black],[4,$.white],[3,$.charcoal],[3,$.navy],[2,$.cream],[2,$.grey],[1,$.camel],[1,$.burgundy],[1,$.sky],[1,$.red]],dallas:[[4,$.white],[3,$.sky],[3,$.navy],[2,$.pink],[2,$.silver],[2,$.red],[2,$.mustard],[2,$.black],[1,$.lavender],[1,$.teal],[2,$.khaki]],sf:[[5,$.grey],[4,$.navy],[4,$.black],[3,$.white],[2,$.olive],[2,$.cream],[1,$.sky],[1,$.forest],[1,$.rust]],chicago:[[5,$.black],[4,$.navy],[3,$.grey],[3,$.white],[2,$.burgundy],[1,$.camel],[2,$.charcoal],[1,$.red],[1,$.sky]],generic:[[4,$.black],[3,$.navy],[3,$.white],[3,$.grey],[2,$.sky],[2,$.red],[1,$.olive],[1,$.mustard],[1,$.burgundy],[1,$.pink],[1,$.teal]]},jl=[[4,2766931],[3,4020344],[1,6982319],[2,2500654],[1,9080726]],Ml=[[3,$.khaki],[3,$.navy],[3,$.charcoal],[3,$.black],[1,$.olive],[1,$.grey],[1,$.brown],[1,$.cream]],Nl=[[3,$.charcoal],[3,$.navy],[3,$.black],[1,$.grey]],Pl=[[4,$.navy],[4,$.black],[2,$.teal],[2,$.forest],[2,$.red],[1,$.mustard],[2,$.olive],[2,$.charcoal],[1,2907535]],Fl=[[5,$.black],[3,$.charcoal],[3,$.camel],[2,$.navy],[1,$.grey],[1,$.burgundy],[1,$.cream]],Il=[[5,$.black],[2,$.brown],[2,$.navy],[1,$.camel],[1,$.grey],[1,$.olive],[1,$.burgundy]],Ll=[[8,1250327],[2,$.navy],[1,$.red],[1,$.forest],[1,4935510],[1,$.mustard],[1,6961786]];function Rl(e,t,n=.14){let r=1+(t-.5)*2*n,i=t=>Math.max(0,Math.min(255,Math.round((e>>t&255)*r)));return i(16)<<16|i(8)<<8|i(0)}var zl=e=>e.reduce((e,[t,n])=>e+t*2**n,0);function Bl(e,t){let r=dr(e),i=n(e>>>0||1),a=r.fem>.5,[o,s]=Ol(i(),kl[t.locale]),c=o+(s-o)*i(),l=Math.max(0,(r.age-.55)*1.8),u=i(),d;d=i()<l?i()<.5?7:8:c<.3?Ol(u,[[15,0],[30,1],[25,2],[12,3],[8,4],[7,5],[3,6]]):c<.55?Ol(u,[[45,0],[40,1],[12,2],[3,6]]):Ol(u,[[80,0],[20,1]]);let f=c>.62?2.5:1,p=i(),m=a?Ol(p,[[38,Os.long],[14,Os.bun],[12,Os.ponytail],[22,Os.medium],[6,Os.short],[8*f,Os.curly]]):Ol(p,[[55,Os.short],[17*f,Os.buzz],[10,Os.medium],[8*f,Os.curly],[3,Os.long],[2,Os.ponytail]]);!a&&r.age>.5&&i()<(r.age-.45)*.9&&(m=Os.bald);let h=a?0:Math.min(3,Math.floor(Math.max(0,r.age-.3)*6*i())),g=a?0:Ol(i(),[[50,0],[27,1],[17,2],[6,3]]),_=c<.3?Math.floor(i()*4):i()<.85?0:1,v=n(Math.imul(e^5369127,739982445)>>>0||7),y=Dl(t),b=t.minute/60,x=!t.weekend&&(b>=7&&b<9.8||b>=16.5&&b<19),S={seattle:.18,nyc:.42,dallas:.28,sf:.12,chicago:.34,generic:.25}[t.locale],C=v()<S*(x?1.4:t.weekend?.25:.8),w=Math.max(0,Math.min(1,(y-16)/12)),T=Al[t.locale],E=v(),D=C?a?Ol(E,[[5,4],[3,1],[1,2]]):Ol(E,[[7,1],[1,5],[1,2]]):Ol(E,[[3+3*w,0],[2,1],[3*(1-w),2],[2.2*(1-w)+ +(t.locale===`sf`||t.locale===`seattle`),3],[a?1.5:0,4],[t.locale===`dallas`?1.5:.6,5],[a?1.2*w:.3*w,6]]),O=v();a&&!C&&O<.12+.1*w&&(D=7);let k=D===6?1:D===0||D===5||D===7?4+Math.floor(v()*2):D===1&&v()<.35?10:15,A=v(),j=v(),M=v(),N=D===7||a&&A<(C?.4:.18+.12*w),P=!N&&!C&&j<Math.max(0,(y-21)/9)*.65,F=C?N?5:2:Ol(M,[[45,0],[25,1],[8,3],[a?10:0,4]]);N&&!C&&(F=y<14?5:0);let ee=N?4+Math.floor(v()*6):P?6+Math.floor(v()*2):a&&F===0&&v()<.08?11:15,I=v(),te=v(),ne=I<Math.max(0,Math.min(.9,(19-y)/11))+(t.wet?.4:0)+(C&&t.locale===`nyc`?.1:0),re=ne?y<3?v()<.6?2:0:t.wet||t.locale===`seattle`?v()<.75?1:3:C?v()<.7?0:3:Ol(v(),[[2,0],[3,1],[1,3]]):0,ie=re===0||re===3?v()<.5?9:12:3,ae=ne&&(re===0||re===3)&&te<.45,oe=C?1:Ol(v(),[[55,0],[t.wet||y<10?22:6,2],[10,3],[8,1]]),L=oe===1?Ol(v(),[[3,0],[2,2],[1,5]]):oe===2?Ol(v(),[[2,5],[2,0],[1,2]]):Ol(v(),[[4,1],[3,0],[2,4],[1,3],[.5,7]]),R=D===1?Ol(v(),[[6,0],[2,1],[t.locale===`seattle`?4:1.5,2]]):D===2?v()<.4?3:0:+(D===0&&v()<.12),z=v(),se=v(),B=v(),ce=v(),le=z<(t.locale===`seattle`||t.locale===`sf`?.3:.22)*(C?.6:1),ue=!le&&z<.22+(a?.24:.14)?a&&v()<.45?1:0:-1,de=!C&&se<(t.locale===`dallas`?.17:.1)*(m===Os.bald?1.6:1),fe=B<(b>=6.5&&b<11&&!t.weekend?.13:.05)?`coffee`:B>.83?`phone`:`none`,pe=t.wet&&ce<(t.locale===`seattle`?.32:.68)&&!(re===1&&ce>.2),me=Rl(Ol(v(),T),v());return{top:me,bottom:D===7?me:Rl(F===0?Ol(v(),jl):F===2?Ol(v(),Nl):F===4||F===5?$.black:N?Ol(v(),[[3,$.black],[2,$.navy],[1,$.camel],[1,$.burgundy],[1,$.olive]]):P?Ol(v(),[[3,$.khaki],[2,3888502],[2,$.navy],[1,$.olive],[1,$.grey]]):Ol(v(),Ml),v(),.1),coat:Rl(Ol(v(),re===0||re===3?re===3?[[3,$.camel],[2,$.khaki],[2,$.black],[1,$.navy]]:Fl:re===2?[[4,$.black],[2,$.navy],[1,$.olive],[1,$.red]]:Pl),v(),.1),inner:me,accessory:pe?Ol(v(),Ll):de?Ol(v(),[[3,$.black],[2,$.navy],[1,$.red],[1,$.khaki],[1,$.white],[1,$.forest]]):Rl(Ol(v(),Il),v()),style:(de?Ts.hat:m===Os.long?Ts.hairLong:m===Os.bun?Ts.hairBun:0)+(N?Ts.skirt:0)+(k>=10||ne?Ts.sleeves:0)+(P?Ts.shorts:0)+(le?Ts.backpack:0)+(ue>=0?Ts.bag:0)+(ne?Ts.coat:0)+L*256,dress:zl([[k,Es.sleeve],[ee,Es.leg],[ne?ie:0,Es.coat],[D,Es.top],[F,Es.bottom],[oe,Es.shoe],[R,Es.pattern]]),build:zl([[m,Ds.hair],[h,Ds.recede],[g,Ds.facial],[re,Ds.coat],[+!!ae,Ds.open],[Math.max(0,ue),Ds.bag],[_,Ds.iris]]),skin:c,hair:(d+.5)/9,body:r,carry:fe,umbrella:pe}}var Vl=[7,26],Hl=e=>e<Vl[0]?0:e<Vl[1]?1:2,Ul=class{crowd;ground;meshes;mesh;far;group=new D;locale;m=new ke;q=new Le;v=new z;s=new z;c=new V;up=new z(0,1,0);amp;looks;keys;constructor(e,t,n){this.crowd=e,this.ground=t,this.locale=Tl(t.world?.pack.center),this.meshes=[0,1,2].map(t=>{let r=sl(n,e.cap,t);return r.name=`street-life:pedestrians`+(t?`:`+[``,`mid`,`far`][t]:``),r.instanceMatrix.setUsage(S),r.castShadow=t<2,r}),this.mesh=this.meshes[0],this.far=this.meshes[2],this.amp=new Float32Array(e.cap),this.looks=Array(e.cap).fill(null),this.keys=new Float64Array(e.cap).fill(-1),this.group.add(...this.meshes),this.group.name=`street-life:people`}update(e,t,n){let r=this.crowd,i=this.ground,a=this.meshes.map(e=>({mesh:e,gait:e.geometry.getAttribute(`gait`).array,bottom:e.geometry.getAttribute(`bottom`).array,tone:e.geometry.getAttribute(`tone`).array,style:e.geometry.getAttribute(`style`).array,dress:e.geometry.getAttribute(`dress`).array,build:e.geometry.getAttribute(`build`).array,n:0})),o={locale:this.locale,minute:r.minute,wet:r.wet,weekend:r.weekend},s=Math.floor(r.minute/30)*4+(r.wet?2:0)+ +!!r.weekend,c=r.focus.x-(n?.x??0),l=r.focus.z-(n?.z??0),u=Math.hypot(c,l)||1;for(let d=0;d<r.cap;d++){if(!r.alive[d])continue;let f=r.look[d],p=f*64+s,m=this.looks[d];m&&this.keys[d]===p||(m=this.looks[d]=Bl(f,o),this.keys[d]=p);let h=r.mode[d]===Gr.Walk||r.mode[d]===Gr.Turn;this.amp[d]+=((h&&!t?1:0)-this.amp[d])*Math.min(1,e*4);let g=r.x[d],_=r.z[d],v=2;if(n){let e=g-n.x,t=_-n.z,r=Math.hypot(e,t);if(r>8&&(e*c+t*l)/(r*u)<-.25)continue;v=Hl(r),v===0&&a[0].n>=6&&(v=1)}let y=a[v],b=y.n++,x=i.height(g,_)+.06+r.lift[d];this.q.setFromAxisAngle(this.up,r.heading[d]),this.m.compose(this.v.set(g,x,_),this.q,this.s.set(1,1,1)),y.mesh.setMatrixAt(b,this.m),y.mesh.setColorAt(b,this.c.setHex(m.top));let S=m.umbrella&&r.wet?ws.umbrella:m.carry===`phone`?ws.phone:m.carry===`coffee`?ws.coffee:ws.walk;y.gait[b*4]=r.phase[d],y.gait[b*4+1]=this.amp[d],y.gait[b*4+2]=S,y.gait[b*4+3]=m.body.scale,this.c.setHex(m.bottom),y.bottom[b*3]=this.c.r,y.bottom[b*3+1]=this.c.g,y.bottom[b*3+2]=this.c.b,y.tone[b*2]=m.skin,y.tone[b*2+1]=m.hair,y.style[b]=m.style,y.dress[b*4]=m.coat,y.dress[b*4+1]=m.inner,y.dress[b*4+2]=m.accessory,y.dress[b*4+3]=m.dress,y.build[b*4]=m.body.fem,y.build[b*4+1]=m.body.mass,y.build[b*4+2]=m.body.age,y.build[b*4+3]=m.build}for(let e of a){let t=e.mesh;t.count=e.n;let n=t=>{t.clearUpdateRanges(),t.addUpdateRange(0,e.n*t.itemSize),t.needsUpdate=!0};n(t.instanceMatrix),t.instanceColor&&n(t.instanceColor);for(let e of[`gait`,`bottom`,`tone`,`style`,`dress`,`build`])n(t.geometry.getAttribute(e))}}dispose(){for(let e of this.meshes)e.geometry.dispose(),e.material.dispose(),e.customDepthMaterial?.dispose()}};function Wl(){let e=document.createElement(`canvas`);e.width=512,e.height=112;let t=e.getContext(`2d`),n=new we(e);n.colorSpace=Be;let r=``;return{texture:n,update:e=>{e!==r&&(r=e,t.fillStyle=`#0b1418`,t.fillRect(0,0,512,112),t.fillStyle=`#ffd376`,t.font=`bold 74px monospace`,t.textAlign=`center`,t.fillText(e.toUpperCase(),256,82,480),n.needsUpdate=!0)}}}function Gl(e,t,n,r){if(r){let i=Kl(t,n);i.setAttribute(`signal`,new _(new Float32Array(4),4));let a=new R(i,ea(r,{roughness:.5,metalness:.08}),1);a.setMatrixAt(0,new ke),a.castShadow=a.receiveShadow=!0,a.frustumCulled=!1,e.add(a);return}let i=new Ne(t.build(),new he({vertexColors:!0})),a=new Ne(n.build(),new pe({vertexColors:!0}));i.castShadow=i.receiveShadow=!0,e.add(i,a)}function Kl(e,t){return e.parts.push(...t.parts),t.parts=[],e.build()}function ql(e,t,n,r,i,a,o){let s=new Ne(new ae(n,r),new pe({map:t}));o&&(s.rotation.y=Math.PI),s.position.set(0,i,a),e.add(s)}function Jl(e,t,n){let r=new Ne(new ae(t,n),new pe({color:134161,transparent:!0,opacity:.52,depthWrite:!1}));r.rotation.x=-Math.PI/2,r.position.y=.03,e.add(r)}function Yl(e,t){if(t)return eu(e,t);let n=0xdce8e7,r=1712939,i=new q,a=new q,o=(e,n,r,o,s,c,l,u=0,d={})=>(d.glow&&!t?a:i).box(o,s,c,e,n,r,{color:l,...d},u),s=e=>({glow:e,lamp:W.marker,paint:-1}),c=t?{paint:-1,glow:[.62,.55,.42],lamp:W.night}:{};o(0,.53,0,2.86,.75,12.6,r,.18),o(0,1.14,0,3.06,1.26,12.82,1477551,.17),o(0,2.28,0,3.02,1.63,12.78,1454660,.17),o(0,3.13,0,3.1,.22,12.87,n,.1),o(0,1.45,0,3.08,.105,12.85,0xf0d395,.04),o(0,3.27,0,2.75,.09,12.24,0x99adb3,.04);for(let e of[-3.9,1.8]){o(0,3.44,e,2.22,.35,2.48,n,.13);for(let t=0;t<9;t++)o(0,3.625,e-.8+t*.2,1.64,.027,.09,5664893)}for(let e of[-1,1]){for(let t=0;t<9;t++){let n=-5.46+t*1.35;o(e*1.529,2.22,n,.056,1.19,1.17,t%3?3564922:4487304,.02,c),o(e*1.56,2.71,n,.012,.09,1.11,9157058)}for(let t of[-4.35,4.1])i.drum(.55,.36,e*1.415,.52,t,{color:r},16),i.drum(.28,.08,e*1.61,.52,t,{color:0xa9b8bc},12);o(e*1.16,1.02,-6.418,.43,.54,.09,r,.04);for(let t of[.89,1.15])o(e*1.16,t,-6.475,.33,.13,.045,0xff5139,0,s([4,.2,.1]));o(e*1.2,2.91,-6.405,.24,.11,.05,0xf95d35,0,s([6,2.2,.4])),o(e*.69,2,-6.402,1.19,.83,.05,3101286,.025,t?{paint:-1}:{}),o(e*1.12,.91,6.42,.47,.17,.07,0xffedcf,0,s([9,8.4,7.4])),o(e*1.2,2.91,6.405,.2,.09,.05,0xf9a335,0,s([6,3.6,.5]))}o(0,.61,-6.437,2.86,.19,.105,r,.04),o(0,.89,-6.432,.65,.23,.04,0xf7f0df),o(0,1.2,-6.434,1.22,.08,.04,0xd3ecf0),o(0,2.75,-6.4,2.17,.5,.08,r,.04),o(0,2.02,6.402,2.66,1.12,.05,2047052,.03,t?{paint:-1}:{}),o(0,2.75,6.4,2.17,.5,.08,r,.04),o(0,.61,6.437,2.86,.19,.105,r,.04),Gl(e,i,a,t);let{texture:l,update:u}=Wl();return ql(e,l,2.06,.44,2.75,-6.451,!0),ql(e,l,2.06,.44,2.75,6.451,!1),Jl(e,3.24,13),u}function Xl(e,t,n,r,i,a,o,s=0){let c=n.P.s.length/2,l=new xo(n,[0,0,o?c+3:-c-3],[0,0,o?1:-1],[1,0,0],[-1,0,1,n.P.s.roof+1],!0).hit(0,a,.012);if(!l)return;let u=new Ne(new ae(r,i),new pe({map:t}));u.position.set(0,l[1],l[2]+s),u.rotation.set(o?-Math.atan2(l[4],l[5]):Math.atan2(l[4],-l[5]),o?0:Math.PI,0,`YXZ`),e.add(u)}function Zl(e,t,n,r,i=1){t.setAttribute(`signal`,new _(new Float32Array(i*4).map((e,t)=>+(t%4==0)),4)),t.setAttribute(`run`,new _(new Float32Array(i).fill(1),1)),t.setAttribute(`coat`,new _(new Float32Array(i*2).map((e,t)=>t%2?.12:.15),2));let a=new R(t,n,i);for(let e=0;e<i;e++)a.setMatrixAt(e,new ke);a.instanceColor=new _(new Float32Array(i*3),3);for(let e=0;e<i;e++)a.setColorAt(e,new V(r));return a.castShadow=a.receiveShadow=!0,a.frustumCulled=!1,e.add(a),a}function Ql(e,t,n){if(!t)return;let r=new R(t,cs(n),1);r.setMatrixAt(0,new ke),r.renderOrder=2,r.frustumCulled=!1,e.add(r)}function $l(e,t,n){let r=Zl(e,xs(),ss(n),0xc4c8ca,t.length);t.forEach((e,t)=>r.setMatrixAt(t,new ke().compose(new z(e.x,e.r,e.z),new Le,new z(e.w,e.r,e.r))))}function eu(e,t){let n=vs(),r=hs().find(e=>e.name===`bus`);Zl(e,n.geometry,ss(t,{coat:!0,side:2}),1477551),Ql(e,n.glass,t),$l(e,n.wheels,t);let{texture:i,update:a}=Wl();return Xl(e,i,n.shell,1.6,.26,r.roof-.23,!0),Xl(e,i,n.shell,.95,.2,r.roof-.1,!1),Jl(e,r.width+.4,r.length+.4),a}function tu(e,t,n){let r=e/2,i=[];for(let e=-r+(n?1.5:.6);e<r-(t?1.5:.5);e+=1.3)i.push(e);return{name:`tram`,length:e,width:2.65,r:.05,front:100,rear:-100,clear:.3,sill:.3,nose:[.32,t?1:1.05],tail:[.32,n?1:1.05],cowl:r+1,cowlY:1.05,top:r+.5,roof:3.02,crown:.18,roofEnd:-r-.5,back:-r-1,deck:1.05,beltRear:1.05,tumble:.06,tuck:.02,cornerF:t?1.1:.03,cornerR:n?1.1:.03,pillarB:i[0]??0,pillars:i,glassEnd:-r+(n?.5:.15),windows:`all`,face:`bus`,rearFace:n?`cab`:void 0,tread:.1,planN:[2.3,2.3],rake:.42,joints:[!t,!n]}}var nu={sections:[6.6,4.2,6.6,4.2,6.6],joint:.55,width:2.65};function ru(e={band:1477551,stripe:1477551}){let{sections:t,joint:n}=nu,r=t.reduce((e,t)=>e+t,0)+n*(t.length-1),i=new q,a=new q,o=[],s=-r/2;return t.forEach((r,c)=>{let l=c===t.length-1,u=c===0,d=tu(r,l,u),f=as(d,`near`),p=new q;p.parts.push(f.body);let m=f.shell,h=new xo(m,[d.width/2+3,1.4,0],[1,0,0],[0,0,1],[-r/2,-1.4,r/2,2]);if(Z(p,h,wo([[-r/2+(u?.9:.02),.55-1.4],[r/2-(l?.9:.02),.55-1.4]],.42,.3),{color:e.band},.004,!0),Z(p,h,wo([[-r/2+(u?.6:.02),.98-1.4],[r/2-(l?.6:.02),.98-1.4]],.06,.3),{color:e.stripe},.005,!0),r>5){let e=l?-.9:u?.9:0;Z(p,h,X(Y(e,1.5-1.4,1.36,2.3,.08),1,.2),{color:1382426,paint:-1},.008,!0);for(let t of[-.33,.33])Z(p,h,X(Y(e+t,1.55-1.4,.58,2.05,.05),1,.2),{color:791576,paint:-1},.012,!0);Z(p,h,X(Y(e,2.72-1.4,.36,.06,.02),1,.1),{color:0xf0e6c8,paint:-1,glow:[2.4,2.2,1.6],lamp:W.night},.012,!0)}let g=p.build(),_=new ke().makeTranslation(0,0,s+r/2);g.applyMatrix4(_),i.parts.push(g),f.glass&&(f.glass.applyMatrix4(_),a.parts.push(f.glass)),o.push({spec:d,z:s+r/2,shell:m});let v=s+r/2;if(r>5){i.box(2,.36,2.3,0,.34,v,{color:1910059});for(let e of[1,-1])for(let t of[-.75,.75])i.drum(.34,.12,e*.78,.34,v+t,{color:2764080,paint:-2},16);i.box(1.6,.32,2.2,0,3.32,v+(l?-1.2:u?1.2:.9),{color:0xc4cacb},.08)}if(s+=r,c<t.length-1){let e=s+n/2;i.box(2.42,2.7,n+.1,0,1.72,e,{color:2304302,paint:-3},.06);for(let t=0;t<6;t++)i.box(2.46,2.6,.035,0,1.72,e-n/2+.05+t*(n-.1)/5,{color:3159869,paint:-3},.015);s+=n}}),i.box(1.2,.18,1.6,0,3.3,0,{color:5988966}),i.rod([0,3.38,-.6],[0,4.4,.55],.04,{color:3817283,paint:-2},6),i.rod([0,4.4,.55],[0,5.15,-.35],.03,{color:3817283,paint:-2},6),i.box(1.7,.05,.28,0,5.18,-.38,{color:2764337}),{body:i.build(),glass:a.parts.length?a.build():null,total:r,sections:o}}function iu(e,t){let n=ru();Zl(e,n.body,ss(t,{coat:!0,side:2}),0xe4e8e7),n.glass&&Ql(e,n.glass,t);let{texture:r,update:i}=Wl(),a=n.sections[n.sections.length-1],o=n.sections[0],s=(t,n)=>{let i=new D;i.position.z=t.z,Xl(i,r,t.shell,1.5,.24,t.spec.roof-.24,n),e.add(i)};return s(a,!0),s(o,!1),Jl(e,2.85,n.total+.4),i}function au(e,t){if(t)return iu(e,t);let n=0xe4e8e7,r=1477551,i=1910059,a=new q,o=new q,s=(e,n,r,i,s,c,l,u=0)=>(l.glow&&!t?o:a).box(e,n,r,i,s,c,l,u),c=t?{color:1715254,paint:-1,glow:[.62,.55,.42],lamp:W.night}:{color:2771546},l=[{len:6.6,cab:-1},{len:4.2,cab:0},{len:6.6,cab:0},{len:4.2,cab:0},{len:6.6,cab:1}],u=.55,d=l.reduce((e,t)=>e+t.len,0)+u*(l.length-1),f=-d/2;l.forEach((e,o)=>{let d=f+e.len/2;s(2.65,3,e.len,0,1.85,d,{color:n},.14),s(2.6599999999999997,.42,e.len-.1,0,.55,d,{color:r}),s(2.4899999999999998,.12,e.len-.3,0,3.4,d,{color:0xc9cfcf}),s(2.666,1.38,e.len-.5,0,1.92,d,c);let p=Math.max(2,Math.round(e.len/1.4));for(let t=0;t<=p;t++){let r=d-(e.len-.5)/2+t*(e.len-.5)/p;for(let e of[1,-1])s(.02,1.38,.08,e*1.335,1.92,r,{color:n})}if(s(2.67,.06,e.len-.4,0,2.64,d,{color:r}),e.len>5)for(let n of[1,-1])s(.03,2.3,1.3,n*1.337,1.5,d+e.cab*-.9,{color:2372669,paint:t?-1:0}),s(.035,2.3,.04,n*1.339,1.5,d+e.cab*-.9,{color:0x9aa3a6});if(e.len>5){s(1.6,.32,2.2,0,3.6,d+e.cab*.8,{color:0xc4cacb},.08),s(2.15,.42,2.3,0,.32,d,{color:i});for(let e of[1,-1])for(let t of[-.75,.75])a.drum(.34,.14,e*.95,.34,d+t,{color:1382684},12)}if(e.cab!==0){let n=d+e.cab*e.len/2;s(2.55,.32,.3,0,.55,n+e.cab*.05,{color:r},.1),s(2.35,1.45,.06,0,2,n+e.cab*.02,{color:1715254,paint:t?-1:0},.04),s(2.1,.42,.08,0,3,n+e.cab*.01,{color:1119512});let a=e.cab>0;for(let t of[1,-1])s(.32,.14,.06,t*.95,1,n+e.cab*.04,{color:a?0xffedcf:0xff4a33,paint:-1,glow:a?[9,8.4,7.4]:[4,.2,.1],lamp:W.marker}),s(.1,1.2,.3,t*1.375,2.35,n-e.cab*.35,{color:i})}if(f+=e.len,o<l.length-1){let e=f+u/2;s(2.4499999999999997,2.85,.65,0,1.85,e,{color:2304302});for(let t of[.9,1.6,2.3])s(2.4899999999999998,.06,u,0,t,e,{color:3818056});f+=u}}),a.box(1.2,.18,1.6,0,3.55,0,{color:5988966}),a.rod([0,3.62,-.6],[0,4.6,.55],.04,{color:3817283},5),a.rod([0,4.6,.55],[0,5.35,-.35],.03,{color:3817283},5),a.box(1.7,.05,.28,0,5.38,-.38,{color:2764337}),Gl(e,a,o,t);let{texture:p,update:m}=Wl();return ql(e,p,1.96,.36,3,d/2+.06,!1),ql(e,p,1.96,.36,3,-d/2-.06,!0),Jl(e,2.85,d+.4),m}var ou=lr,su={top:5426930,bottom:1911621,skin:0xc68a63,hair:2234127,shoes:0xf4f2ea,backpack:!0},cu=[0xf4d8c6,0xebc2a6,0xdcaa88,0xc99068,0xb0744e,9394233,7159849,4926237].map(e=>new V(e)),lu=[1380623,2825493,4665375,7031344,9399109,0xb99363,8010274,9341831,0xcdcac3].map(e=>new V(e)),uu=[1447446,0xe7e5df,3810326,1778227,0x9a9890,5978658,855309,8002845].map(e=>new V(e)),du=(e,t)=>{let n=new V(e),r=0,i=1/0;return t.forEach((e,t)=>{let a=(e.r-n.r)**2+(e.g-n.g)**2+(e.b-n.b)**2;a<i&&(i=a,r=t)}),r};function fu(e){let t=new V(e),n=new V,r=0,i=1/0;for(let e=0;e<=70;e++){let a=e/70*(cu.length-1),o=Math.min(cu.length-2,Math.floor(a));n.copy(cu[o]).lerp(cu[o+1],a-o);let s=(n.r-t.r)**2+(n.g-t.g)**2+(n.b-t.b)**2;s<i&&(i=s,r=e/70)}return r}var pu={none:0,umbrella:ws.umbrella,phone:ws.phone,coffee:ws.coffee},mu=class{group=new D;height=cr;skeleton=new Hr;mesh;live=Ic();gait;constructor(e={},t=zi()){let n={...su,...e};this.mesh=sl(t,1,0,this.live.texture),this.mesh.name=`street-life:traveler-figure`,this.mesh.count=1,this.mesh.setMatrixAt(0,new ke),this.mesh.setColorAt(0,new V(n.top));let r=this.mesh.geometry,i=new V(n.bottom);r.getAttribute(`bottom`).setXYZ(0,i.r,i.g,i.b),r.getAttribute(`tone`).setXY(0,fu(n.skin),(du(n.hair,lu)+.5)/9);let a=n.style??(n.backpack?Ts.backpack:0)+du(n.shoes,uu)*256;r.getAttribute(`style`).setX(0,a),r.getAttribute(`dress`).setXYZW(0,n.coat??0,0,n.accessory??1778739,n.dress??0),r.getAttribute(`build`).setXYZW(0,n.fem??.08,n.mass??0,n.age??.12,n.build??0),this.gait=r.getAttribute(`gait`),this.gait.setXYZW(0,0,0,ws.live,1),this.group.add(this.mesh)}get triangles(){return ol(0)}pose(e){let t={kind:e.kind,phase:e.phase,speed:e.speed,time:e.time,ground:e.ground,hold:e.hold};this.skeleton.pose(t),this.live.write(this.skeleton);let n=e.hold??(e.kind===`wait`?`phone`:`none`);this.gait.setY(0,e.kind===`ride`||e.kind===`sit`?0:pu[n]),this.gait.needsUpdate=!0}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.customDepthMaterial?.dispose(),this.live.texture.dispose(),this.group.removeFromParent()}},hu=.06,gu=.45,_u=class{n;ground;u;group=new D;figure;state={position:new z,heading:0,riding:!1,moving:!1,action:``};beams={on:!1,x:0,y:0,z:0,dx:0,dy:0,dz:1};car;carGlass;carModel;carWheels;bikeFrame;bikeWheels;crank;bus=new D;tram=new D;busSign;tramSign;offset=new E;heading=0;phase=0;odo=0;last=new z;speed=0;first=!0;m=new ke;q=new Le;e=new b(0,0,0,`YXZ`);v=new z;near=new Set;stops=[];stopFor(e,t,n){let r=null,i=70;for(let a of this.stops){if(a.type!==n)continue;let o=Math.hypot(a.x-e,a.z-t);o<i&&(i=o,r=a)}return r}constructor(e,t,n){this.n=e,this.ground=t,this.u=n,this.group.name=`street-life:traveler`,this.figure=new mu({},n);let r=ea(n),i=(e,t=1)=>{e.setAttribute(`signal`,new _(new Float32Array(t*4),4).setUsage(S));let n=new R(e,r,t);return n.instanceColor=new _(new Float32Array(t*3).fill(1),3),n.castShadow=!0,n.receiveShadow=!0,n.frustumCulled=!1,this.group.add(n),n};this.carModel=_s(),this.car=i(this.carModel.geometry),this.car.material=ea(n,{side:2}),this.carGlass=new R(this.carModel.glass,na(n),1),this.carGlass.frustumCulled=!1,this.carGlass.renderOrder=3,this.group.add(this.carGlass),this.car.setColorAt(0,new V(2011358)),this.carWheels=i(xs(),4);for(let e=0;e<4;e++)this.carWheels.setColorAt(e,new V(0xb9bdc1));let a=Cs();this.bikeFrame=i(a.frame),this.bikeFrame.setColorAt(0,new V(0xff7d45)),this.bikeWheels=i(a.wheel,2),this.crank=i(a.crank),this.busSign=Yl(this.bus,n),this.tramSign=au(this.tram,n),this.group.add(this.figure.group,this.bus,this.tram),this.figure.group.traverse(e=>e.castShadow=!0)}street(e,t){zn(this.n,e,t,30,this.near);let n=3.6,r=1/0,i=this.n;for(let a of this.near){let o=i.links[a];for(let i=1;i<o.points.length;i++){let a=o.points[i-1],s=o.points[i],c=s[0]-a[0],l=s[1]-a[1],u=Math.max(0,Math.min(1,((e-a[0])*c+(t-a[1])*l)/(c*c+l*l||1))),d=Math.hypot(a[0]+c*u-e,a[1]+l*u-t);d<r&&(r=d,n=o.half)}}return n}rode=null;alight=null;transitNear(e,t,n){if(!e.wait&&(e.via===`bus`||e.via===`rail`)){let n=t.find(t=>t.active&&t.via===e.via)??t.find(t=>t.via===e.via);this.rode=n?{points:n.path.points,via:e.via,label:e.action}:null,this.alight=null}else this.rode&&=(this.alight={...this.rode,minute:n},null);let r=this.alight;return!r||n<r.minute||n>=r.minute+gu?(r&&(n<r.minute||n>=r.minute+gu)&&(this.alight=null),null):{points:r.points,via:r.via,label:r.label,pulling:-(n-r.minute)/gu}}walksByLink=null;kerbSpot(e,t){let n=this.n;if(!this.walksByLink){this.walksByLink=n.links.map(()=>[]);for(let e of n.walks)e.kind!==1&&this.walksByLink[e.link].push(e.id)}zn(n,e,t,40,this.near);let r=[0,0,0,0],i=null,a=45;for(let o of this.near){let s=n.links[o];for(let c of this.walksByLink[o]){let o=n.walks[c],l=o.from,u=1/0;for(let n=1;n<s.points.length;n++){let r=s.points[n-1],i=s.points[n],a=i[0]-r[0],o=i[1]-r[1],c=a*a+o*o||1,d=Math.max(0,Math.min(1,((e-r[0])*a+(t-r[1])*o)/c)),f=Math.hypot(r[0]+a*d-e,r[1]+o*d-t);f<u&&(u=f,l=s.cum[n-1]+Math.sqrt(c)*d)}On(s,Math.max(o.from+1,Math.min(o.to-1,l)),r);let d=r[0]-r[3]*o.lateral,f=r[1]+r[2]*o.lateral,p=Math.hypot(d-e,f-t);if(p<a){a=p;let e=Math.sign(o.lateral)||1;i={x:d,z:f,face:Math.atan2(-r[3]*e,r[2]*e)}}}}return i}nextTransit(e){let t=e.findIndex(e=>e.active);for(let n=Math.max(0,t);t>=0&&n<e.length;n++)if(e[n].via===`bus`||e[n].via===`rail`)return e[n].via;return null}parkedCar(e){let t=e.findIndex(e=>e.active),n=t<0?e.length:t,r=null;for(let t=n-1;t>=0&&!r;t--){let n=e[t].path.points;if(e[t].via!==`car`||n.length<2)continue;let[i,a]=n[n.length-1],o=i-n[n.length-2][0],s=a-n[n.length-2][1],c=Math.hypot(o,s)||1;r={x:i,z:a,dx:o/c,dz:s/c}}for(let t=n;t<e.length&&!r;t++){let n=e[t].path.points;if(e[t].via!==`car`||n.length<2)continue;let[i,a]=n[0],o=n[1][0]-i,s=n[1][1]-a,c=Math.hypot(o,s)||1;r={x:i,z:a,dx:o/c,dz:s/c}}return r}update(e,t,n,r,i,a,o,s){let c=this.ground,[l,u]=e.point,d=e.ahead[0]-l,f=e.ahead[1]-u,p=Math.hypot(d,f),m=e.via===`rail`?`rail`:e.via===`bus`?`bus`:e.via===`car`?`car`:e.via===`bike`?`bike`:`walk`,h=!e.wait&&p>1e-6;p>1e-6?(d/=p,f/=p):(d=Math.sin(this.heading),f=Math.cos(this.heading));let g=this.street(l,u),_=g+st*.5;h&&m===`bike`?_=Math.max(.9,g-.9):h&&m===`car`?_=g<=3.7?1.8:g<=4.7?1.45:g-1.8:h&&(m===`bus`||m===`rail`)?_=Math.max(1.6,g-1.8):e.wait&&e.action.startsWith(`Waiting for`)&&(_=g+st*.62);let v=-f,y=d,b=a||this.first?1:1-Math.exp(-r*3.5),x=e.wait&&e.action.startsWith(`Waiting for`)?this.nextTransit(t):null,S=x?this.stopFor(l,u,x):null,C=e.wait&&!x&&e.via===`walk`?this.kerbSpot(l,u):null,w,T;if(C)w=C.x-l,T=C.z-u;else if(S)w=S.x-l,T=S.z-u;else if(h||this.first)w=v*_,T=y*_;else{let e=this.offset.length()||1;w=this.offset.x/e*_,T=this.offset.y/e*_}let E=this.offset.clone();this.offset.x+=(w-this.offset.x)*b,this.offset.y+=(T-this.offset.y)*b;let D=!h&&Math.hypot(w-this.offset.x,T-this.offset.y)>.35,O=this.offset.clone().sub(E),k=l+this.offset.x,A=u+this.offset.y,j=this.heading;h?j=Math.atan2(d,f):D&&O.length()>1e-4?j=Math.atan2(O.x,O.y):S?j=S.face:C?j=C.face:e.wait&&e.action.startsWith(`Waiting for`)&&(j=Math.atan2(-this.offset.x,-this.offset.y));let M=j-this.heading;M=Math.atan2(Math.sin(M),Math.cos(M)),this.heading+=M*(a||this.first?1:1-Math.exp(-r*7));let N=!h||m===`walk`,P=c.height(k,A)+hu+(N?Sn:0),F=this.first?0:Math.hypot(k-this.last.x,A-this.last.z);this.last.set(k,P,A),this.first=!1;let ee=r>0?Math.min(30,F/r):0;this.speed+=(ee-this.speed)*Math.min(1,r*6),this.odo+=F,this.phase+=a?0:Math.PI*2*Math.min(Math.max(this.speed,h?1.1:0),2.1)/ou*r;let I=this.heading,te=Math.sin(I),ne=Math.cos(I),re=h&&m===`car`||e.action===`Getting the car`,ie=h&&m===`bike`||e.action===`Unlocking bike`,ae=h&&m===`bus`,oe=h&&m===`rail`,L={kind:`stand`,phase:this.phase,speed:Math.min(this.speed,1.8),time:a?0:i,ground:(e,t)=>{let n=k+e*Math.cos(I)+t*te,r=A-e*Math.sin(I)+t*ne;return c.height(n,r)+hu+(N?Sn:0)-P}};this.figure.group.visible=!0,this.figure.group.position.set(k,P,A),this.figure.group.rotation.set(0,I,0),h&&m===`walk`||D?L.kind=`walk`:e.wait&&e.action.startsWith(`Waiting for`)&&(L.kind=`wait`);let R=(e,t,n)=>{let r=c.height(e+te*n*.35,t+ne*n*.35),i=c.height(e-te*n*.35,t-ne*n*.35);return{pitch:-Math.atan2(r-i,n*.7),y:(r+i)/2+hu}},se=o>.35||s?1:0;if(this.car.visible=this.carWheels.visible=this.carGlass.visible=!1,this.beams.on=!1,this.bikeFrame.visible=this.bikeWheels.visible=this.crank.visible=!1,this.bus.visible=this.tram.visible=!1,re){let{pitch:e,y:t}=R(k,A,this.carModel.length);this.e.set(e,I,0),this.q.setFromEuler(this.e);let n=st*.5+1.05,r=h?k:k+te*.5+Math.cos(I)*n,i=h?A:A+ne*.5-Math.sin(I)*n;this.placeCar(r,t,i,se,h&&this.speed<.5?1:0);let a=new z(0,0,1).applyQuaternion(this.q),o=this.carModel.length/2;if(Object.assign(this.beams,{on:h&&se>0,x:r+a.x*o,y:t+.7,z:i+a.z*o,dx:a.x,dy:a.y,dz:a.z}),h){let[n,a,o]=this.carModel.driver;this.v.set(n,a-.45,o).applyQuaternion(this.q),this.figure.group.position.set(r+this.v.x,t+this.v.y,i+this.v.z),this.figure.group.rotation.set(e,I,0,`YXZ`),L.kind=`sit`}}else{let e=this.parkedCar(t);if(e&&!h){let t=e.x-e.dz*(g-1.05),n=e.z+e.dx*(g-1.05),r=Math.atan2(e.dx,e.dz);this.e.set(0,r,0),this.q.setFromEuler(this.e),this.placeCar(t,c.height(t,n)+hu,n,0,0)}}if(ie){let e=!h,t=e?k+te*.3+Math.cos(I)*.6:k,n=e?A+ne*.3-Math.sin(I)*.6:A,{pitch:r,y:i}=R(t,n,U.wheelbase);this.e.set(r,I,0),this.q.setFromEuler(this.e),this.m.compose(this.v.set(t,e?c.height(t,n)+hu+Sn:i,n),this.q,new z(1,1,1));let a=this.m.clone();this.bikeFrame.setMatrixAt(0,a);let o=this.odo/U.wheelR;[-U.wheelbase/2,U.wheelbase/2].forEach((e,t)=>{this.m.makeRotationX(o).setPosition(0,U.wheelR,e).premultiply(a),this.bikeWheels.setMatrixAt(t,this.m)});let s=o/2.6;this.m.makeRotationX(s).setPosition(U.crank[0],U.crank[1],U.crank[2]).premultiply(a),this.crank.setMatrixAt(0,this.m),this.signal(this.bikeFrame,se,0);for(let e of[this.bikeFrame,this.bikeWheels,this.crank])e.visible=!0,e.instanceMatrix.needsUpdate=!0,e.instanceColor.needsUpdate=!0;h&&(this.figure.group.position.copy(this.v.set(t,i,n)),this.figure.group.rotation.set(r,I,0,`YXZ`),L.kind=`ride`,L.phase=s+Math.PI)}let B=this.transitNear(e,t,n),ce=(e,t,n,r,i,a,o)=>{let s=e===this.tram?30:12.8,l=Math.sin(a),u=Math.cos(a),d=c.height(r+l*s*.35,i+u*s*.35),f=c.height(r-l*s*.35,i-u*s*.35);if(e.visible=!0,e.position.set(r,(d+f)/2+hu,i),e.rotation.set(-Math.atan2(d-f,s*.7),a,0,`YXZ`),t(n),o){let t=new z(-.85,e===this.tram?.32:.62,1.6).applyEuler(e.rotation);this.figure.group.position.set(r+t.x,e.position.y+t.y,i+t.z),this.figure.group.rotation.copy(e.rotation),L.kind=`sit`}};if(ae||oe){let t=k-te*1.6,n=A-ne*1.6;ce(ae?this.bus:this.tram,ae?this.busSign:this.tramSign,e.action,t,n,I,!0)}else if(B){let{pulling:e}=B,t=B.points;if(t.length>=2){let n=e>0,[r,i]=n?t[0]:t[t.length-1],[a,o]=n?t[1]:t[t.length-2],s=n?a-r:r-a,c=n?o-i:i-o,l=Math.hypot(s,c)||1;s/=l,c/=l;let u=Math.atan2(s,c),d=Math.abs(e),f=(n?-1:1)*70*d*d,p=Math.max(1.6,this.street(r,i)-1.8),m=r-c*p+s*4,h=i+s*p+c*4,g=n?this.stopFor(r,i,B.via):null;if(g){let e=Math.sin(g.face),t=Math.cos(g.face),n=this.street(g.x,g.z)+.9-p;m=g.x+e*n-s*2,h=g.z+t*n-c*2}let _=m+s*f,v=h+c*f,y=B.via===`bus`;ce(y?this.bus:this.tram,y?this.busSign:this.tramSign,B.label,_,v,u,!1),n&&d<.12&&(L.kind=`board`,L.speed=.8)}}let le=L.kind===`stand`||L.kind===`wait`;s&&(L.kind===`walk`||le&&!S)?L.hold=`umbrella`:L.kind===`stand`&&/coffee/i.test(e.action)&&(L.hold=`coffee`),this.figure.pose(L);let ue=h&&m!==`walk`&&m!==`bike`;this.state.position.copy(ue?this.v.set(k,P,A):this.figure.group.position),this.state.heading=I,this.state.riding=ue,this.state.moving=h,this.state.action=e.action}signal(e,t,n){let r=e.geometry.getAttribute(`signal`);r.array.fill(0);for(let i=0;i<e.count;i++)r.array[i*4]=t,r.array[i*4+1]=n;r.needsUpdate=!0}placeCar(e,t,n,r,i){this.m.compose(this.v.set(e,t,n),this.q,new z(1,1,1));let a=this.m.clone();this.car.setMatrixAt(0,a),this.carGlass.setMatrixAt(0,a),this.carGlass.instanceMatrix.needsUpdate=!0,this.carGlass.visible=!0,this.carModel.wheels.forEach((e,t)=>{this.m.makeRotationX(this.odo/e.r).scale(new z(e.w,e.r,e.r)).setPosition(e.x,e.r,e.z).premultiply(a),this.carWheels.setMatrixAt(t,this.m)}),this.signal(this.car,r,i);for(let e of[this.car,this.carWheels])e.visible=!0,e.instanceMatrix.needsUpdate=!0,e.instanceColor.needsUpdate=!0}dispose(){this.figure.dispose(),this.group.traverse(e=>{if(e instanceof Ne){e.geometry.dispose();let t=e.material;for(let e of Array.isArray(t)?t:[t])e.map?.dispose(),e.dispose()}})}},vu={box:new z(70,36,70),count:7e3,range:[2,6,24,34],stretch:1,alpha:.16},yu={box:new z(240,70,240),count:9e3,range:[22,34,95,120],stretch:2.2,alpha:.13},bu={lifeField:{value:null},lifeFieldBox:{value:new B},lifeLampColor:{value:new V(1,.84,.64)}},xu=class{ground;group=new D;layers=[];splashes;life;where;m=new ke;c=new V;fwd=new z;random;center={value:new z};light={value:1};constructor(e,t,n=vu.count){this.ground=e,this.group.name=`street-life:rain`;let r=99;this.random=()=>((r=Math.imul(r,1664525)+0x3c6ef35f|0)>>>0)/4294967296;for(let e of[{...vu,count:n},{...yu,count:Math.round(yu.count*n/vu.count)}]){let n=new Float32Array(e.count*6),r=new Float32Array(e.count*2),i=new Float32Array(e.count*2);for(let t=0;t<e.count;t++){let a=this.random()*e.box.x,o=this.random()*e.box.y,s=this.random()*e.box.z;n.set([a,o,s,a,o,s],t*6),r[t*2]=r[t*2+1]=this.random(),i[t*2+1]=1}let a=new Me;a.setAttribute(`position`,new Oe(n,3)),a.setAttribute(`tail`,new Oe(i,1)),a.setAttribute(`seed`,new Oe(r,1));let o=new I(a,new ie({uniforms:{center:this.center,size:{value:e.box},time:t.lifeTime,light:this.light,range:{value:new B(...e.range)},stretch:{value:e.stretch},alpha:{value:e.alpha},lifeLamp:t.lifeLamp,lifeField:t.lifeField??bu.lifeField,lifeFieldBox:t.lifeFieldBox??bu.lifeFieldBox,lifeLampColor:t.lifeLampColor??bu.lifeLampColor},transparent:!0,depthWrite:!1,vertexShader:`
          attribute float tail;
          attribute float seed;
          uniform vec3 center;
          uniform vec3 size;
          uniform float time;
          uniform float light;
          uniform vec4 range;
          uniform float stretch;
          uniform vec4 lifeLamp[8];
          uniform sampler2D lifeField;
          uniform vec4 lifeFieldBox;
          uniform vec3 lifeLampColor;
          varying float fade;
          varying vec3 lit;
          ${Ui}
          void main(){
            float speed = 8.5 + seed * 2.5;
            vec3 p = position;
            p.y = mod(p.y - time * speed, size.y);
            // wrap around the camera so the box follows it without popping
            vec3 base = center - size * 0.5;
            p.xz = base.xz + mod(p.xz - base.xz, size.xz);
            p.y += center.y - size.y * 0.45;
            vec3 drop = p;
            // streak length ~ motion blur over a 1/30 s exposure, slight wind slant
            p += tail * vec3(0.05, 0.32 + seed * 0.12, 0.02) * stretch;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float d = length(mv.xyz);
            fade = smoothstep(range.x, range.y, d) * (1.0 - smoothstep(range.z, range.w, d));
            vec3 V = normalize(cameraPosition - drop);
            lit = vec3(0.72, 0.78, 0.86) * light;
            for (int i = 0; i < 8; i++) {
              vec4 l = lifeLamp[i];
              if (l.w <= 0.) continue;
              vec3 L = l.xyz - drop;
              float d2 = max(dot(L, L), .3);
              L *= inversesqrt(d2);
              float ph = .12 + 1.6 * pow(max(dot(V, -L), 0.), 8.);
              lit += lifeLampColor * l.w * lifeLampI(L.y) * lifeLampWin(d2) / d2 * ph;
            }
            vec2 fu = (drop.xz - lifeFieldBox.xy) * lifeFieldBox.z;
            lit += textureLod(lifeField, clamp(fu, 0., 1.), 0.).rgb * lifeFieldBox.w * .14 * (1. - smoothstep(6., 16., drop.y - cameraPosition.y));
            gl_Position = projectionMatrix * mv;
          }`,fragmentShader:`
          uniform float alpha;
          varying float fade;
          varying vec3 lit;
          void main(){ gl_FragColor = vec4(lit, alpha * fade); }`}));o.frustumCulled=!1,o.renderOrder=5,this.layers.push(o),this.group.add(o)}let i=new De(.8,1,14).rotateX(-Math.PI/2);this.splashes=new R(i,new pe({color:0xffffff,transparent:!0,depthWrite:!1,...ra}),220),this.splashes.instanceColor=new _(new Float32Array(660),3),this.splashes.frustumCulled=!1,this.life=new Float32Array(220).map(()=>this.random()),this.where=new Float32Array(660),this.group.add(this.splashes)}update(e,t,n,r,i){if(this.group.visible=e,!e)return;let a=t.position;if(this.center.value.copy(a),this.light.value=.025+.875*r,i){this.splashes.count=0;return}let o=this.fwd;t.getWorldDirection(o);let s=this.splashes.instanceMatrix.count;for(let e=0;e<s;e++){if(this.life[e]+=n*2.6,this.life[e]>=1||this.where[e*3+1]===0){this.life[e]%=1;let t=2+this.random()*18,n=(this.random()-.5)*1.6,r=Math.atan2(o.x,o.z)+n,i=a.x+Math.sin(r)*t,s=a.z+Math.cos(r)*t;this.where[e*3]=i,this.where[e*3+1]=this.ground.height(i,s)+.09,this.where[e*3+2]=s}let t=this.life[e],i=.02+t*.09;this.m.makeScale(i,1,i).setPosition(this.where[e*3],this.where[e*3+1],this.where[e*3+2]),this.splashes.setMatrixAt(e,this.m),this.splashes.setColorAt(e,this.c.setScalar((1-t)*(1-t)*.1*(.35+.65*r)))}this.splashes.count=s,this.splashes.instanceMatrix.needsUpdate=!0,this.splashes.instanceColor.needsUpdate=!0}dispose(){for(let e of this.layers)e.geometry.dispose(),e.material.dispose();this.splashes.geometry.dispose(),this.splashes.material.dispose()}},Su=new WeakMap;function Cu(e){let{net:n,ground:r,compact:i}=e,a=zi(e.env),[o,s,c]=_n(n.offer.id,n.offer.center).lamp,l=.2126*o+.7152*s+.0722*c;a.lifeLampColor?.value.setRGB(o/l,s/l,c/l);let u=In(n,e.geo,e.world),d=0;for(let e of n.offer.id)d=d*31+e.charCodeAt(0)|0;let f=new Kn(u,{capacity:i?450:2200,seed:d}),p=e.world?.pack.pois??[],m=i?null:new qr(u,{capacity:900,seed:d^23505,pois:p,poiXY:p.map(e=>t(n.offer.center,e.p))});m&&(m.traffic={clear:(e,t)=>f.legClear(e,t),crossBusy:f.crossBusy});let h=i?null:new La(u,r,n,a,e.geo),g=new Cl(f,u,r,a,h?.parked??[],{compact:i,taxis:e.taxis??.05}),_=m?new Ul(m,r,a):null,v=new _u(u,r,a);v.stops=h?.stops??[];let y=i?null:new xu(r,a,7e3),b=new D;b.name=`street-life`,b.add(g.group,v.group),h&&b.add(h.group),_&&b.add(_.group),y&&b.add(y.group),e.scene.add(b);let x=e.scene.onBeforeRender,S={scape:h,u:a,renderer:null},C=function(...e){x.apply(this,e),S.renderer=e[0],h?.renderField(e[0])};h&&(e.scene.onBeforeRender=C);let w=[],T=[],E=[],O=new z,k=!1,A=0,j={ms:0,avgMs:0,vehicles:0,near:0,far:0,walkers:0,tiles:0,close:0,traffic:f,crowd:m,parts:{}},M=0,N=e=>{let t=performance.now();j.parts[e]=t-M,M=t},P={traveler:v.state,update(t){let n=performance.now(),r=e.reducedMotion,o=1-t.daylight;A+=(+!!t.wet-A)*Math.min(1,t.delta*.5),a.lifeTime.value=r?0:t.stamp,a.lifeNight.value=o,a.lifeWet.value=t.wet?Math.max(A,.6):A;let s=t.weekend,c=t.camera.position;f.demand=Yn(t.minute,s),f.wet=t.wet,f.night=o>.7,f.setFocus(t.target.x,t.target.z,Math.min(2600,Math.max(450,t.distance*.7))),f.setView(c.x,c.z,t.distance<1200?240:0),f.budget=i?450:t.distance<900?1600:850,k||=(f.fill(),!0),r||f.step(Math.min(t.delta,.1)),M=performance.now(),j.parts.traffic=M-n;let l=!!m&&t.distance<650;m&&(m.minute=t.minute,m.weekend=s,m.wet=t.wet,m.demand=l?Xn(t.minute,s):0,m.setFocus(t.target.x,t.target.z,Math.min(320,Math.max(170,t.distance*1.1))),m.setView(c.x,c.z,l?70:0),l&&m.count===0&&m.fill(),r&&l||m.step(Math.min(t.delta,.1))),_&&(_.group.visible=l,l&&_.update(t.delta,r,t.camera.position)),N(`crowd`),g.update({camera:t.camera,near:t.distance<900?230:0,night:o,wet:t.wet,stamp:t.stamp}),N(`fleet`);let u=!i&&o>.05&&t.distance<420;if(h&&u){O.set(t.target.x-c.x,0,t.target.z-c.z);let e=Math.min(14,O.length());O.normalize().multiplyScalar(e),h.nearestLamps(t.target.x+O.x,t.target.z+O.z,8,w,T)}else w.length=0,T.length=0;let d=t.distance<760?Math.min(720,Math.max(320,t.distance*1.6)):0;h&&(h.update(t.target.x,t.target.z,d,f.time,4),h.light(t.target.x,t.target.z,Math.min(d,640),o,t.minute,a.lifeWet.value,u?T:E)),N(`streets`),v.update(t.presence,t.routes,t.minute,t.delta,t.stamp,r,o,t.wet),v.group.visible=t.distance<900,N(`traveler`);let p=a.lifeLamp.value;for(let e=0;e<p.length;e++){let t=u?w[e]:void 0;t&&e<w.length?p[e].set(t[0],t[1],t[2],120*o):p[e].w=0}let b=v.beams,x=a.lifeBeam.value;for(let e=0;e<2;e++){let t=b.on&&u;if(x[e*2].w=t?90*o:0,!t)continue;let n=e?.62:-.62;x[e*2].set(b.x+b.dz*n,b.y,b.z-b.dx*n,90*o),O.set(b.dx,b.dy-.1,b.dz).normalize(),x[e*2+1].set(O.x,O.y,O.z,Math.cos(.42))}y?.update(t.wet&&t.distance<600,t.camera,t.delta,t.daylight,r),N(`rain`),j.ms=performance.now()-n,j.avgMs+=(j.ms-j.avgMs)*.05,j.vehicles=f.count,j.near=g.nearCount,j.far=g.farCount,j.close=g.closeCount,j.walkers=l?m?.count??0:0,j.tiles=h?.visibleTiles??0},dispose(){e.scene.remove(b),e.scene.onBeforeRender===C&&(e.scene.onBeforeRender=x),g.dispose(),h?.dispose(),_?.dispose(),v.dispose(),y?.dispose()}};return Su.set(P,j),Object.defineProperty(P,"stats",{value:j,enumerable:!1}),Object.defineProperty(P,"dev",{value:S,enumerable:!1}),P}var wu=new xe,Tu=new z,Eu=class extends se{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new m([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new m([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new T(t,6,1);return this.setAttribute(`instanceStart`,new w(n,3,0)),this.setAttribute(`instanceEnd`,new w(n,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new T(t,6,1);return this.setAttribute(`instanceColorStart`,new w(n,3,0)),this.setAttribute(`instanceColorEnd`,new w(n,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new le(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new xe);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),wu.setFromBufferAttribute(t),this.boundingBox.union(wu))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new L),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)Tu.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(Tu)),Tu.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(Tu));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}};l.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new E},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},d.line={uniforms:P.merge([l.common,l.fog,l.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = perspective ? normalize( mix( start.xyz, end.xyz, 0.5 ) ) : vec3( 0.0, 0.0, - 1.0 );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;

				// only shift the depth of vertices in front of the camera (#35137)
				if ( clip.w > 0.0 ) clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				float len;

				if ( isOrthographic ) {

					// View rays are parallel to the z axis so the distance reduces to camera-space XY
					vec2 lineDir = worldEnd.xy - worldStart.xy;
					float t = clamp( dot( worldPos.xy - worldStart.xy, lineDir ) / dot( lineDir, lineDir ), 0.0, 1.0 );
					len = length( worldStart.xy + lineDir * t - worldPos.xy );

				} else {

					// Find the closest points on the view ray and the line segment
					vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
					vec3 lineDir = worldEnd - worldStart;
					vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

					vec3 p1 = worldStart + lineDir * params.x;
					vec3 p2 = rayEnd * params.y;
					vec3 delta = p1 - p2;
					len = length( delta );

				}

				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var Du=class extends ie{constructor(e){super({type:`LineMaterial`,uniforms:P.clone(d.line.uniforms),vertexShader:d.line.vertexShader,fragmentShader:d.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},Ou=new B,ku=new z,Au=new z,ju=new B,Mu=new B,Nu=new B,Pu=new z,Fu=new ke,Iu=new ue,Lu=new z,Ru=new xe,zu=new L,Bu=new B,Vu,Hu;function Uu(e,t,n){return Bu.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),Bu.multiplyScalar(1/Bu.w),Bu.x=Hu/n.width,Bu.y=Hu/n.height,Bu.applyMatrix4(e.projectionMatrixInverse),Bu.multiplyScalar(1/Bu.w),Math.abs(Math.max(Bu.x,Bu.y))}function Wu(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){Iu.start.fromBufferAttribute(i,r),Iu.end.fromBufferAttribute(a,r),Iu.applyMatrix4(n);let o=new z,s=new z;Vu.distanceSqToSegment(Iu.start,Iu.end,s,o),s.distanceTo(o)<Hu*.5&&t.push({point:s,pointOnLine:o,distance:Vu.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,uv1:null})}}function Gu(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;Vu.at(1,Nu),Nu.w=1,Nu.applyMatrix4(t.matrixWorldInverse),Nu.applyMatrix4(r),Nu.multiplyScalar(1/Nu.w),Nu.x*=i.x/2,Nu.y*=i.y/2,Nu.z=0,Pu.copy(Nu),Fu.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(ju.fromBufferAttribute(s,t),Mu.fromBufferAttribute(c,t),ju.w=1,Mu.w=1,ju.applyMatrix4(Fu),Mu.applyMatrix4(Fu),ju.z>u&&Mu.z>u)continue;if(ju.z>u){let e=ju.z-Mu.z,t=(ju.z-u)/e;ju.lerp(Mu,t)}else if(Mu.z>u){let e=Mu.z-ju.z,t=(Mu.z-u)/e;Mu.lerp(ju,t)}ju.applyMatrix4(r),Mu.applyMatrix4(r),ju.multiplyScalar(1/ju.w),Mu.multiplyScalar(1/Mu.w),ju.x*=i.x/2,ju.y*=i.y/2,Mu.x*=i.x/2,Mu.y*=i.y/2,Iu.start.copy(ju),Iu.start.z=0,Iu.end.copy(Mu),Iu.end.z=0;let o=Iu.closestPointToPointParameter(Pu,!0);Iu.at(o,Lu);let l=Se.lerp(ju.z,Mu.z,o),d=l>=-1&&l<=1,f=Pu.distanceTo(Lu)<Hu*.5;if(d&&f){Iu.start.fromBufferAttribute(s,t),Iu.end.fromBufferAttribute(c,t),Iu.start.applyMatrix4(a),Iu.end.applyMatrix4(a);let r=new z,i=new z;Vu.distanceSqToSegment(Iu.start,Iu.end,i,r),n.push({point:i,pointOnLine:r,distance:Vu.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,uv1:null})}}}var Ku=class extends Ne{constructor(e=new Eu,t=new Du({color:Math.random()*0xffffff})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)ku.fromBufferAttribute(t,e),Au.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+ku.distanceTo(Au);let i=new T(r,2,1);return e.setAttribute(`instanceDistanceStart`,new w(i,1,0)),e.setAttribute(`instanceDistanceEnd`,new w(i,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;Vu=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;Hu=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),zu.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?Hu*.5:Uu(r,Math.max(r.near,zu.distanceToPoint(Vu.origin)),s.resolution),zu.radius+=c,Vu.intersectsSphere(zu)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),Ru.copy(o.boundingBox).applyMatrix4(a);let l;l=n?Hu*.5:Uu(r,Math.max(r.near,Ru.distanceToPoint(Vu.origin)),s.resolution),Ru.expandByScalar(l),Vu.intersectsBox(Ru)!==!1&&(n?Wu(this,t):Gu(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(Ou),this.material.uniforms.resolution.value.set(Ou.z,Ou.w))}},qu=class extends Eu{constructor(){super(),this.isLineGeometry=!0,this.type=`LineGeometry`}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setPositions(n),this}setColors(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setColors(n),this}setFromPoints(e){let t=e.length-1,n=new Float32Array(6*t);for(let r=0;r<t;r++)n[6*r]=e[r].x,n[6*r+1]=e[r].y,n[6*r+2]=e[r].z||0,n[6*r+3]=e[r+1].x,n[6*r+4]=e[r+1].y,n[6*r+5]=e[r+1].z||0;return super.setPositions(n),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}},Ju=class extends Ku{constructor(e=new qu,t=new Du({color:Math.random()*0xffffff})){super(e,t),this.isLine2=!0,this.type=`Line2`}},Yu={walk:0xf2f6f7,bike:8188072,car:0xffb54d,bus:0xff86c2,rail:1094090};function Xu(e,t,n,r=22){let i=[];return e.forEach(([a,o],s)=>{if(s){let[c,l]=e[s-1],u=Math.ceil(Math.hypot(a-c,o-l)/r);for(let e=1;e<u;e++){let r=e/u,s=c+(a-c)*r,d=l+(o-l)*r;i.push(s,t.height(s,d)+n,d)}}i.push(a,t.height(a,o)+n,o)}),i}var Zu=(e,t)=>Math.imul(e^t,16777619)>>>0,Qu=e=>{let t=0x811c9dc5;for(let n of e){for(let e=0;e<n.via.length;e++)t=Zu(t,n.via.charCodeAt(e));t=Zu(Zu(Zu(t,n.active?1:2),Math.round(n.path.meters)),n.path.points.length)}return t},$u={walk:{dash:2.6,gap:5.4,width:.85},bike:{dash:9,gap:5,width:.9},bus:{dash:26,gap:6,width:1},car:{dash:0,gap:0,width:1.05},rail:{dash:0,gap:0,width:1.3,track:!0}},ed=900,td=class{ground;compact;group=new D;signature=-1;flows=[];dashed=[];faint=[];casings=[];walks=[];halos=[];white=new V(1,1,1);active=[];constructor(e,t){this.ground=e,this.compact=t,this.group.name=`trajectories`}update(e,t,n){let r=Zu(Qu(e),n===void 0?0x7fffffff:n);for(let e of this.flows)e.dashOffset-=t*34;if(r===this.signature)return!1;this.signature=r,s(this.group),this.group.clear(),this.flows=[],this.dashed=[],this.faint=[],this.casings=[],this.walks=[],this.halos=[],this.active=[];let i=this.compact?.72:1,a=(e,t,n,r,a,o=0,s=0,c=!1)=>{let l=new qu().setPositions(e),u=new Du({color:t,linewidth:n*i,transparent:!0,opacity:r,depthWrite:!1,depthTest:!1,dashed:o>0,dashSize:o||1,gapSize:s||1}),d=new Ju(l,u);return o>0&&(d.computeLineDistances(),this.dashed.push(u),c&&this.flows.push(u)),d.renderOrder=a,d.frustumCulled=!1,this.group.add(d),u};for(let t of e){if(t.active||t.path.points.length<2)continue;let e=$u[t.via]??$u.car,r=Xu(t.path.points,this.ground,.6),i=n??Yu[t.via]??0xffffff;this.casings.push(a(r,201759,4.4*e.width,.3,59)),t.via===`walk`&&this.halos.push(a(r,new V(i).lerp(this.white,.55).getHex(),2.4*e.width+4,0,59));let o=a(r,i,2.4*e.width,.55,60,e.dash,e.gap);this.faint.push(o),t.via===`walk`&&this.walks.push({m:o,base:o.color.clone()})}for(let t of e){if(!t.active||t.path.points.length<2)continue;let e=Xu(t.path.points,this.ground,.6),r=$u[t.via]??$u.car;this.active.push(...t.path.points);let i=n??Yu[t.via]??0xffffff;a(e,201759,8.4*r.width,.62,70),t.via===`walk`&&this.halos.push(a(e,new V(i).lerp(this.white,.55).getHex(),5*r.width+5,0,70));let o=a(e,i,5*r.width,1,71,r.dash,r.gap);t.via===`walk`&&this.walks.push({m:o,base:o.color.clone()}),r.track&&a(e,201759,1.6,.85,71),a(e,0xffffff,2.2,.85,72,9,31,!0)}return!0}frame(e,t=0){let n=ed/Math.max(40,e);for(let e of this.dashed)e.dashScale=n;for(let e of this.faint)e.opacity=.55+.25*t;for(let e of this.casings)e.opacity=.3*(1-.6*t);for(let e of this.walks)e.m.color.copy(e.base).lerp(this.white,.4*t);for(let e of this.halos)e.opacity=.22*t}dispose(){s(this.group)}};function nd(e,t,n,r=224){let i=Math.min(e.length,t.length);if(!i||!(n>0))return null;let a=1/0,o=1/0,s=-1/0,c=-1/0;for(let t=0;t<i;t++){let[n,r]=e[t];a=Math.min(a,n),o=Math.min(o,r),s=Math.max(s,n),c=Math.max(c,r)}let l=Math.max(1,(s-a)*(c-o)),u=Math.max(25,Math.sqrt(l/i)),d=Math.max(u*1.1,Math.max(s-a,c-o)/90),f=d*3;a-=f,o-=f,s+=f,c+=f;let m=Math.max(s-a,c-o),h=m/r,_=new Float32Array(r*r),v=new Float32Array(r*r),y=Math.ceil(d*2.5/h),b=1/(2*(d/h)**2);for(let n=0;n<i;n++){let i=t[n];if(!Number.isFinite(i))continue;let s=(e[n][0]-a)/h,c=(e[n][1]-o)/h,l=Math.floor(s),u=Math.floor(c);for(let e=Math.max(0,u-y);e<=Math.min(r-1,u+y);e++)for(let t=Math.max(0,l-y);t<=Math.min(r-1,l+y);t++){let n=Math.exp(-((t+.5-s)**2+(e+.5-c)**2)*b);_[e*r+t]+=n*i,v[e*r+t]+=n}}let x=new Uint8Array(r*r*4);for(let e=0;e<r*r;e++){let t=v[e],r=t>1e-6?_[e]/t:2*n;x[e*4]=Math.round(Math.min(1,Math.max(0,r/(2*n)))*255),x[e*4+1]=Math.round(Math.min(1,t/.35)*255),x[e*4+3]=255}let S=new Re(x,r,r,g,ee);return S.magFilter=S.minFilter=p,S.wrapS=S.wrapT=me,S.needsUpdate=!0,{texture:S,box:new B(a,o,m,m),limit:n,minutes:n}}var rd=`
attribute float score;
attribute float chosen;
uniform float scale;
uniform sampler2D depthTex;
varying float vScore;
varying float vChosen;
varying float vHidden;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;
  vec3 ndc=gl_Position.xyz/gl_Position.w;
  float scene=texture2D(depthTex,ndc.xy*.5+.5).r;
  // behind a building: still drawn, but recessive
  vHidden=step(scene+.00002,ndc.z*.5+.5)*step(scene,.99999);
  vScore=score;
  vChosen=chosen;
  float near=clamp(900./max(-p.z,1.),.75,1.6);
  gl_PointSize=scale*(chosen>.5?34.:mix(17.,23.,score))*near;
}`,id=`
uniform float night;
varying float vScore;
varying float vChosen;
varying float vHidden;
void main(){
  vec2 q=gl_PointCoord-.5;
  float r=length(q)*2.;
  if(r>1.)discard;
  float aa=fwidth(r)*1.2;
  vec3 low=vec3(.62,.66,.7),high=vec3(.31,.93,.78);
  vec3 fill=vChosen>.5?vec3(1.):mix(low,high,smoothstep(0.,1.,vScore));
  float core=1.-smoothstep(.58-aa,.58+aa,r);
  float ring=smoothstep(.62-aa,.62+aa,r)*(1.-smoothstep(.86-aa,.86+aa,r));
  float halo=(1.-smoothstep(.86,1.,r))*(1.-ring)*(1.-core);
  // the selected home is ringed in the interface's accent (#10b1ca, display-referred like the rest of the overlay)
  vec3 ringC=vChosen>.5?vec3(.063,.694,.792):vec3(.04,.08,.11);
  vec3 c=fill*core+ringC*ring+vec3(.02,.05,.07)*halo;
  float a=max(core,ring)+halo*.45;
  a*=mix(1.,.42,vHidden);
  gl_FragColor=vec4(c,a);
}`,ad=`
varying float vH;
void main(){
  vH=uv.y;
  vec4 base=modelViewMatrix*vec4(0.,position.y,0.,1.);
  // billboard about the vertical axis: width in metres grows with distance so it stays a few pixels wide
  float w=max(2.6,-base.z*.0042);
  base.x+=position.x*w;
  gl_Position=projectionMatrix*base;
}`,od=`
uniform float night;
varying float vH;
void main(){
  float a=pow(1.-vH,1.3)*mix(.9,1.,night);
  gl_FragColor=vec4(vec3(.063,.694,.792)*1.25*a,a);
}`,sd=class{ground;compact;group=new D;signature=``;material;beamMaterial;points=null;beam;xy=[];selected=-1;constructor(e,t){this.ground=e,this.compact=t,this.group.name=`pins`,this.material=new ie({uniforms:{scale:{value:t?.8:1},depthTex:{value:null},night:{value:0}},vertexShader:rd,fragmentShader:id,transparent:!0,depthTest:!1,depthWrite:!1}),this.beamMaterial=new ie({uniforms:{night:{value:0}},vertexShader:ad,fragmentShader:od,transparent:!0,depthTest:!1,depthWrite:!1,blending:2});let n=new ae(1,1).translate(0,.5,0).scale(1,160,1);this.beam=new Ne(n,this.beamMaterial),this.beam.frustumCulled=!1,this.beam.renderOrder=64,this.beam.visible=!1,this.group.add(this.beam)}update(e){let t=e?e.id+`:`+e.points.length+`:`+(e.selected??-1)+`:`+(e.scores?.join(`,`)??``)+`:`+(e.points[0]?.join(`,`)??``):``;if(t===this.signature||(this.signature=t,this.points&&=(this.group.remove(this.points),this.points.geometry.dispose(),null),this.beam.visible=!1,this.xy=e?.points??[],this.selected=e?.selected??-1,!e||!e.points.length))return;let n=e.points.length,r=new Float32Array(n*3),i=new Float32Array(n),a=new Float32Array(n),o=Math.max(1e-9,...e.scores??[1]),s=o>1?o:1;e.points.forEach(([t,n],o)=>{r.set([t,this.ground.height(t,n)+3,n],o*3),i[o]=e.scores?Math.max(0,(e.scores[o]??0)/s):.6,a[o]=+(o===e.selected)});let c=new Me,l=[...Array(n).keys()].sort((e,t)=>a[e]-a[t]||i[e]-i[t]);c.setAttribute(`position`,new Oe(Float32Array.from(l.flatMap(e=>[r[e*3],r[e*3+1],r[e*3+2]])),3)),c.setAttribute(`score`,new Oe(Float32Array.from(l.map(e=>i[e])),1)),c.setAttribute(`chosen`,new Oe(Float32Array.from(l.map(e=>a[e])),1)),this.points=new y(c,this.material),this.points.frustumCulled=!1,this.points.renderOrder=66,this.group.add(this.points);let u=e.selected;if(u!==void 0&&u>=0&&u<n){let[t,n]=e.points[u];this.beam.position.set(t,this.ground.height(t,n),n),this.beam.scale.set(1,this.compact?.7:1,1),this.beam.visible=!0}}frame(e,t){this.material.uniforms.depthTex.value=e,this.material.uniforms.night.value=t,this.beamMaterial.uniforms.night.value=t}dispose(){this.points?.geometry.dispose(),this.material.dispose(),this.beamMaterial.dispose(),this.beam.geometry.dispose()}},cd=`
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
`,ld=e=>{let t=new Re(new Uint8Array(e),1,1,g);return t.needsUpdate=!0,t};function ud(e,t,n){let r=e?.ortho??null,i=r?.levels.map(e=>e.span)??[5700,22800,8e4];t.orthoOn??={value:0},t.orthoMap0??={value:ld([0,0,0,255])},t.orthoMap1??={value:ld([0,0,0,255])},t.orthoMap2??={value:ld([0,0,0,255])},t.orthoMask??={value:ld([255,255,255,255])},t.orthoSpan??={value:new z(i[0],i[1]??i[0]*4,i[2]??i[0]*14)},t.orthoFade??={value:new z},t.orthoMean??={value:new z(.05,.055,.045)},t.orthoHoles??={value:new z(0,0,0)},t.orthoGain??={value:1};let a=[t.orthoMap0.value,t.orthoMap1.value,t.orthoMap2.value,t.orthoMask.value],o={dispose:C};if(!r||r.levels.length!==3||typeof createImageBitmap!=`function`)return o;t.orthoOn.value=1,t.orthoHoles.value.set(...r.levels.map(e=>r.mask&&e.coverage<.9995?1:0));let s=!0,c=t.orthoFade.value,l=[1/0,1/0,1/0],u=0,d=()=>{if(u=0,!s)return;let e=performance.now(),t=!1;for(let n=0;n<3;n++){let r=Math.min(1,Math.max(0,(e-l[n])/800));c.setComponent(n,r*r*(3-2*r)),l[n]!==1/0&&r<1&&(t=!0)}t&&(u=requestAnimationFrame(d))},f=new Map,m=e=>{let t=f.get(e);return t||(t=fetch(`/odyssey/geo/`+e).then(t=>t.ok?t.blob():Promise.reject(Error(e))),t.catch(()=>{}),f.set(e,t)),t};for(let e of[r.mask,r.levels[2].file,r.levels[1].file,r.levels[0].file])e&&m(e);let h=async(e,t)=>{let n=await m(e),r={imageOrientation:`none`,premultiplyAlpha:`none`,colorSpaceConversion:`none`};t&&Object.assign(r,{resizeWidth:t,resizeHeight:t,resizeQuality:`high`});let i=await createImageBitmap(n,r);return s?i:(i.close(),null)},_=pd(t),v=e=>new Promise(t=>{let r=e.width,i=e.height,o=new Re(null,r,i,g,ee);o.source.dataReady=!1,o.colorSpace=Be,o.flipY=!1,o.wrapS=o.wrapT=me,o.magFilter=p,o.minFilter=ge,o.generateMipmaps=!0,o.mipmapsAutoUpdate=!1,o.anisotropy=n?4:8,o.needsUpdate=!0,a.push(o);let c=new x(e),l=Math.max(64,Math.floor((2<<20)/r)),u=0;_.push(n=>{if(!s)return e.close(),!0;u===0&&n.initTexture(o);let a=Math.min(l,i-u);return o.mipmapsAutoUpdate=u+a>=i,n.copyTextureToTexture(c,o,new je(new E(0,u),new E(r,u+a)),new E(0,u)),u+=a,u<i?!1:(e.close(),t(o),!0)})}),y=async e=>{let i=r.levels[e],a=await h(i.file,n?i.size/2:0);if(!a)return;e===2&&dd(a,t);let o=await v(a);s&&(t[`orthoMap`+e].value=o,l[e]=performance.now()+50,u||=requestAnimationFrame(d))},b=r.mask?h(r.mask,0).then(e=>{if(!e)return;let n=new x(e);n.flipY=!1,n.wrapS=n.wrapT=me,n.minFilter=n.magFilter=p,n.generateMipmaps=!1,n.needsUpdate=!0,n.onUpdate=()=>{e.close(),n.onUpdate=null},a.push(n),t.orthoMask.value=n}).catch(()=>{}):Promise.resolve(),S=e=>t.orthoHoles.value.getComponent(e)>.5?b:Promise.resolve();Promise.allSettled([S(2).then(()=>y(2)),S(1).then(()=>y(1))]).then(()=>S(0).then(()=>y(0)).catch(()=>{}));function C(){s=!1,u&&cancelAnimationFrame(u),t.orthoOn.value=0,c.set(0,0,0);for(let e of a)e.dispose()}return o}function dd(e,t){try{let n=new OffscreenCanvas(32,32).getContext(`2d`);n.drawImage(e,0,0,32,32);let r=n.getImageData(0,0,32,32).data,i=e=>{let t=e/255;return t<=.04045?t/12.92:((t+.055)/1.055)**2.4},a=0,o=0,s=0,c=0;for(let e=0;e<r.length;e+=4).3*r[e]+.59*r[e+1]+.11*r[e+2]<45&&r[e+2]>=r[e]||(a+=i(r[e]),o+=i(r[e+1]),s+=i(r[e+2]),c++);if(!c)return;t.orthoMean.value.set(a/c,o/c,s/c);let l=(.2126*a+.7152*o+.0722*s)/c;t.orthoGain&&(t.orthoGain.value=Math.min(1,Math.max(.62,(.12/Math.max(l,.001))**.7)))}catch{}}var fd=new WeakMap,pd=e=>{let t=fd.get(e);return t||fd.set(e,t=[]),t};function md(e){let t=new pe({colorWrite:!1,depthWrite:!1,depthTest:!1});Object.defineProperty(t,"uniforms",{get:()=>({a:e.orthoMap0,b:e.orthoMap1,c:e.orthoMap2,d:e.orthoMask})});let n=new Ne(new Me,t);n.frustumCulled=!1,n.name=`imagery`;let r=-1;return n.onBeforeRender=t=>{let n=fd.get(e);if(!n?.length)return;let i=performance.now();i-r<8||(r=i,n[0](t)&&n.shift())},n}var hd=e=>{let t=new V(e);return[t.r,t.g,t.b]},gd=e=>e.map(hd);function _d(e){let t=Math.imul(e>>>0,747796405)+0xac564b05>>>0,n=Math.imul((t>>>(t>>>28)+4^t)>>>0,277803737)>>>0;return(n>>>22^n)>>>0}var vd=e=>_d(e)/4294967296;function yd(e,t,n){let r=_d(e*131+t*17+n>>>0)%100;return r<46?0:r<72?1:r<86?2:3}var bd=gd([0x9a4a35,9060400,0xa45238,8272428,0xab5a40,9652791]),xd=gd([7227446,8082495,6241840,6964275]),Sd=gd([0xb89a6e,0xa88a62,0xc4a77d,0x9f8360]),Cd=gd([4074020,4861992,3483168]),wd=gd([0xd8d4cc,0xb9b6ae,2894894,7173232]),Td=gd([0xcfc8bb,0xd9d2c4,0xc2bba9]),Ed=gd([0xc9bea5,0xbfb49a,0xd4cbb4,0xb3a68a,0xcfc4ac]),Dd=gd([9276038,0x9e8a80,8084046,7236713]),Od=gd([7031354,5914161,7689023]),kd=gd([0xdcd2bd,0xcdbfa6,0xb9a58a]),Ad=gd([0xa7a59f,0xb9b6ae,9407880,0xc4c0b6,0x9a968d,0xaea89c]),jd=gd([0xd2c2a4,0xc8b48f,0xe0d6c2,0xcdb99a,0xbfa27c]),Md=gd([0xe9e4da,0xd9cfc0,0xc8d3d6,0xe3d2b4,0xd8b9a8,0xc9cfb2,0xe6e1d3]),Nd=gd([0xb8b6b0,0xc9c6bd,0x9fa09c]),Pd=gd([6122078,4938342,8025190,4015175,0xc9c4b8,9321262,0xa39a7d,7035723,0xe0ddd2]),Fd=gd([0xe2d5b8,0xc5d1d3,0xd9b8b0,0xb9c4a6,0xe8e2d4,0x9fb3c2,0xd8c48f]),Id=gd([7303797,0xa3a5a6,3948354,9145999,5922657,0xc2c3c1]),Ld=gd([9063215,5206640,0xc49b3d,9135428,3095370,0xb5512f]),Rd=gd([0xe8e5dc,0xf1eee6,0xdcd8cc]),zd=gd([0xc9c0aa,0xb7ad97,0xd6cdb8]),Bd=[{tint:9214364,refl:.13},{tint:6261395,refl:.19},{tint:4153216,refl:.32},{tint:4223066,refl:.3},{tint:9071678,refl:.34},{tint:3027510,refl:.18},{tint:0x9aa4ad,refl:.42},{tint:7178134,refl:.16}],Vd={glass:[3,3,1,1,0,1,1,2],brick:[[bd,4],[xd,2],[Sd,1.5],[wd,.8],[Cd,.6]],house:e=>e<.75?4:e<.9?1:5,midConcrete:e=>e<.6?2:e<.8?6:5,midGlass:e=>e<.6?0:6,shops:.6,life:1,stone:[Ed,Ed,Dd,kd]},Hd={seattle:{glass:[3,5,1,.5,0,1,1,3],brick:[[bd,4],[xd,3],[Sd,1.2],[wd,.6]],house:e=>e<.86?4:e<.95?1:5,midConcrete:(e,t)=>t<30&&e<.5?6:e<.85?2:5,midGlass:e=>e<.45?0:6,shops:.55},dallas:{glass:[1,1,5,3,3,1,3,1],brick:[[bd,5],[xd,1],[Sd,2],[wd,1]],house:e=>e<.55?1:e<.85?4:5,midConcrete:(e,t)=>t<22&&e<.4?5:e<.85?2:6,midGlass:e=>e<.75?0:6,shops:.45,stone:[Dd,Dd,Ed,kd]},nyc:{glass:[2,2,1,.5,.5,3,1,2],brick:[[bd,4],[xd,3],[Sd,1.5],[Td,1.5],[Cd,1],[wd,.4]],house:e=>e<.8?1:3,midConcrete:e=>e<.55?2:e<.85?1:6,midGlass:e=>e<.75?0:6,shops:.82,life:1.45,stone:[Ed,Ed,Od,Dd,kd]},chicago:{glass:[2,1,1,.5,.5,4,1,1],brick:[[Sd,3],[bd,3],[xd,2.5],[Cd,1]],house:e=>e<.55?1:4,shops:.65,life:1.2,stone:[kd,Ed,Ed,Dd]},sf:{glass:[3,2,1,.5,.5,1,1,2],house:e=>e<.55?5:4,midConcrete:e=>e<.45?5:e<.85?2:6,shops:.65}};function Ud(e,t,n){let r={...Vd,...Hd[n]??{}},i=0,a=()=>vd(t*97+i++*7919+13>>>0),o=e=>e[Math.floor(a()*e.length)%e.length],s=e=>{let t=e.reduce((e,t)=>e+t,0),n=a()*t;for(let t=0;t<e.length;t++)if((n-=e[t])<=0)return t;return e.length-1},c=(e,t=.08)=>{let n=1-t+a()*t*2;return[e[0]*n*(.97+a()*.06),e[1]*n*(.97+a()*.06),e[2]*n*(.97+a()*.06)]},l=e.h,u=e.type,d;d=u===0?l>36?0:r.midGlass(a(),l):u===1?1:u===3?3:u===2?r.midConcrete(a(),l):l<=12?r.house(a()):r.midConcrete(a(),l),u===4&&d===3&&l>14&&(d=1);let f=()=>{let e=r.brick[s(r.brick.map(e=>e[1]))][0];return c(o(e),.1)},p={cls:d,ground:0,G:0,bay:5,datum:Math.max(0,(e.datum??e.base+.4)-e.base),wall:[.3,.3,.3],trim:hd(0xbdb6a6),glass:hd(9214364),reflect:.05,dirt:.3,floorH:3.3,colW:2.5,wf:.5,hf:.55,depth:.18,mullion:0,occupancy:r.life,crown:.6,frame:0},m=Bd[s(r.glass)];p.glass=hd(m.tint),p.reflect=m.refl;let h=e=>p.occupancy=(a()<e?10:0)+r.life;switch(d){case 0:{let e=l<160&&a()<.35;p.wall=hd(o([0xa8abad,2827809,1579290,8356998,0xb6a98f,4869971])),p.frame=0,p.floorH=e?3.1+a()*.2:3.85+a()*.35,p.colW=1.35+a()*.45,p.wf=1,p.hf=e?.84+a()*.06:.6+a()*.14,p.depth=.03,p.mullion=a()<.25?2:+(a()<.5),p.dirt=.05+a()*.15,p.crown=.35+a()*.5,p.trim=c(p.wall,.05),h(e?0:.95),e&&(p.glass=hd(o([9214364,6261395,7178134])),p.reflect=.12);break}case 1:{p.wall=f(),p.trim=a()<.65?c(o(zd),.05):c(p.wall,.15);let t=l<30&&e.area>1400&&a()<.5;p.floorH=t?4+a()*.6:3.05+a()*.35,p.colW=t?3.2+a()*1:2.1+a()*.8,p.wf=t?.62+a()*.12:.4+a()*.12,p.hf=t?.62:.52+a()*.08,p.depth=.17+a()*.1,p.mullion=t?4:a()<.55?3:1,p.frame=t?1:a()<.6?2:a()<.5?1:3,p.dirt=.4+a()*.5,p.crown=a()<.6?.9+a()*.5:.35,h(t?.7:.15);break}case 3:p.wall=c(o(o(r.stone??Vd.stone)),.06),p.trim=c(p.wall,.06),p.floorH=3.5+a()*.4,p.colW=2.1+a()*.7,p.wf=.44+a()*.1,p.hf=.55+a()*.07,p.depth=.24+a()*.1,p.mullion=a()<.6?3:1,p.frame=a()<.5?1:a()<.5?2:3,p.dirt=.35+a()*.5,p.crown=1.3+a()*.7,h(l>30?.7:.3);break;case 2:{p.wall=c(o(Ad),.05),p.trim=c(p.wall,.08);let e=a()<.2;p.floorH=3.35+a()*.45,p.colW=1.6+a()*1.5,p.wf=e?.55:.58+a()*.25,p.hf=.45+a()*.14,p.depth=e?.42:.14+a()*.14,p.mullion=+(a()<.5),p.frame=a()<.6?0:1,p.dirt=.35+a()*.5,p.crown=.5+a()*.4,h(.55);break}case 5:p.wall=c(o(n===`dallas`?jd:n===`sf`?Md:a()<.5?Nd:jd),.05),p.trim=a()<.5?c(o(Rd),.03):c(p.wall,.12),p.floorH=3+a()*.3,p.colW=2.4+a()*1,p.wf=.36+a()*.14,p.hf=.45+a()*.1,p.depth=.1+a()*.06,p.mullion=a()<.5?1:3,p.frame=a()<.5?2:0,p.dirt=.2+a()*.4,p.crown=.45+a()*.3,h(.25);break;case 6:p.wall=c(o(Id),.04),p.trim=a()<.6?c(o(Ld),.05):c(o(Id),.04),p.floorH=3.05+a()*.2,p.colW=1.25+a()*.3,p.wf=.75,p.hf=.55+a()*.1,p.depth=.1,p.mullion=1,p.frame=+(a()<.7),p.dirt=.08+a()*.2,p.crown=.4,h(.3);break;default:p.wall=c(o(n===`sf`?Fd:Pd),.05),p.trim=a()<.75?c(o(Rd),.03):c(p.wall,.3),p.floorH=2.85+a()*.2,p.colW=2.6+a()*1,p.wf=.3+a()*.1,p.hf=.48+a()*.06,p.depth=.07,p.mullion=3,p.frame=2,p.dirt=.2+a()*.3,p.crown=0,h(0)}let g=d!==4&&l>9;return g&&l>45&&(d===0||d===2||d===3)&&a()<.8?(p.ground=2,p.G=Math.min(9,5.6+a()*2.6)):g&&l<70&&a()<(d===1||d===3?r.shops:d===4?0:r.shops*.8)?(p.ground=1,p.G=4.3+a()*.9):g&&l>7&&(p.ground=3),d===5&&l<=9&&e.area>260&&a()<.7&&(p.ground=1,p.G=Math.min(l-.6,4.4+a()*.6)),p.ground===1?p.bay=Math.round((4.6+a()*2.2)*16)/16:p.ground===2&&(p.bay=Math.round((6+a()*3)*16)/16),p.G>0&&l-p.datum<p.G+1.2&&(p.G=Math.max(0,l-p.datum-p.crown-.4)),p}function Wd(e,t){let n=Math.max(1,Math.ceil(e.length/512)),r=3072,i=new Float32Array(r*n*4);e.forEach((e,n)=>{let a=(Math.floor(n/512)*r+n%512*6)*4;i.set([t[n],e.datum,e.G,e.cls+16*e.ground,...e.wall,e.dirt,e.floorH,e.colW,e.wf,e.hf,...e.glass,e.reflect,...e.trim,e.bay,e.depth,e.mullion+8*e.frame,e.occupancy,e.crown],a)});let a=new Re(i,r,n,g,Ce);return a.minFilter=a.magFilter=be,a.generateMipmaps=!1,a.needsUpdate=!0,a}var Gd=[[`.#.`,`#.#`,`###`,`#.#`,`#.#`],[`##.`,`#.#`,`##.`,`#.#`,`##.`],[`.##`,`#..`,`#..`,`#..`,`.##`],[`##.`,`#.#`,`#.#`,`#.#`,`##.`],[`###`,`#..`,`##.`,`#..`,`###`],[`###`,`#..`,`##.`,`#..`,`#..`],[`#.#`,`#.#`,`###`,`#.#`,`#.#`],[`###`,`.#.`,`.#.`,`.#.`,`###`],[`#.#`,`#.#`,`##.`,`#.#`,`#.#`],[`#..`,`#..`,`#..`,`#..`,`###`],[`#.#`,`###`,`###`,`#.#`,`#.#`],[`##.`,`#.#`,`#.#`,`#.#`,`#.#`],[`###`,`#.#`,`#.#`,`#.#`,`###`],[`##.`,`#.#`,`##.`,`#..`,`#..`],[`##.`,`#.#`,`##.`,`#.#`,`#.#`],[`.##`,`#..`,`.#.`,`..#`,`##.`],[`###`,`.#.`,`.#.`,`.#.`,`.#.`],[`#.#`,`#.#`,`#.#`,`#.#`,`###`],[`#.#`,`#.#`,`.#.`,`.#.`,`.#.`]].map(e=>{let t=e.join(``),n=0;for(let e=0;e<15;e++)t[e]===`#`&&(n|=1<<e);return n+`u`}),Kd=`
attribute vec4 seg;
attribute float ident;
uniform highp sampler2D fcData;
flat varying vec4 vB0;
flat varying vec4 vB1;
flat varying vec4 vB2;
flat varying vec4 vB3;
flat varying vec4 vB4;
flat varying vec4 vB5;
flat varying vec4 vSeg;
flat varying float vIdent;
varying vec2 vFacade;
`,qd=`
{
  int id=int(ident+.5)/64;
  ivec2 c=ivec2((id-(id/512)*512)*6,id/512);
  vB0=texelFetch(fcData,c,0);
  vB1=texelFetch(fcData,c+ivec2(1,0),0);
  vB2=texelFetch(fcData,c+ivec2(2,0),0);
  vB3=texelFetch(fcData,c+ivec2(3,0),0);
  vB4=texelFetch(fcData,c+ivec2(4,0),0);
  vB5=texelFetch(fcData,c+ivec2(5,0),0);
  vSeg=seg;
  vIdent=ident;
  vFacade=uv;
}
`,Jd=`
flat varying vec4 vB0;
flat varying vec4 vB1;
flat varying vec4 vB2;
flat varying vec4 vB3;
flat varying vec4 vB4;
flat varying vec4 vB5;
flat varying vec4 vSeg;
flat varying float vIdent;
varying vec2 vFacade;
uniform float evening;
uniform float night;
uniform float daylight;
uniform float wet;
uniform float minute;
uniform vec3 skyIrr;
uniform vec3 street;
uniform vec3 focus;
uniform float clearance;
${cd}
vec3 fcN;
vec3 fcF0;
vec3 fcGlow;
float fcGlass;
float fcMirror;
float fcSun;
float fcAO;
float fcSpecAO;
float fcRough;
float fcMetal;
float fcH;
float fcBumpK;
// screen derivatives of the facade coordinates and of the world position, taken once at the top of the program in
// uniform control flow (before any branch or the cut's discard); noise inside branches samples with them explicitly
vec2 fcDx;
vec2 fcDy;
vec3 fcSx;
vec3 fcSy;
float fcVn(vec2 q,vec2 k){return textureGrad(noiseMap,q*(1./64.),fcDx*k*(1./64.),fcDy*k*(1./64.)).r;}
float fcVw(vec2 q,float k){return textureGrad(noiseMap,q*(1./64.),fcSx.xz*(k/64.),fcSy.xz*(k/64.)).r;}
uint fcHash(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float fcRand(uint v){return float(fcHash(v))*2.3283064e-10;}
float fcNoise(vec2 p){return textureLod(noiseMap,p*(1./64.),0.).r;}
float fcIn(vec2 p,vec2 lo,vec2 hi){vec2 s=step(lo,p)*step(p,hi);return s.x*s.y;}
float fcSafe(float v){return v>=0.?max(v,1e-4):min(v,-1e-4);}
float fcGrid(float x,float k,float w){float g=fract(x*k);return 1.-step(w*k,min(g,1.-g));}
float fcBand(float x,float a,float b,float w){return clamp((min(x-a,b-x))/w+.5,0.,1.);}
float fcRect(vec2 p,vec2 lo,vec2 hi,float w){return fcBand(p.x,lo.x,hi.x,w)*fcBand(p.y,lo.y,hi.y,w);}
vec2 fcPulse(vec2 x,vec2 a,vec2 b){return floor(x)*(b-a)+clamp(fract(x),a,b)-a;}
vec3 fcFrame(float i){return i<.5?vec3(.42,.43,.44):i<1.5?vec3(.018,.018,.02):i<2.5?vec3(.78,.77,.73):vec3(.12,.075,.045);}
float fcBayKind(uint bid,uint seg,uint bay){uint r=fcHash(bid*131u+seg*17u+bay)%100u;return r<46u?0.:r<72u?1.:r<86u?2.:3.;}
const uint FC_GLYPHS[${Gd.length}]=uint[${Gd.length}](${Gd.join(`,`)});
float fcGlyph(uint g,vec2 c){
  if(c.x<0.||c.x>=3.||c.y<0.||c.y>=5.)return 0.;
  uint bit=uint(floor(c.x))+3u*uint(4.-floor(c.y));
  return float((FC_GLYPHS[g%${Gd.length}u]>>bit)&1u);
}
vec3 fcSignColor(float h){
  return h<.2?vec3(.5,.04,.03):h<.35?vec3(.03,.12,.32):h<.5?vec3(.03,.22,.1):h<.62?vec3(.6,.4,.05):h<.75?vec3(.02,.02,.02):h<.87?vec3(.7,.68,.62):vec3(.3,.05,.25);
}
vec3 fcBumpN(vec3 n,float h,float k){
  vec3 sx=fcSx,sy=fcSy;
  vec3 r1=cross(sy,n),r2=cross(n,sx);
  float det=dot(sx,r1);
  vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k;
  return normalize(abs(det)*n-grad);
}
`,Yd=`
vec2 f=vFacade;
fcDx=dFdx(f);fcDy=dFdy(f);
fcSx=dFdx(vWorld);fcSy=dFdy(vWorld);
vec2 fwF=abs(fcDx)+abs(fcDy);
float px=max(length(fwF),1e-4);
float part=floor(vSeg.w+.5);
uint idn=uint(vIdent+.5);
uint bid=idn>>6u,segI=idn&63u;
float H=vB0.x,datum=vB0.y,G=vB0.z;
float cls=mod(vB0.w,16.),gk=floor(vB0.w/16.+.01);
vec3 wallC=vB1.rgb;float dirt=vB1.a;
float floorH=vB2.x,colW0=vB2.y,wf=vB2.z,hf=vB2.w;
vec3 glassT=vB3.rgb;float refl=vB3.a;
vec3 trimC=vB4.rgb;float bayW0=vB4.a;
float rdepth=vB5.x,mull=mod(vB5.y,8.),frameI=floor(vB5.y/8.+.01);
float office=step(5.,vB5.z),life=vB5.z-10.*office;
float crown=vB5.w;
float bseed=fcRand(bid*7919u+11u);
vec3 albedo=wallC;
fcN=Nw;fcF0=vec3(.04);fcGlow=vec3(0.);fcGlass=0.;fcMirror=0.;fcSun=1.;fcAO=1.;fcSpecAO=1.;fcRough=.85;fcMetal=0.;fcH=0.;fcBumpK=0.;
vec3 Tw=normalize(vec3(-Nw.z,0.,Nw.x));
vec3 tintN=glassT/max(max(glassT.r,glassT.g),max(glassT.b,1e-3));
// occupancy: offices fill in the morning and empty after six; flats light up through the evening
float mm=minute;
float officeOcc=.17+.65*smoothstep(400.,500.,mm)*(1.-smoothstep(1030.,1230.,mm));
float homeOcc=.05+.2*smoothstep(330.,400.,mm)*(1.-smoothstep(470.,540.,mm))+.08*smoothstep(470.,600.,mm)*(1.-smoothstep(1300.,1439.,mm))+.44*smoothstep(1020.,1200.,mm)*(1.-smoothstep(1330.,1439.,mm));
float occ=clamp(mix(homeOcc,officeOcc,office)*life,0.,.97);
float shopOpen=.12+.88*smoothstep(420.,470.,mm)*(1.-smoothstep(1250.,1300.,mm));

`,Xd=`
albedo*=1.-.35*wet*(1.-fcGlass);
fcRough=mix(fcRough,fcRough*.55,wet*(1.-fcGlass));
diffuseColor.rgb=albedo;
`,Zd=Yd+`
if(part<.5){
  float L=max(vSeg.x,.01);
  float gHere=mix(vSeg.y,vSeg.z,clamp(f.x/L,0.,1.));
  float above=f.y-gHere;
  // shopfront and lobby bays, each on its own stretch of pavement
  float nb=max(1.,floor(L/bayW0+.5)),bw=L/nb;
  float bay=clamp(floor(f.x/bw),0.,nb-1.);
  float gBay=mix(vSeg.y,vSeg.z,clamp((bay+.5)*bw/L,0.,1.));
  bool shopZone=gk>.5&&gk<2.5&&G>.5;
  bool ground=shopZone&&f.y<gBay+G;
  // storeys: columns re-cut per wall segment so every window sits whole between the corners
  float n=max(1.,floor(L/colW0+.5)),colW=L/n;
  float base0=datum+G;
  float yUp=f.y-base0;
  float row=floor(yUp/floorH);
  float col=clamp(floor(f.x/colW),0.,n-1.);
  float floors=floor((H-crown-1.-base0)/floorH+.02);
  bool top=f.y>H-crown;
  float floorY=shopZone?gBay+G:gHere;

  vec2 cs,cp,lo,hi,gq;
  float rd=rdepth,roomKind=office,hasOpen=1.,depthRoom=office>.5?7.:4.2;
  uint wid;
  float pLit=occ,power=office>.5?.5:.36;
  vec3 lamp;
  float doorway=0.,bk=0.,eatery=0.;
  if(ground){
    cs=vec2(bw,G);
    cp=vec2(f.x-bay*bw,f.y-gBay);
    gq=vec2(f.x/bw,cp.y/G);
    bk=gk>1.5?4.:fcBayKind(bid,segI,uint(bay));
    float pier=min(.5,bw*.12);
    wid=bid*977u+segI*61u+uint(bay)*7u+5u;
    if(bk>3.5){
      // lobby: storey-and-a-half of glass, lit day and night
      lo=vec2(.12,.05);hi=vec2(bw-.12,G-.55);rd=.08;roomKind=3.;depthRoom=14.;pLit=1.;power=.55;
    } else if(bk>2.5){
      hasOpen=0.;lo=vec2(bw*.5-.55,.02);hi=vec2(bw*.5+.55,2.25);
    } else {
      lo=vec2(pier*.5,bk>1.5?.03:.5);hi=vec2(bw-pier*.5,G-1.32);rd=.14;roomKind=2.;depthRoom=9.;power=.6;
      // each shop keeps its own hours: most close between six and midnight, bars later, a few never
      float r1=fcRand(wid+77u),r2=fcRand(wid+79u);
      float open=420.+150.*r2,close=r1<.08?1e4:1060.+(r1<.4?r1*1500.:r1*420.);
      float t=mm<open-60.?mm+1440.:mm;
      pLit=.2+.8*smoothstep(open-20.,open,t)*(1.-smoothstep(close,close+20.,t));
      if(r1<.08)pLit=1.;
      eatery=step(.55,r2);
    }
  } else {
    cs=vec2(colW,floorH);
    cp=vec2(f.x-col*colW,yUp-row*floorH);
    gq=vec2(f.x/colW,yUp/floorH);
    wid=bid*977u+segI*61u+uint(col)*7u+uint(row+256.)*131u;
    if(cls<.5){
      float sp=floorH*(1.-hf);
      lo=vec2(.035,sp*.4);hi=vec2(colW-.035,sp*.4+floorH*hf);
    } else if(cls>5.5){
      // panel cladding: window widths and positions shift bay by bay
      float r1=fcRand(wid+3u),r2=fcRand(wid+9u);
      float ww=colW*mix(.42,.94,r1),wh=floorH*hf;
      lo=vec2((colW-ww)*r2,(floorH-wh)*.55);hi=lo+vec2(ww,wh);
    } else {
      float ww=clamp(colW*wf,.6,colW-.3),wh=floorH*hf;
      lo=vec2((colW-ww)*.5,(floorH-wh)*.62);hi=lo+vec2(ww,wh);
    }
    // entrances: one door per qualifying wall, in the middle bay of the first storey
    float wantsDoor=(gk>2.5||cls>3.5&&cls<4.5)&&L>3.8&&fcRand(bid*53u+segI*7u)<(cls>3.5&&cls<4.5?.4:.55)?1.:0.;
    if(wantsDoor>.5&&row<.5&&row>-.5&&col==floor(n*.5)){
      doorway=1.;
      float dw=gk>2.5?1.7:1.;
      float sill=max(.2,gHere-base0+.18);
      lo=vec2(colW*.5-dw*.5,sill);hi=vec2(colW*.5+dw*.5,min(floorH-.25,sill+2.3));
      rd=.32;roomKind=3.;depthRoom=6.;pLit=1.;power=.7;
    }
    bool valid=row<floors&&!top&&L>1.3&&(base0+row*floorH+lo.y>floorY+.25||doorway>.5);
    hasOpen=valid?hasOpen:0.;
  }
  float hw=fcRand(wid),hw2=fcRand(wid+17u),hw3=fcRand(wid+31u);
  // offices light whole floors; flats switch room by room
  if(roomKind>.5&&roomKind<1.5){
    float floorLit=step(fcRand(bid*131u+uint(row+256.)*7u+3u),occ);
    pLit=mix(.04,.93,floorLit);
  }
  float lit=step(hw,pLit);
  if(roomKind<.5){
    lamp=mix(vec3(1.,.58,.28),vec3(1.,.73,.47),hw2);
    if(hw3>.9)lamp=vec3(.55,.68,1.);
  } else if(roomKind<1.5){
    lamp=mix(vec3(1.,.85,.68),vec3(.9,.95,1.),step(.55,hw2));
    if(hw3>.93)lamp=vec3(.86,1.,.9);
  } else lamp=roomKind<2.5?mix(vec3(1.,.86,.7),vec3(1.,.66,.36),eatery):vec3(1.,.8,.56);
  power*=.6+.8*hw3;
  // eyes adapted to daylight see lamps far dimmer against it than at night; shops and lobbies stay readable
  power*=(roomKind>1.5?.3:.1)+(roomKind>1.5?.7:.9)*(1.-daylight);
  // street-level glass is clear float glass whatever the tower above is clad in
  if(ground||doorway>.5){refl=.07;tintN=vec3(.9,.95,.94);}
  vec3 frameC=fcFrame(frameI);
  if(cls<.5)frameC=wallC;

  // ---- far and middle distance: openings as box-filtered coverage, interiors as their expectation ----
  vec2 fw2=max(fwF/cs,vec2(1e-4));
  // detail is chosen on the geometric mean of the two screen derivatives, so a wall seen down the street keeps its
  // relief and rooms; coverage below is still box-filtered per axis
  float spread=sqrt(fw2.x*fw2.y);
  vec2 ea=lo/cs,eb=hi/cs;
  vec2 m2=clamp((fcPulse(gq+fw2*.5,ea,eb)-fcPulse(gq-fw2*.5,ea,eb))/fw2,0.,1.);
  float wm=(max(fw2.x,fw2.y)>.5?m2.x*m2.y:fcRect(cp,lo,hi,px))*hasOpen;
  if(cls>5.5&&spread>.5)wm=wf*hf*.82*hasOpen;
  // past a window per pixel runs of windows still switch together, so a night skyline keeps its sparkle
  float coarse=1.-smoothstep(.62,2.4,spread);
  float group=step(fcRand(bid*31u+segI*5u+uint(floor(gq.x*.5))*3u+uint(row+256.)*11u),pLit);
  float farLit=mix(pLit,group,coarse)*(.6+.8*fcRand(bid+uint(row+256.)*3u));
  float detail=1.-smoothstep(.18,.62,spread);
  float litMix=mix(farLit,lit,detail);
  vec3 litAvg=lamp*power*litMix*.42+skyIrr*.014;
  float cosv=max(dot(eyeDir,Nw),0.);
  float glassF=refl+(1.-refl)*pow(1.-cosv,5.);
  vec3 transmit=(1.-glassF)*tintN*clamp(.92-refl*2.4,.2,.86);
  vec3 glassAlb=tintN*.012;
  vec3 farGlow=litAvg*transmit*(ground?1.6:1.);

  // ---- near: relief, frames, glass, interior (the far program, for distant tiles, leaves all of it out) ----
  // parallax relief and the room trace hold until the view is within ~20 degrees of the wall plane, then go flat
  float graze=smoothstep(.2,.42,dot(eyeDir,Nw));
#ifdef FC_FAR
  float relief=0.;
#else
  float relief=hasOpen*(1.-smoothstep(.1,.3,spread))*graze;
#endif
#if defined(FC_LITE)||defined(FC_FAR)
  float inner=0.;
#else
  float inner=hasOpen*(1.-smoothstep(.045,.15,spread))*graze;
#endif
  vec3 nearAlb=albedo;
  vec3 nearN=Nw;
  vec3 nearGlow=vec3(0.);
  float nearGlass=0.,nearRough=.85,nearMetal=0.,nearSun=1.,nearAO=1.;
  float isOpen=fcIn(cp,lo,hi)*hasOpen;
#ifndef FC_FAR
  if(relief>.001&&isOpen>.5){
    vec3 rdw=-eyeDir;
    float rin=max(dot(rdw,-Nw),.03);
    vec2 rxy=vec2(dot(rdw,Tw),rdw.y)/rin;
    float lin=dot(lightDir,Nw);
    vec2 lxy=vec2(dot(lightDir,Tw),lightDir.y)/max(lin,.03);
    vec2 pg=cp+rxy*rd;
    vec2 rs=rxy+vec2(rxy.x>=0.?1e-5:-1e-5,rxy.y>=0.?1e-5:-1e-5);
    vec2 tE=(mix(lo,hi,step(0.,rxy))-cp)/rs;
    float zr=min(min(tE.x,tE.y),rd);
    if(zr<rd-1e-4){
      // a jamb, the head or the sill, met before the glass
      bool jamb=tE.x<tE.y;
      nearN=jamb?(rxy.x>0.?-Tw:Tw):(rxy.y>0.?vec3(0.,-1.,0.):vec3(0.,1.,0.));
      vec2 q=cp+rxy*zr;
      float sunlit=fcIn(q+lxy*zr,lo-.002,hi+.002)*step(0.,lin);
      nearSun=sunlit;
      nearAlb=cls>1.5&&cls<5.5?trimC*.95:wallC*.92;
      if(doorway>.5)nearAlb=trimC*.8;
      nearAO=mix(.95,.55,zr/max(rd,.01));
      nearRough=.88;
    } else {
      // the glass plane: frame, mullions, glazing bars, then glass
      vec2 ge=min(pg-lo,hi-pg);
      float fw=cls<.5?.035:doorway>.5?.07:.055;
      float fr=1.-step(fw,min(ge.x,ge.y));
      vec2 op=hi-lo;
      vec2 lp=(pg-lo)/op;
      float bars=0.;
      float mw=.028/max(op.x,.1),mh=.028/max(op.y,.1);
      if(roomKind>1.5&&roomKind<2.5&&doorway<.5){
        // shopfront: a transom at door height, a central mullion on wide bays
        bars=max(step(abs(pg.y-2.55),.035),op.x>3.6?step(abs(lp.x-.5),mw*1.4):0.);
      } else if(roomKind>2.5&&doorway<.5){
        bars=max(fcGrid(lp.x,max(2.,floor(op.x/1.6)),mw*1.2),step(abs(pg.y-3.1),.04));
      } else if(cls<.5){
        bars=0.;
      } else if(doorway>.5){
        bars=max(step(abs(lp.x-.5),mw*1.5),step(abs(lp.y-.8),mh*1.5));
      } else if(mull>3.5){
        bars=max(fcGrid(lp.x,4.,mw),fcGrid(lp.y,3.,mh));
      } else if(mull>2.5){
        bars=max(step(abs(lp.y-.52),mh*1.3),0.);
        if(hw2<.35)bars=max(bars,step(abs(lp.x-.5),mw));
      } else if(mull>1.5){
        bars=fcGrid(lp.x,3.,mw);
      } else if(mull>.5){
        bars=step(abs(lp.x-.5),mw);
      }
      fr=max(fr,bars);
      if(fr>.5){
        nearAlb=frameC;
        nearRough=.45;
        nearMetal=frameI<.5||cls<.5?.6:0.;
        nearN=normalize(Nw+Tw*(ge.x<ge.y?sign(pg.x-(lo.x+hi.x)*.5):0.)*.25);
      } else {
        nearGlass=1.;
        nearAlb=glassAlb;
        nearRough=.03+.03*hw;
        // no two panes lie quite flat: their reflections break up pane by pane
        vec2 pane=floor(lp*vec2(mull>1.5?3.:2.,2.));
        vec2 tilt=(vec2(fcRand(wid+uint(pane.x)*3u+uint(pane.y)*5u),fcRand(wid+uint(pane.x)*7u+uint(pane.y)*11u+1u))-.5)*(cls<.5?.012:.03);
        nearN=normalize(Nw+Tw*tilt.x+vec3(0.,tilt.y,0.));
        float sunGlass=fcIn(pg+lxy*rd,lo,hi)*step(0.,lin);
        vec3 inside=lamp*power*lit*.42+skyIrr*.014;
#ifndef FC_LITE
        if(inner>.001){
          // the room behind the pane, ray-traced as a box with a furniture layer
          vec3 rdir=vec3(dot(rdw,Tw),rdw.y,rin);
          vec2 rx=roomKind<.5?vec2(0.,cs.x):roomKind<1.5?vec2(-cs.x*3.,cs.x*4.):vec2(-.2,cs.x+.2);
          float flo=roomKind>1.5&&doorway<.5?0.:.12;
          float ceilY=roomKind>2.5&&doorway<.5?cs.y-.3:(roomKind>1.5&&doorway<.5?cs.y-.95:min(cs.y-.42,hi.y+.35));
          if(doorway>.5){flo=lo.y-.02;ceilY=lo.y+2.8;}
          vec3 o=vec3(pg,rd);
          float tx=((rdir.x>0.?rx.y:rx.x)-o.x)/fcSafe(rdir.x);
          float ty=((rdir.y>0.?ceilY:flo)-o.y)/fcSafe(rdir.y);
          float tz=depthRoom/rdir.z;
          float t=min(min(tx,ty),tz);
          vec3 hp=o+rdir*t;
          float surf=t==tz?0.:t==tx?1.:rdir.y>0.?2.:3.;
          vec3 paper=roomKind<.5?mix(vec3(.55,.5,.42),vec3(.78,.74,.66),hw3):roomKind<1.5?vec3(.62,.63,.62):roomKind<2.5?(eatery>.5?mix(vec3(.3,.18,.1),vec3(.45,.32,.22),hw2):mix(vec3(.62,.6,.56),vec3(.28,.27,.26),step(.55,hw2))):vec3(.6,.55,.47);
          vec3 c=paper;
          if(surf>.5&&surf<1.5)c=paper*.82;
          if(roomKind>2.5&&doorway<.5&&surf<.5){
            // lobby back wall: stone, a bank of lift doors
            float lift=step(abs(fract(hp.x/2.8)-.5),.2)*step(hp.y,2.5);
            c=mix(vec3(.34,.3,.25)*(.9+.1*step(.5,fract(hp.y/.9))),vec3(.22,.21,.2),lift);
          }
          else if(surf>1.5&&surf<2.5)c=vec3(.78);
          else if(surf>2.5)c=roomKind<.5?mix(vec3(.3,.18,.09),vec3(.42,.3,.18),hw2):roomKind<1.5?vec3(.2,.22,.25):roomKind<2.5?vec3(.45,.43,.4):vec3(.14,.13,.12)*(1.+.3*step(.5,fract((hp.x+hp.z)/1.2)));
          // furniture layer half-way in: desks and screens, sofas and lamps, shelving
          float df=depthRoom*(roomKind<.5?.62:.4);
          float tf=df/rdir.z;
          float furn=0.;
          vec3 fc=vec3(.08);
          if(tf<t){
            vec2 fp=o.xy+rdir.xy*tf;
            float y=fp.y-flo;
            if(roomKind<.5){
              float sx=fract(fp.x/cs.x+hw*.7);
              furn=max(step(y,.42)*step(abs(sx-.5),.3),step(y,.85)*step(abs(sx-.5),.3)*step(.72,abs(sx-.5)/.3));
              furn=max(furn,step(y,.85)*step(abs(sx-.5)-.24,.06)*step(.42,y));
              fc=mix(vec3(.25,.2,.17),vec3(.12,.16,.2),hw2);
              // a standard lamp, glowing when the room is lit
              float lx=abs(sx-.5-(hw3-.5)*.5);
              if(lx<.06&&y<1.6&&y>1.25){furn=1.;fc=vec3(.9,.8,.6)*(1.+3.*lit);}
              else if(lx<.012&&y<1.25){furn=1.;fc=vec3(.05);}
            } else if(roomKind<1.5){
              float dx=fract(fp.x/1.6);
              float desk=step(abs(dx-.5),.45)*max(step(abs(y-.74),.025),step(abs(y-.5),.2));
              float screen=step(abs(y-1.),.2)*step(abs(dx-.42),.17)*step(.3,fcRand(uint(floor(fp.x/1.6)+512.)+wid));
              float chair=step(abs(y-.8),.3)*step(abs(dx-.62),.11)*step(.45,fcRand(uint(floor(fp.x/1.6)+99.)+wid));
              furn=min(1.,desk+screen+chair);
              fc=screen>.5?vec3(.02)+lamp*.02*lit:vec3(.12,.12,.13);
              if(screen>.5&&lit>.5)fc+=vec3(.25,.35,.5)*.6;
            } else if(roomKind<2.5&&eatery>.5){
              // tables and chairs, a pendant over each table
              float tx=fract(fp.x/1.5+hw);
              float table=step(abs(y-.74),.03)*step(abs(tx-.5),.28)+step(y,.74)*step(abs(tx-.5),.03);
              float chair=step(y,.9)*step(abs(abs(tx-.5)-.36),.06)*step(.45,y)+step(abs(y-.45),.03)*step(abs(abs(tx-.5)-.33),.08);
              furn=min(1.,table+chair);
              fc=vec3(.12,.08,.05);
              float pend=step(length(vec2((tx-.5)*1.5,y-2.35)),.09);
              if(pend>.5){furn=1.;fc=lamp*(.5+6.*lit);}
            } else if(roomKind<2.5){
              float sx=fract(fp.x/2.2);
              float shelf=step(y,1.9)*step(abs(sx-.5),.36);
              float prod=step(.55,fract(y/.45))*shelf;
              furn=shelf;
              vec2 cell=floor(vec2(fp.x/.18,y/.45));
              fc=mix(vec3(.16,.15,.14),(.12+.32*fcSignColor(hash12(cell+bseed*10.)))*(.6+.5*hash12(cell*1.3)),prod*step(.2,fract(fp.x/.18)));
            } else {
              // one reception desk in a lobby, a bench or a planter elsewhere
              float pick=fcRand(wid+3u);
              furn=pick<.35?step(y,1.1)*step(abs(fp.x-cs.x*.5),min(2.,cs.x*.22)):pick<.6?step(y,.45)*step(abs(fp.x-cs.x*.4),.9):0.;
              fc=pick<.35?vec3(.16,.11,.07):vec3(.1);
            }
          }
          float blind=0.;
          // daylight from the window, fading toward the back of the room
          float z=(furn>.5?df:hp.z-rd);
          vec3 sc=furn>.5?fc:c;
          vec3 lampPos=vec3(roomKind<.5?cs.x*.5:o.x,ceilY-.1,depthRoom*.45);
          vec3 sp=furn>.5?vec3(o.xy+rdir.xy*tf,rd+df):hp;
          float dl=length(sp-vec3(lampPos.xy,rd+lampPos.z));
          float E=roomKind>2.5&&doorway<.5?.35+.9*exp(-dl*dl*.04):roomKind>.5?.9:(.3+1.1/(1.+dl*dl*.5));
          vec3 nightL=sc*lamp*power*E*lit;
          if(surf>1.5&&surf<2.5&&furn<.5){
            if(roomKind>.5&&roomKind<1.5){
              vec2 tp=fract(vec2(hp.x/1.2,hp.z/2.4));
              nightL+=lamp*power*2.6*lit*step(.2,tp.x)*step(tp.x,.8)*step(.35,tp.y)*step(tp.y,.65);
            } else if(roomKind>1.5){
              vec2 tp=fract(hp.xz/1.5);
              nightL+=lamp*power*4.*lit*step(length(tp-.5),.12);
            } else nightL+=lamp*power*1.8*lit*exp(-dl*dl*3.);
          }
          vec3 day=sc*(skyIrr*.05+cloudSun*max(lightDir.y,0.)*.008*sunGlass)*exp(-z*.22)*(roomKind>1.5?1.:.8);
          vec3 room=nightL+day*(roomKind>1.5?1.5:1.);
          // blinds, roller shades and curtains at the glass
          float drop=roomKind<1.5?hw2*hw2*.95:0.;
          float by=(hi.y-pg.y)/max(op.y,.1);
          if(by<drop){
            blind=1.;
            float slat=roomKind>.5?.86+.14*step(.45,fract(pg.y/.032)):.96+.04*sin(pg.x*25.);
            vec3 bc=roomKind>.5?vec3(.72,.72,.69):mix(vec3(.82,.77,.66),vec3(.5,.36,.26),hw3);
            room=bc*slat*((skyIrr*.22+cloudSun*max(lin,0.)*.2*sunGlass)*.3+lamp*power*.5*lit);
          } else if(roomKind<.5&&hw3>.45&&abs(lp.x-.5)>.5-.13*(.6+hw)){
            vec3 cc=mix(vec3(.5,.42,.32),vec3(.25,.12,.1),fract(hw*7.3));
            room=cc*(.75+.25*sin(pg.x*60.))*((skyIrr*.2)*.3+lamp*power*.65*lit);
          }
          inside=mix(inside,room,inner);
        }
#endif
        nearGlow=inside*transmit*(roomKind>1.5?1.4:1.);
        nearAO=1.;
      }
    }
  }
#endif
  // ---- the wall around the openings ----
  float wallMask=1.-wm;
  vec3 wc=wallC;
  float wr=.86;
  float fine=1.-smoothstep(.012,.035,px);
  float midF=1.-smoothstep(.04,.15,px);
  // material by class: running-bond brick, ashlar, precast panels, render, lap siding, cladding panels
  // (each class's detail is evaluated only once it is larger than a pixel or so)
  if(cls>.5&&cls<1.5&&px<.05){
    float ch=.0762,bl=.2286;
    float br=floor(f.y/ch);
    float bx=f.x/bl+.5*mod(br,2.);
    vec2 c2=vec2(fract(bx),fract(f.y/ch));
    float mort=1.-smoothstep(.0035,.0075,min(min(c2.x,1.-c2.x)*bl,min(c2.y,1.-c2.y)*ch));
    float tone=hash12(vec2(floor(bx),br)+bseed*91.);
    vec3 brick=wallC*(.86+.28*tone)*(1.+.1*(hash12(vec2(floor(bx)*1.7,br)+3.)-.5));
    vec3 mortarC=mix(vec3(.42,.4,.37),wallC*1.4,.35);
    float near=1.-smoothstep(.01,.045,px);
    wc=mix(wallC*.97,mix(brick,mortarC,mort*(1.-smoothstep(.012,.03,px)*.6)),near);
    fcH=-.008*mort*near;
  } else if(cls>.5&&cls<1.5){
    wc=wallC*.97;
  } else if(cls>2.5&&cls<3.5&&midF>0.){
    float sh=.62,sl=1.24;
    float sr=floor(f.y/sh);
    float sx=f.x/sl+.5*mod(sr,2.);
    vec2 c2=vec2(fract(sx),fract(f.y/sh));
    float joint=1.-smoothstep(.003,.007,min(min(c2.x,1.-c2.x)*sl,min(c2.y,1.-c2.y)*sh));
    wc=wallC*(.94+.12*hash12(vec2(floor(sx),sr)+bseed*37.));
    wc=mix(wc,wc*.78,joint*midF);
    fcH=-.006*joint*midF;
    // rusticated base: deep horizontal channels
    if(f.y<base0&&!ground){float ch2=fract(f.y/.48);fcH-=.03*(1.-smoothstep(.0,.08,min(ch2,1.-ch2)))*midF;wc*=1.-.18*(1.-smoothstep(.0,.06,min(ch2,1.-ch2)))*midF;}
  } else if(cls>2.5&&cls<3.5){
  } else if(cls>1.5&&cls<2.5){
    vec2 pc=fract(vec2(f.x/colW,(f.y-base0)/floorH));
    float joint=1.-smoothstep(.006,.014,min(min(pc.x,1.-pc.x)*colW,min(pc.y,1.-pc.y)*floorH));
    float pt=hash12(floor(vec2(f.x/colW,(f.y-base0)/floorH))+bseed*13.);
    wc=wallC*(.92+.14*pt)*(midF>0.?.93+.14*fcNoise(f*1.7+bseed*50.):1.);
    wc=mix(wc,wc*.6,joint*midF);
    fcH=-.01*joint*midF;
  } else if(cls>4.5&&cls<5.5){
    if(midF>0.){
      wc=wallC*(.95+.08*fcNoise(f*3.1+bseed*20.));
      fcH=.0007*fcNoise(f*13.)*fine;
    }
  } else if(cls>3.5&&cls<4.5){
    float bd=fract(f.y/.17);
    wc=wallC*(.9+.12*bd)*(.96+.06*hash12(vec2(floor(f.y/.17),floor(f.x/3.7))+bseed));
    fcH=(1.-bd)*.012*midF;
    // corner boards and window trim
    float trim=1.-step(.13,min(f.x,L-f.x));
    trim=max(trim,fcRect(cp,lo-.1,hi+.1,px)*(1.-fcIn(cp,lo,hi))*hasOpen);
    wc=mix(wc,trimC,trim);
    fcH*=1.-trim;
  } else if(cls>5.5){
    vec2 pg2=vec2(f.x/colW,(f.y-base0)/(floorH*.5));
    vec2 pc=fract(pg2);
    float joint=1.-smoothstep(.004,.01,min(min(pc.x,1.-pc.x)*colW,min(pc.y,1.-pc.y)*floorH*.5));
    float pt=hash12(floor(pg2)+bseed*7.);
    wc=pt<.14?trimC:wallC*(.9+.18*pt);
    wc=mix(wc,wc*.55,joint*midF);
    fcH=-.008*joint*midF;
    wr=.6;
  }
  // curtain walls: mullion caps between panes, spandrel glass over the slabs
  float spandrel=0.;
  if(cls<.5&&!ground&&(!top||f.y<H-.35)){
    float mx=1.-fcBand(cp.x,.035,colW-.035,px);
    float slab=max(1.-fcBand(abs(cp.y-lo.y),.04,9.,px),1.-fcBand(abs(cp.y-hi.y),.04,9.,px));
    float mullion=max(mx,slab);
    float farM=.07/colW;
    mullion=mix(mullion,farM,smoothstep(.3,.8,spread));
    spandrel=1.-mullion;
    // spandrel glass is back-painted or fritted: a shade lighter and less glossy, so floors band the tower
    wc=mix(mix(tintN*.22,vec3(.3),.45),wallC,mullion);
    wr=mix(mix(.1,.24,smoothstep(.1,1.2,spread)),.4,mullion);
    fcMetal=.6*mullion;
  }
  // trim around openings: sills, stone lintels, surrounds, string courses
  float wn=hasOpen*midF*(ground?0.:1.);
  vec3 wN=Nw;
  if(cls>.5&&cls<4.5&&cls!=4.&&wn>0.){
    float sill=fcRect(cp,vec2(lo.x-.07,lo.y-.075),vec2(hi.x+.07,lo.y),px)*wn;
    float lint=cls<1.5?fcRect(cp,vec2(lo.x-.11,hi.y),vec2(hi.x+.11,hi.y+.21),px)*wn:0.;
    float surround=cls>2.5?fcRect(cp,lo-.13,hi+.13,px)*(1.-isOpen)*wn:0.;
    float lin2=max(dot(lightDir,Nw),.05);
    float shLen=.06*max(lightDir.y,0.)/lin2;
    float underSill=fcRect(cp,vec2(lo.x-.07,lo.y-.075-shLen),vec2(hi.x+.07,lo.y-.075),px)*wn;
    float underLint=fcRect(cp,vec2(lo.x,hi.y-shLen*.6),vec2(hi.x,hi.y),px)*wn*isOpen;
    wc=mix(wc,trimC,max(max(sill,lint),surround));
    wN=normalize(Nw+vec3(0.,.9,0.)*sill+vec3(0.,.25,0.)*surround);
    fcSun*=1.-.85*max(underSill,0.);
    fcH*=1.-max(sill,max(lint,surround));
    // grime washed down from every sill
    float streak=(1.-smoothstep(0.,1.7,lo.y-cp.y))*step(cp.y,lo.y)*step(lo.x,cp.x)*step(cp.x,hi.x)*hasOpen*(ground?0.:1.);
    wc*=1.-dirt*.28*streak*(.45+.55*fcNoise(vec2(f.x*9.,f.y*.6)));
  }
  // string course at each floor line (masonry), slab edge (concrete)
  if(!ground&&!top&&(cls>.5&&cls<3.5)&&midF>0.){
    float sc=fcBand(cp.y,0.,cls>1.5&&cls<2.5?.22:.16,px);
    float every=cls>2.5||row<.5||fcRand(bid+5u)<.4?1.:0.;
    sc*=every*step(0.,yUp)*midF;
    wc=mix(wc,trimC*1.04,sc);
    wN=normalize(wN+vec3(0.,.35,0.)*sc);
    fcH*=1.-sc;
  }
  // the crown: cornice with dentils on masonry, a coping elsewhere
  if(top){
    float ct=(f.y-(H-crown))/max(crown,.01);
    if(crown>.85&&cls>.5&&cls<3.5){
      vec3 cc=trimC;
      if(ct<.18){wc=mix(wc,cc,.6);}
      else if(ct<.38){float d=step(.5,fract(f.x/.24));wc=cc*mix(.55,1.,d);wN=normalize(Nw+vec3(0.,-.2,0.)*(1.-d));fcAO*=mix(.6,1.,d);}
      else if(ct<.56){wc=cc*.7;wN=normalize(Nw*.35+vec3(0.,-1.,0.));fcAO*=.6;}
      else if(ct<.9){wc=cc;}
      else{wc=cc*1.05;wN=normalize(Nw*.5+vec3(0.,1.,0.));}
      fcH=0.;
    } else {
      float cap=step(1.-min(.32/max(crown,.01),1.),ct);
      if(cls<.5)cap=step(H-.35,f.y);
      wc=mix(cls<.5?wc:wc*.94,cls<.5?wallC*1.15:trimC,cap);
      wN=normalize(Nw+vec3(0.,.8,0.)*cap);
      fcMetal=max(fcMetal,cap*(cls<.5||cls>5.5?.5:0.));
    }
  } else if(f.y>H-crown-1.3&&crown>.85){
    fcAO*=mix(.72,1.,smoothstep(0.,1.3,H-crown-f.y));
  }
  // street level: risers, fascias and signs on shopfronts; a plinth under everything else
  if(ground){
    float riser=step(cp.y,lo.y)*step(bk,1.5);
    vec3 riserC=mix(vec3(.05,.05,.055),trimC*.45,step(.5,bseed));
    float band0=G-1.25,band1=G-.35;
    float fascia=step(band0,cp.y)*step(cp.y,band1)*step(bk,3.5);
    float pierM=(bk>2.5&&bk<3.5?1.:1.-fcIn(cp,vec2(lo.x,0.),vec2(hi.x,G)))*(1.-step(band0,cp.y));
    vec3 fasciaC=mix(vec3(.03,.035,.04),trimC*.8,step(.6,bseed));
    wc=mix(wc,riserC,riser);
    if(bk<3.5&&bk>-.5&&gk<1.5){
      wc=mix(wc,fasciaC,fascia);
      // a sign on most shops: an abstract wordmark on a panel, lit after dark
      float sh=fcRand(wid+71u);
      // u runs to the viewer's left on an outward wall, so lettering reads against it
      vec2 sp=vec2(1.-(cp.x-bw*.15)/(bw*.7),(cp.y-band0-.12)/(band1-band0-.24));
      if(sh<.78&&fascia>.5&&sp.x>0.&&sp.x<1.&&sp.y>0.&&sp.y<1.){
        vec3 panel=fcSignColor(fcRand(wid+5u));
        vec3 ink=fcSignColor(fract(fcRand(wid+5u)+.45));
        ink=mix(ink,vec3(.92,.9,.85),step(.5,fcRand(wid+9u)));
        // a line of capitals, cap height about 60% of the panel, letters a little narrower than tall
        float ph=(band1-band0-.24),pw=bw*.7;
        float capH=ph*.62,cell=capH/5.;
        float slots=clamp(floor(pw/(cell*4.)),3.,14.);
        float n=floor(mix(min(slots,4.),slots,fcRand(wid+13u)));
        vec2 lp2=vec2((sp.x*pw-(pw-n*cell*4.)*.5)/(cell*4.),(sp.y*ph-(ph-capH)*.5)/cell);
        float gi=floor(lp2.x);
        float space=step(.86,fcRand(wid+uint(gi+20.)*19u+23u))*step(.5,gi)*step(gi,n-1.5);
#ifdef FC_FAR
        float letter=.22*step(0.,gi)*step(gi,n-.5)*step(1.,lp2.y)*step(lp2.y,4.);
#else
        float letter=gi>=0.&&gi<n?fcGlyph(fcHash(wid+uint(gi+20.)*7u),vec2(fract(lp2.x)*4.,lp2.y))*(1.-space):0.;
#endif
        vec3 sc2=mix(panel,ink,letter);
        wc=sc2;
        wr=.5;
        float back=step(.4,fcRand(wid+29u));
        fcGlow+=mix(panel*.25,ink,letter)*(.6+1.4*back)*(.03+.97*(1.-daylight))*max(pLit,.35)*1.3;
        fcH=0.;
      }
    }
    if(gk>1.5)wc=mix(wc,trimC*.85,step(G-.55,cp.y));
    float cap=fcBand(cp.y,band1,band1+.18,px)*step(gk,1.5);
    wc=mix(wc,trimC,cap);
    wN=normalize(wN+vec3(0.,.6,0.)*cap);
    wc=mix(wc,trimC*.9,pierM*step(.45,bseed));
    if(bk>2.5&&bk<3.5){
      float door=fcRect(cp,lo,hi,px);
      wc=mix(wc,vec3(.09,.1,.11),door);
      float louvre=fcRect(cp,vec2(lo.x-1.4,1.),vec2(lo.x-.4,1.6),px)*step(.5,hw);
      wc=mix(wc,vec3(.2,.21,.22)*(.6+.4*step(.5,fract(cp.y/.06))),louvre);
    }
  } else if(cls!=0.){
    float plinth=cls<.5||cls>3.5&&cls<4.5?.45:.7;
    float pl=fcBand(above,-9.,plinth,px)*(1.-doorway*isOpen);
    wc=mix(wc,cls>3.5&&cls<4.5?vec3(.32,.31,.29):trimC*.62,pl);
    fcH*=1.-pl;
  }
  // a lamp over each entrance, and its pool of light on the wall
  if(doorway>.5||ground&&bk>1.5&&bk<2.5){
    vec2 lc=vec2((lo.x+hi.x)*.5,hi.y+.35);
    float dl=length((cp-lc)*vec2(1.,1.4));
    fcGlow+=vec3(1.,.74,.44)*(.06*exp(-dl*dl*.6)+3.*(1.-smoothstep(.05,.09,dl)))*night*midF;
  }
  // lobbies and lit shops wash the wall and pavement edge around them
  if(ground)fcGlow+=wc*lamp*.035*(1.-hasOpen*isOpen)*pLit*night*(1.-smoothstep(0.,G,cp.y));
  // weathering: splash-back at the pavement, soot under the crown, broad stains
  float splash=1.-smoothstep(0.,1.6+dirt,above);
#ifdef FC_FAR
  wc*=1.-dirt*.24*splash;
  wc*=1.-dirt*.04;
#else
  wc*=1.-dirt*.3*splash*(.6+.4*fcVn(f*2.3,vec2(2.3)));
  wc*=1.-dirt*.12*smoothstep(.45,.75,fcVn(f*vec2(.09,.05)+bseed*17.,vec2(.09,.05)));
#endif
  wc*=1.-.25*dirt*(1.-smoothstep(0.,2.5,H-crown-f.y))*step(f.y,H-crown);
  wc=mix(wc,vec3(dot(wc,vec3(.3,.59,.11))),.15*dirt*splash);

  // ---- compose ----
  float ol=isOpen*relief;
  albedo=mix(mix(wc,glassAlb,wm),nearAlb,ol);
  fcN=normalize(mix(wN,nearN,ol));
  // a wall's panes never lie in one plane: as they fall below a pixel their spread of tilts reads as a broader lobe,
  // which takes in the bright horizon and the sky, not just the street below
  float paneRough=mix(.05,.24,smoothstep(.1,1.2,spread));
  fcRough=mix(mix(wr*(1.+.1*dirt),paneRough,wm),nearRough,ol);
  fcMetal=mix(fcMetal*(1.-wm),nearMetal,ol);
  fcGlass=mix(wm,nearGlass,ol);
  fcSun*=mix(1.,nearSun,ol);
  fcAO*=mix(1.,nearAO,ol);
  fcSpecAO=mix(1.,nearAO*nearAO,ol);
  fcGlow+=mix(farGlow*wm,nearGlow,ol);
  // after dark the lower storeys catch the street: lamps, shop windows, light thrown up off the (wet) asphalt
  fcGlow+=albedo*street*2.4*exp(-max(above,0.)*.15)*(1.-fcGlass*.7);
  // curtain-wall spandrels are glass over a painted or fritted back: half mirror, half the diffuse panel behind
  fcGlass=max(fcGlass,spandrel*(1.-wm)*(1.-ol)*.55);
  // coatings tint what they reflect only a little; the body tint shows in transmission
  fcF0=max(vec3(.04),refl*mix(vec3(1.),tintN,.3));
  fcMirror=fcGlass*(cls<.5?.85:ground?.7:.45)*(1.-smoothstep(.08,.3,spread));
  fcBumpK=(1.-fcGlass)*(1.-ol);
  // base occlusion where the wall meets the pavement
  fcAO*=mix(.55,1.,smoothstep(0.,4.,above));
  // crown wash on tall towers after dusk
  if(H>110.&&bseed>.55&&f.y>H-crown-9.)fcGlow+=mix(vec3(1.,.85,.6),vec3(.55,.75,1.),fract(bseed*7.))*.05*night;
} else {
  // awnings over shopfronts: canvas, solid or striped, lit from the shop beneath after dark
  float L=max(vSeg.x,.01);
  float nb=max(1.,floor(L/bayW0+.5)),bw=L/nb;
  float bay=clamp(floor(f.x/bw),0.,nb-1.);
  float h1=fcRand(bid*977u+segI*61u+uint(bay)*7u+41u);
  vec3 cloth=h1<.2?vec3(.04,.16,.08):h1<.38?vec3(.3,.035,.04):h1<.52?vec3(.03,.05,.14):h1<.66?vec3(.025,.025,.025):h1<.8?vec3(.55,.5,.4):vec3(.62,.6,.55);
  if(h1>.8)cloth=mix(cloth,fcSignColor(fract(h1*13.)),step(.5,fract(f.x/.32)));
  albedo=cloth*(.92+.08*fcVn(f*6.,vec2(6.)));
  fcRough=.82;
  fcGlow+=albedo*vec3(1.,.82,.6)*.12*shopOpen*night*step(Nw.y,0.);
}
`+Xd,Qd=Yd+`
if(part<1.5){
  // flat roofs as photographed from the air: membranes, ballast, decks, bitumen, the odd planted roof; on low
  // roofs the aerial photograph itself where it is loaded (towers lean in aerial images, so never on them)
  float r1=fcRand(bid*7u+3u);
  vec2 rp=vWorld.xz;
  float rn=fcVw(rp*.35+bseed*40.,.35);
  vec3 roofC;
  vec3 roofBase;
  fcRough=.9;
  roofBase=r1<.28?vec3(.6,.6,.58):r1<.5?vec3(.36,.34,.31):r1<.66?vec3(.29,.285,.27):r1<.8?vec3(.06,.06,.065):r1<.86?vec3(.11,.15,.06):vec3(.45,.47,.5);
  if(r1<.28){roofC=vec3(.6,.6,.58)*(.86+.18*rn);float seam=1.-smoothstep(.0,.02,abs(fract((rp.x+rp.y*.17)/1.83)-.5)-.47);roofC*=1.-.1*seam*(1.-smoothstep(.04,.2,px));}
  else if(r1<.5){roofC=vec3(.36,.34,.31)*(.8+.4*fcVw(rp*3.1+bseed*9.,3.1))*(.9+.2*rn);}
  else if(r1<.66){roofC=vec3(.29,.285,.27)*(.85+.3*rn);vec2 pv=fract(rp/.6);roofC*=1.-.15*(1.-smoothstep(.0,.04,min(min(pv.x,1.-pv.x),min(pv.y,1.-pv.y))))*(1.-smoothstep(.02,.08,px));}
  else if(r1<.8){roofC=vec3(.06,.06,.065)*(.8+.4*rn);fcRough=.7;}
  else if(r1<.86){roofC=mix(vec3(.07,.11,.04),vec3(.16,.19,.08),rn);}
  else {roofC=vec3(.45,.47,.5)*(.9+.15*rn);fcRough=.45;fcMetal=.3;float rib=step(.9,fract(rp.x*1.6));roofC*=1.-.2*rib*(1.-smoothstep(.02,.1,px));}
  // skylights and hatches on big roofs
  vec2 sk=rp/9.;
  vec2 sc=fract(sk);
  float skl=step(.9,hash12(floor(sk)+bseed*3.))*fcIn(sc,vec2(.38,.4),vec2(.62,.55))*step(300.,H*H);
  roofC=mix(roofC,vec3(.04,.05,.06),skl);
  fcGlass=skl;
  fcGlow+=skl*vec3(1.,.9,.75)*.04*occ*night;
  // grime collects toward the parapet and around plant
  roofC*=.88+.12*smoothstep(.25,.75,fcVw(rp*.06+bseed*3.,.06));
  albedo=roofC;
  if(H<30.){
    vec4 ph=orthoColorAt(rp,fcSx.xz,fcSy.xz);
    float low=1.-smoothstep(16.,30.,H);
    // the photograph is a metre or so per texel: up close the roof's own seams and grain modulate its colour
    vec3 local=orthoBlurAt(rp,24.,fcSx.xz,fcSy.xz).rgb;
    vec3 photo=orthoTone(ph.rgb,local);
    float grain=dot(roofC,vec3(.3,.59,.11))/max(dot(roofBase,vec3(.3,.59,.11)),.01);
    photo*=mix(clamp(grain,.6,1.4),1.,smoothstep(.15,.7,px));
    // magnified past a few pixels per texel the photograph is only a smudge: the roof's own material takes over,
    // in the photograph's local tone
    float magnified=1.-smoothstep(.1,.45,px);
    vec3 tone=orthoTone(local,local);
    vec3 own=roofC*clamp(dot(tone,vec3(.3,.59,.11))/max(dot(roofBase,vec3(.3,.59,.11)),.01),.5,1.6);
    albedo=mix(roofC,mix(photo,own,magnified),ph.a*low);
  }
  // rain: water stands where a flat roof sags, in ponds that mirror the sky and the towers; the coda wets the rest
  if(wet>0.){
    float pond=wet*smoothstep(.62,.74,fcVw(rp*.16+bseed*29.,.16))*(1.-fcGlass)*.8;
    albedo*=1.-.4*pond;
    fcRough=mix(fcRough,.09,pond);
    fcMirror=max(fcMirror,pond*.6);
  }
  fcF0=vec3(.04);
} else if(part<2.5){
  // parapets: inner faces and coping
  float cap=step(.5,Nw.y);
  albedo=mix(wallC*.78,cls<.5?wallC*1.1:trimC*.92,cap);
  fcRough=mix(.85,.6,cap);
  fcAO=mix(.8,1.,cap);
} else if(part<3.5){
  float r1=fcRand(bid*61u+7u);
  vec3 shingle=r1<.38?vec3(.05,.05,.055):r1<.6?vec3(.1,.065,.045):r1<.78?vec3(.26,.085,.045):r1<.9?vec3(.09,.11,.1):vec3(.3,.29,.27);
  float rowS=step(.82,fract(f.y/.32));
  albedo=shingle*(.85+.3*fcVn(vec2(f.x*2.,floor(f.y/.32)*7.),vec2(2.,0.)))*(1.-rowS*.25*(1.-smoothstep(.02,.1,px)));
  fcH=(1.-fract(f.y/.32))*.01*(1.-smoothstep(.02,.06,px));
  fcBumpK=1.;
  fcRough=.78;
  vec4 ph=orthoColorAt(vWorld.xz,fcSx.xz,fcSy.xz);
  vec3 photo=orthoTone(ph.rgb,orthoBlurAt(vWorld.xz,24.,fcSx.xz,fcSy.xz).rgb);
  float grain=dot(albedo,vec3(.3,.59,.11))/max(dot(shingle,vec3(.3,.59,.11)),.01);
  photo*=mix(clamp(grain,.6,1.4),1.,smoothstep(.15,.7,px));
  albedo=mix(albedo,photo,ph.a);
}
`+Xd,$d=`
{
#ifdef FC_FAR
  vec3 nw=fcN;
#else
  vec3 nw=normalize(mix(fcN,fcBumpN(fcN,fcH,1.),fcBumpK));
#endif
  normal=normalize((viewMatrix*vec4(nw,0.)).xyz);
}
`,ef=`
material.specularColor=mix(material.specularColor,fcF0,fcGlass);
material.specularColorBlended=mix(material.specularColorBlended,fcF0,fcGlass);
material.diffuseContribution*=1.-fcGlass*.97;
`,tf=`
// the street camera's cut through walls between it and the traveller; a discard anywhere in a program costs the GPU
// its hidden-surface removal for every fragment, so only the program used while the cut is open carries it. It sits
// here, after the surface and normal stages, so that no derivative is ever taken past it.
#ifdef FC_CUT
if(clearance>0.){
  vec3 ray=focus-cameraPosition;
  vec3 fr=vWorld-cameraPosition;
  float k=dot(fr,ray)/max(.1,dot(ray,ray));
  if(k<.94&&length(fr-ray*k)<max(2.5,clearance*1.6))discard;
}
#endif
reflectedLight.directDiffuse*=fcSun;
reflectedLight.directSpecular*=fcSun;
reflectedLight.indirectDiffuse*=fcAO;
reflectedLight.indirectSpecular*=fcSpecAO;
`,nf=0,rf=1,af=2,of=3,sf=4;function cf(e,i,o,s,c,l){let u=n(4177),d=[];for(let n of e.buildings){let e=n.p.slice(0,-1).map(e=>t(i,e));if(e=e.filter((t,n)=>r(t,e[(n+1)%e.length])>.05),e.length<3)continue;let f=0;for(let t=0;t<e.length;t++){let[n,r]=e[t],[i,a]=e[(t+1)%e.length];f+=n*a-i*r}f/=2,f<0&&(e.reverse(),f=-f);let p=e.reduce((t,n)=>[t[0]+n[0]/e.length,t[1]+n[1]/e.length],[0,0]),m=u();if(o.some(e=>r(e,p)<36)||!hn(p[0],p[1],m*13.37%1))continue;let h=a(n.h||9+m*15,4,465);if(l&&h<16&&(Math.abs(p[0])>1700||Math.abs(p[1])>1700))continue;let g=e.map(([e,t])=>c.height(e,t)),_=Math.min(...g)-.4,v=c.height(p[0],p[1])+h,y=s.family(h,f,m*7.31%1),b=Math.min(Math.max(...g),_+.4+Math.min(h*.3,3.6));d.push({p:e,h,seed:m,center:p,area:f,base:_,top:v,type:y,flat:!0,city:s.id,datum:b,ground:g})}return d}var lf=()=>({pos:[],nor:[],uv:[],seg:[],ident:[],idx:[]}),uf=class{sets=[lf(),lf()];get d(){return this.sets[this.cur[3]===nf||this.cur[3]===sf?0:1]}cur=[0,0,0,0];id=0;bid=0;segments=0;offset=0;begin(e){this.bid=e,this.segments=0,this.id=e*64}part(e){this.cur=[0,0,0,e],this.id=this.bid*64}vertex(e,t,n,r,i,a){let o=this.d;return o.pos.push(e,t,n),o.nor.push(r[0],r[1],r[2]),o.uv.push(i,a),o.seg.push(this.cur[0],this.cur[1],this.cur[2],this.cur[3]),o.ident.push(this.id),o.pos.length/3-1}quad(e,t,n,r,i,a){let o=this.vertex(e[0],e[1],e[2],i,a[0],a[1]);this.vertex(t[0],t[1],t[2],i,a[2],a[3]),this.vertex(n[0],n[1],n[2],i,a[4],a[5]),this.vertex(r[0],r[1],r[2],i,a[6],a[7]);let s=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],c=[n[0]-e[0],n[1]-e[1],n[2]-e[2]];(s[1]*c[2]-s[2]*c[1])*i[0]+(s[2]*c[0]-s[0]*c[2])*i[1]+(s[0]*c[1]-s[1]*c[0])*i[2]>=0?this.d.idx.push(o,o+1,o+2,o,o+2,o+3):this.d.idx.push(o,o+2,o+1,o,o+3,o+2)}tri(e,t,n,r){let i=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],a=[n[0]-e[0],n[1]-e[1],n[2]-e[2]],o=[i[1]*a[2]-i[2]*a[1],i[2]*a[0]-i[0]*a[2],i[0]*a[1]-i[1]*a[0]],s=Math.hypot(o[0],o[1],o[2])||1;o=o.map(e=>e/s),o[1]<0&&(o=o.map(e=>-e));let c=this.vertex(e[0],e[1],e[2],o,r[0],r[1]);this.vertex(t[0],t[1],t[2],o,r[2],r[3]),this.vertex(n[0],n[1],n[2],o,r[4],r[5]),i[2]*a[0]-i[0]*a[2]>=0?this.d.idx.push(c,c+1,c+2):this.d.idx.push(c,c+2,c+1)}cap(e,t){t+=this.offset*.5;let n=this.d.pos.length/3;for(let[n,r]of e)this.vertex(n,t,r,[0,1,0],n,r);let r=v.triangulateShape(e.map(([e,t])=>new E(e,t)),[]);for(let[t,i,a]of r){let[r,o]=e[t],[s,c]=e[i],[l,u]=e[a];(s-r)*(u-o)-(c-o)*(l-r)>0?this.d.idx.push(n+t,n+a,n+i):this.d.idx.push(n+t,n+i,n+a)}}walls(e,t,n,r,i,a,o=!1){let s=[];for(let c=0;c<e.length;c++){let l=(c+1)%e.length,[u,d]=e[c],[f,p]=e[l],m=Math.hypot(f-u,p-d);if(m<.05)continue;let h=a?a[c]-r:-50,g=a?a[l]-r:-50,_=this.segments++&63;this.cur=[m,h,g,i],this.id=this.bid*64+_;let v=[(p-d)/m,0,-(f-u)/m],y=o?0:this.offset,b=[u+v[0]*y,t,d+v[2]*y],x=[f+v[0]*y,t,p+v[2]*y],S=[f+v[0]*y,n,p+v[2]*y],C=[u+v[0]*y,n,d+v[2]*y],w=[0,t-r,m,t-r,m,n-r,0,n-r];o?(v=v.map(e=>-e),this.quad(x,b,C,S,v,[w[2],w[3],w[0],w[1],w[6],w[7],w[4],w[5]])):this.quad(b,x,S,C,v,w),s.push({a:[u,d],b:[f,p],d:m,seg:_,g0:h,g1:g})}return s}geometry(e){let t=this.sets[e],n=new Me;return n.setAttribute(`position`,new m(t.pos,3)),n.setAttribute(`normal`,new m(t.nor,3)),n.setAttribute(`uv`,new m(t.uv,2)),n.setAttribute(`seg`,new m(t.seg,4)),n.setAttribute(`ident`,new m(t.ident,1)),n.setIndex(t.idx),n.computeBoundingSphere(),n.computeBoundingBox(),n}};function df(e,t){let n=e.length;return e.map(([r,i],a)=>{let[o,s]=e[(a+n-1)%n],[c,l]=e[(a+1)%n],u=Math.hypot(r-o,i-s)||1,d=Math.hypot(c-r,l-i)||1,f=[(i-s)/u,-(r-o)/u],p=[(l-i)/d,-(c-r)/d],m=Math.max(.35,1+f[0]*p[0]+f[1]*p[1]);return[r-(f[0]+p[0])*t/m,i-(f[1]+p[1])*t/m]})}function ff(e,t,n){return e.map(([e,r])=>[t[0]+(e-t[0])*n,t[1]+(r-t[1])*n])}function pf(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length],a=e[(n+2)%e.length],o=(i[0]-r[0])*(a[1]-i[1])-(i[1]-r[1])*(a[0]-i[0]);if(!(Math.abs(o)<1e-6)){if(t&&Math.sign(o)!==t)return!1;t=Math.sign(o)}}return!0}function mf(e,t,n,i){let a=0,o=[1,0];for(let e=0;e<t.length;e++){let n=t[e],i=t[(e+1)%t.length],s=r(n,i);s>a&&(a=s,o=[(i[0]-n[0])/s,(i[1]-n[1])/s])}let s=[-o[1],o[0]],c=t.map(e=>e[0]*o[0]+e[1]*o[1]),l=t.map(e=>e[0]*s[0]+e[1]*s[1]),u=Math.min(...c),d=Math.max(...c),f=Math.min(...l),p=Math.max(...l),m=p-f,h=d-u,g=(f+p)/2,_=h>m?u+m/2:(u+d)/2,v=h>m?d-m/2:(u+d)/2,y=m/2*Math.tan(i),b=c.map(e=>{let t=Math.min(v,Math.max(_,e));return[o[0]*t+s[0]*g,n+y,o[1]*t+s[1]*g]});e.part(of);for(let i=0;i<t.length;i++){let a=(i+1)%t.length,o=[t[i][0],n,t[i][1]],s=[t[a][0],n,t[a][1]],c=b[i],l=b[a],u=r(t[i],t[a]),d=Math.hypot(m/2,y);e.tri(o,s,l,[0,0,u,0,u,d]),Math.hypot(c[0]-l[0],c[2]-l[2])>.05&&e.tri(o,l,c,[0,0,u,d,0,d])}}function hf(e,t,n,r,i,a,o,s){let c=e.walls(t,n,r+(o===`flat`?a:0),i.base,nf,s);if(o===`flat`){if(a>0){let n=df(t,.32);e.walls(n,r,r+a,i.base,af,void 0,!0),e.part(af);for(let i=0;i<t.length;i++){let o=(i+1)%t.length,s=r+a;e.quad([t[i][0],s,t[i][1]],[n[i][0],s,n[i][1]],[n[o][0],s,n[o][1]],[t[o][0],s,t[o][1]],[0,1,0],[t[i][0],t[i][1],n[i][0],n[i][1],n[o][0],n[o][1],t[o][0],t[o][1]])}e.part(rf),e.cap(n,r)}else e.part(rf),e.cap(t,r)}else o===`pitched`&&mf(e,t,r,.42+i.seed*13.1%1*.22);return c}function gf(e,t,n,r,i){let a=Math.fround(i);for(let i of n){let n=Math.fround(i.d);if(n<3)continue;let o=Math.max(1,Math.floor(n/a+.5)),s=n/o,c=(i.b[0]-i.a[0])/i.d,l=(i.b[1]-i.a[1])/i.d,u=l,d=-c,f=Math.min(.5,s*.12);for(let n=0;n<o;n++){if(yd(e.bid,i.seg,n)!==1)continue;let a=n*s+f*.5+.05,p=(n+1)*s-f*.5-.05,m=t.base+i.g0+(i.g1-i.g0)*((n+.5)/o)+r-1.28,h=1.15,g=.62,_=.24,v=(e,t,n)=>[i.a[0]+c*e+u*t,n,i.a[1]+l*e+d*t];e.cur=[i.d,i.g0,i.g1,sf],e.id=e.bid*64+i.seg;let y=Math.hypot(h,g),b=[u*g/y,h/y,d*g/y],x=b.map(e=>-e),S=[a,0,p,0,p,y,a,y];e.quad(v(a,0,m),v(p,0,m),v(p,h,m-g),v(a,h,m-g),b,S),e.quad(v(a,0,m),v(a,h,m-g),v(p,h,m-g),v(p,0,m),x,[a,0,a,y,p,y,p,0]);let C=[a,y,p,y,p,y+_,a,y+_];e.quad(v(a,h,m-g),v(p,h,m-g),v(p,h,m-g-_),v(a,h,m-g-_),[u,0,d],C),e.quad(v(a,h,m-g),v(a,h,m-g-_),v(p,h,m-g-_),v(p,h,m-g),[-u,0,-d],C)}}}function _f(e){let t=0,n=0;for(let r=0;r<e.length;r++){let[i,a]=e[r],[o,s]=e[(r+1)%e.length],c=Math.hypot(o-i,s-a);c>t&&(t=c,n=-Math.atan2(s-a,o-i))}return n}function vf(e,t,n,r,i,a,o){let{p:s,h:c,center:l,area:u,type:d,base:f,top:p}=t;e.begin(n);let m=t.seed*31.3%1;if(e.offset=.012+.05*(t.seed*91.7%1),d===4&&s.length<=8&&pf(s)&&u<420)return hf(e,s,f,p-Math.min(3.2,c*.32),t,0,`pitched`,t.ground),t.flat=!1,0;let h=i?0:c<7?.5:1.05,g=Math.sqrt(u/Math.PI),_=c>70&&u>380&&g>9,v,y=h;if(!_)v=hf(e,s,f,p,t,h,`flat`,t.ground);else if(d===3||d===1){let n=p-c*(.3+.12*m),r=p-c*(.1+.05*m);v=hf(e,s,f,n,t,h,`flat`,t.ground),hf(e,ff(s,l,.8),n,r,t,h,`flat`),hf(e,ff(s,l,.58),r,p,t,h,`flat`)}else if(d===0){let n=m<.45,r=n?p-Math.min(14,c*.08):p;v=hf(e,s,f,r,t,n?0:h,`flat`,t.ground),n&&hf(e,ff(s,l,.9),r,p,t,2.4,`flat`),n&&(y=2.4),c>180&&m>.7&&a.boxes.push({x:l[0],y:p+2.4+9,z:l[1],w:.9,h:18,d:.9,a:0,tone:2})}else{let n=p-Math.min(6,c*.06);v=hf(e,s,f,n,t,h,`flat`,t.ground),hf(e,ff(s,l,.48),n,p,t,.6,`flat`),y=.6}if(!i&&r.ground===1&&r.G>3&&gf(e,t,v,r.G,r.bay),c>170&&m>.35&&a.beacons.push({x:l[0],y:p+2.6,z:l[1]}),i||c<9)return y;let b=p,x=_f(s),S=Math.cos(x),C=Math.sin(x),w=(e,t)=>[l[0]+e*S+t*C,l[1]-e*C+t*S],T=0;if(c>32&&u>520&&g>9){let e=g*(.5+o()*.35),t=g*(.36+o()*.28),n=3.4+o()*2.8,[r,i]=w((o()-.5)*g*.2,(o()-.5)*g*.2);a.boxes.push({x:r,y:b+n/2,z:i,w:e,h:n,d:t,a:x,tone:3}),T=e*.5;let s=1+Math.floor(o()*(u>1600?4:2)),c=o()<.5?-1:1;for(let e=0;e<s;e++){let t=1.3+o()*1.1,[n,r]=w(c*(T+t+1.2),(e-(s-1)/2)*(t*2.3));a.fans.push({x:n,y:b,z:r,r:t,h:2.6+o()*1.4})}}if(t.p.length&&g>6){let e=Math.min(7,Math.floor(u/240)+ +(o()<.5));for(let t=0;t<e;t++){let e=(o()-.5)*g*.95,t=(o()-.5)*g*.8;if(T&&Math.abs(e)<T+2&&Math.abs(t)<T)continue;let[n,r]=w(e,t),i=1.5+o()*3.2,s=1.2+o()*1.6;a.boxes.push({x:n,y:b+s/2,z:r,w:i,h:s,d:i*(.6+o()*.6),a:x+(o()<.3?Math.PI/2:0),tone:o()<.7?0:1})}}return d===1&&c>22&&c<90&&o()<.55&&g>7&&a.tanks.push({x:l[0]+(o()-.5)*g*.5,y:b+3.2,z:l[1]+(o()-.5)*g*.5,r:2.6+o()*1.4,h:4.2+o()*1.6}),y}var yf=700,bf=null;function xf(e){let t={};for(let[,n,r]of cd.matchAll(/uniform\s+(\w+)\s+(ortho\w+)\s*;/g))e[r]||(n===`sampler2D`?(bf??=new Re(new Uint8Array(4),1,1),bf.needsUpdate=!0,t[r]={value:bf}):t[r]={value:n===`vec3`?new z(1,1,1):n===`vec2`?new E(1,1):n===`vec4`?new B:0});return t}function Sf(e,t,r){let i=n(911),o=r?2:6,s=Array.from({length:o*o},()=>new uf),c={boxes:[],tanks:[],fans:[],beacons:[]},l=e.map(e=>Ud(e,Math.floor(e.seed*2**24),e.city??``)),u=Wd(l,e.map((e,t)=>{let n=a(Math.floor((e.center[0]+2850)/5700*o),0,o-1),u=a(Math.floor((e.center[1]+2850)/5700*o),0,o-1);return e.top-e.base+vf(s[u*o+n],e,t,l[t],r,c,i)})),d={focus:{value:new z},clearance:{value:0}},f={...xf(t),...d,fcData:{value:u}},p=(e,n,i,a=``)=>Ri(new Ae({roughness:.85,metalness:0}),t,{key:e+(r?`-lite`:``),mirror:i,uniforms:f,vertexPars:Kd,vertex:qd,fragmentPars:(r?`#define FC_LITE
`:``)+a+Jd,surface:n,roughness:`roughnessFactor=fcRough;`,metalness:`metalnessFactor=fcMetal;`,normal:$d,emissive:`totalEmissiveRadiance+=fcGlow;`,material:ef,ibl:``,occlusion:tf}),m=p(`facade`,Zd,`fcMirror`),h=p(`facade-far`,Zd,`fcMirror`,`#define FC_FAR
`),g=p(`facade-cut`,Zd,`fcMirror`,`#define FC_CUT
`),_=p(`roof`,Qd,`fcMirror`),v=!1,y=()=>{if(!v){v=!0,u.dispose();for(let e of[m,h,g])e.dispose()}};for(let e of[m,h,g])e.addEventListener(`dispose`,y);m.userData.facades=h.userData.facades=g.userData.facades=_.userData.facades=u;let b=[];for(let e of s)for(let t of[0,1]){if(!e.sets[t].idx.length)continue;let n=e.geometry(t),r=new Ne(n,t?_:m);if(r.castShadow=!0,r.receiveShadow=!0,r.name=t?`roofs`:`facades`,r.layers.enable(3),!t){let e=0;r.material=m,r.onBeforeRender=(t,i,a)=>{if(!a.isPerspectiveCamera||a.parent?.type===`CubeCamera`)return;let o=n.boundingBox.distanceToPoint(a.position)<yf;r.material=e++===0?g:o?d.clearance.value>0?g:m:h}}b.push(r)}return{meshes:b,material:m,uniforms:d,equipment:c}}function Cf(e,t){let n=new D,r=Ri(new Ae({roughness:.7,metalness:.2}),t,{key:`plant`,fragmentPars:`uniform float wet;`,surface:`
      vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
      float slat=fract(vWorld.y*4.);
      float fw=max(length(vec2(sx.y,sy.y))*4.,1e-3);
      float louvre=1.-smoothstep(.5-fw,.5+fw,abs(slat-.5)*2.)*(1.-smoothstep(.3,1.,fw));
      float plant=step(diffuseColor.g,.55)*step(.15,diffuseColor.g);
      float side=1.-abs(Nw.y);
      diffuseColor.rgb*=mix(1.,.72+.28*louvre,side*plant);
      vec2 gq=fract(vWorld.xz*1.6);
      float fwt=max(length(sx.xz)+length(sy.xz),1e-3)*1.6;
      float grille=(1.-smoothstep(.0,.08+fwt,min(gq.x,gq.y)))*(1.-smoothstep(.3,1.,fwt));
      diffuseColor.rgb*=mix(1.,.8-.2*grille,step(.9,Nw.y)*plant);
      diffuseColor.rgb*=1.-.3*wet;
    `,roughness:`roughnessFactor=mix(roughnessFactor,roughnessFactor*.5,wet);`});if(e.boxes.length){let t=new R(new de,r,e.boxes.length),i=new Ie,a=new V;e.boxes.forEach((e,n)=>{i.position.set(e.x,e.y,e.z),i.rotation.set(0,e.a,0),i.scale.set(e.w,e.h,e.d),i.updateMatrix(),t.setMatrixAt(n,i.matrix);let r=e.tone===0?[.42,.43,.42]:e.tone===1?[.2,.21,.22]:e.tone===2?[.6,.6,.6]:[.52,.51,.49];t.setColorAt(n,a.setRGB(r[0],r[1],r[2]))}),t.castShadow=t.receiveShadow=!0,t.layers.enable(3),n.add(t)}if(e.tanks.length){let r=wf([new H(1,1,1,12),new Ee(1.05,.5,12).translate(0,.75,0),new H(.75,.9,.6,6).translate(0,-.8,0)]),i=Ri(new Ae({color:new V(.13,.085,.055),roughness:.9}),t,{key:`tank`}),a=new R(r,i,e.tanks.length),o=new Ie;e.tanks.forEach((e,t)=>{o.position.set(e.x,e.y,e.z),o.scale.set(e.r,e.h,e.r),o.updateMatrix(),a.setMatrixAt(t,o.matrix)}),a.castShadow=!0,a.layers.enable(3),n.add(a)}if(e.fans.length){let t=wf([new H(1,1.04,1,16,1,!0).translate(0,.5,0),new H(1,1,.05,16).translate(0,1,0),new H(.55,.62,.45,16).translate(0,1.22,0)]),i=new R(t,r,e.fans.length),a=new Ie,o=new V(.4,.41,.4);e.fans.forEach((e,t)=>{a.position.set(e.x,e.y,e.z),a.scale.set(e.r,e.h,e.r),a.updateMatrix(),i.setMatrixAt(t,a.matrix),i.setColorAt(t,o)}),i.castShadow=i.receiveShadow=!0,i.layers.enable(3),n.add(i)}return n}function wf(e){let t=[],n=[],r=[];for(let i of e){let e=(i.index,i),a=t.length/3;t.push(...e.getAttribute(`position`).array),n.push(...e.getAttribute(`normal`).array);let o=e.index.array;for(let e=0;e<o.length;e++)r.push(o[e]+a)}let i=new Me;return i.setAttribute(`position`,new m(t,3)),i.setAttribute(`normal`,new m(n,3)),i.setIndex(r),i}function Tf(e,t){let n=new Me;n.setAttribute(`position`,new m(e.beacons.flatMap(e=>[e.x,e.y,e.z]),3));let r=new y(n,new ie({uniforms:{stamp:t.stamp,night:t.night},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(2600./(-p.z),2.,14.);
        }`,fragmentShader:`
        uniform float stamp;
        uniform float night;
        void main(){
          float d=length(gl_PointCoord-.5);
          float on=step(.45,fract(stamp*.5));
          gl_FragColor=vec4(vec3(1.,.08,.03)*exp(-d*d*40.)*on*(.4+3.*night),1.);
        }`}));return r.frustumCulled=!1,r}function Ef(e){let t=[],n=[],r=[],i=[],a=[],o=[],s=[];for(let c of e){let e=c.finish===1&&c.g.index?c.g.toNonIndexed():c.g,l=t.length/3,u=e.getAttribute(`position`),d=e.getAttribute(`normal`),f=e.getAttribute(`uv`);for(let e=0;e<u.count;e++)t.push(u.getX(e),u.getY(e),u.getZ(e)),n.push(d.getX(e),d.getY(e),d.getZ(e)),r.push(f?f.getX(e):0,f?f.getY(e):0),i.push(...c.color),a.push(c.rough,c.metal,c.glow,c.finish),o.push(+(e%3==0),+(e%3==1),+(e%3==2));if(e.index)for(let t=0;t<e.index.count;t++)s.push(e.index.getX(t)+l);else for(let e=0;e<u.count;e++)s.push(l+e)}let c=new Me;return c.setAttribute(`position`,new m(t,3)),c.setAttribute(`normal`,new m(n,3)),c.setAttribute(`uv`,new m(r,2)),c.setAttribute(`tint`,new m(i,3)),c.setAttribute(`mat`,new m(a,4)),c.setAttribute(`bary`,new m(o,3)),c.setIndex(s),c}var Df=[.66,.66,.64],Of=[.36,.37,.38],kf=[.45,.41,.33],Af=[.42,.41,.38],jf=[.02,.025,.03],Mf=[`needle`,`tower`,`empire`];function Nf(e,n,r){let i=e.landmarks?.find(e=>Mf.includes(e.kind));if(!i)return null;let[a,o]=t(e.center,i.point),s=[],c=(e,t,n=.5,r=0,i=0,a=0)=>(s.push({g:e,color:t,rough:n,metal:r,glow:i,finish:a}),e),l=(e,t,n,r,i=Df,a=0,o=.5,s=0,l=48,u=4)=>c(new H(e,t,n,l).translate(0,r,0),i,o,s,a,u),u=180;if(i.kind===`needle`){l(4.6,6.6,150,75,[.55,.55,.53],1);for(let e=0;e<3;e++){let t=e*Math.PI*2/3;for(let[e,n]of[[0,-1],[1,1]]){let r=new H(1.5,2.1,80,10);r.rotateZ(-n*.2),r.translate(11-e*4,e*76+40,0),r.rotateY(t),c(r,Df,.42,.1,1,4),c(new H(.6,.6,18,6).rotateZ(Math.PI/2).translate(9,112,0).rotateY(t+.5),Df,.42,.1,1,4)}}l(26,11,9,145,[.58,.59,.58],1,.4,.2),l(23.5,24.5,9,153.5,jf,2,.05,0,48,5),l(27.5,27.5,1.2,149,[.78,.76,.72],4),l(27.2,27.2,.9,158,[.78,.76,.72],4),l(27.5,23,2.2,159.6,[.72,.6,.36],1,.32,.65),l(14,27.5,6,163.5,[.72,.6,.38],1,.32,.65),l(8,14,4,168.5,[.62,.62,.6],1),l(.6,2.1,26,183,[.62,.62,.6],4),l(19,17,4,3,jf,2,.08,0,48,5),l(23,20,1,5.4,[.7,.68,.62],1),u=197}else if(i.kind===`tower`){for(let e=0;e<4;e++){let t=e*Math.PI/2+.4;c(new H(3.2,3.6,150,24).translate(Math.cos(t)*4.6,75,Math.sin(t)*4.6),Af,.88,0,1,3)}c(new C(17.8,32,24).translate(0,152,0),jf,.12,0,2,5),c(new te(19.4,3).translate(0,152,0),[.58,.56,.53],.32,.75,3,1),l(9,12,4,133,Af,1,.8,0,32,3),u=176}else{for(let[e,t,n,r]of[[92,58,76,38],[77,48,63,107],[58,45,148,212],[49,39,33,303],[36,30,27,333],[21,21,21,357]]){let i=r>290;c(new de(e,n,t).translate(0,r,0),kf,.78,0,i?5:1,2);for(let a=-3;a<4;a++)c(new de(e*.07,n-4,t+.6).translate(a*e*.126,r,0),[.07,.075,.08],.25,.4,i?5:6,6),c(new de(e+.6,n-4,t*.07).translate(0,r,a*t*.126),[.07,.075,.08],.25,.4,i?5:6,6)}l(5,9,36,385,[.52,.52,.5],5,.45,.4,24),l(.8,2,52,429,Of,4,.4,.7,12),u=458}let d=Ef(s);s.forEach(e=>e.g.dispose());let f=Ri(new Ae,r,{key:`landmark-`+i.kind,vertexPars:`attribute vec3 tint;attribute vec4 mat;attribute vec3 bary;varying vec3 vTint;varying vec4 vMat;varying vec3 vBary;varying float vHeight;`,vertex:`vTint=tint;vMat=mat;vBary=bary;vHeight=position.y;`,uniforms:{axis:{value:new E(a,o)}},fragmentPars:`
      varying vec3 vTint;varying vec4 vMat;varying vec3 vBary;varying float vHeight;
      uniform float night;uniform float daylight;uniform float minute;uniform vec3 skyIrr;uniform vec2 axis;
      float ribAngle(){return atan(vWorld.z-axis.y,vWorld.x-axis.x)/6.2831853+.5;}
      float lmGlass;float lmH;vec3 lmGlow;float lmRough;float lmMetal;
    `,surface:`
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
    `,roughness:`roughnessFactor=lmRough;`,metalness:`metalnessFactor=lmMetal;`,normal:`{
      vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
      vec3 nw=normalize(vWorldNormal);
      vec3 r1=cross(sy,nw),r2=cross(nw,sx);
      float det=dot(sx,r1);
      vec3 grad=sign(det)*(dFdx(lmH)*r1+dFdy(lmH)*r2);
      normal=normalize((viewMatrix*vec4(normalize(abs(det)*nw-grad),0.)).xyz);
    }`,emissive:`totalEmissiveRadiance+=lmGlow;`,material:`material.specularColor=mix(material.specularColor,vec3(.12),lmGlass);material.specularColorBlended=mix(material.specularColorBlended,vec3(.12),lmGlass);material.diffuseContribution*=1.-lmGlass*.95;`}),p=new Ne(d,f);p.castShadow=p.receiveShadow=!0,p.layers.enable(3);let h=n.height(a,o);p.position.set(a,h,o),i.kind===`empire`&&(p.rotation.y=.506),p.name=`landmark`;let g=new y(new Me().setAttribute(`position`,new m([a,h+u,o],3)),new ie({uniforms:{stamp:r.stamp,night:r.night},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(9000./(-p.z),3.,30.);
        }`,fragmentShader:`
        uniform float stamp;
        uniform float night;
        void main(){
          float d=length(gl_PointCoord-.5);
          float pulse=.55+.45*cos(stamp*3.4);
          gl_FragColor=vec4(vec3(1.,.1,.05)*exp(-d*d*30.)*pulse*(.5+5.*night),1.);
        }`}));return g.frustumCulled=!1,{mesh:p,beacon:g,point:[a,o],height:u,base:h}}function Pf(e,n,r,i,a){let o=r?.dem.span??5700,s=a?2048:4096,c=a?1024:2048,l=e=>t(n.center,e),u=e=>{let t=document.createElement(`canvas`);t.width=t.height=e;let n=t.getContext(`2d`,{alpha:!1,willReadFrequently:!1});return n.setTransform(e/o,0,0,e/o,e/2,e/2),{c:t,ctx:n}},d=(e,t)=>{if(t.length){e.moveTo(t[0][0],t[0][1]);for(let n=1;n<t.length;n++)e.lineTo(t[n][0],t[n][1])}},f=(e,t)=>{e.beginPath();for(let n of t)d(e,n.map(l)),e.closePath();e.fill()},p=e.roads.map(e=>e.map(l)),m=r&&r.pack.roadClass.length===e.roads.length?r.pack.roadClass:null,h=e=>p.filter((t,n)=>(m?m[n]:0)===e),g=(e,t,n,r)=>{e.strokeStyle=r,e.lineWidth=n;for(let n=0;n<t.length;n+=150){e.beginPath();for(let r of t.slice(n,n+150))d(e,r);e.stroke()}},_=[];if(r){let e=r.dem,t=e.n,n=e.span/(t-1),i=r.region,a=i.n,o=(e,t)=>{let n=Math.min(a-1.001,Math.max(0,(e/i.span+.5)*(a-1))),o=Math.min(a-1.001,Math.max(0,(t/i.span+.5)*(a-1))),s=Math.floor(n),c=Math.floor(o),l=n-s,u=o-c,d=r.mask;return d[c*a+s]*(1-l)*(1-u)+d[c*a+s+1]*l*(1-u)+d[(c+1)*a+s]*(1-l)*u+d[(c+1)*a+s+1]*l*u};for(let r=0;r<t-1;r++)for(let i=0;i<t-1;i++){let a=[e.data[r*t+i],e.data[r*t+i+1],e.data[(r+1)*t+i],e.data[(r+1)*t+i+1]];if(Math.max(...a)-Math.min(...a)>1)continue;let s=(i+.5)*n-e.span/2,c=(r+.5)*n-e.span/2;o(s,c)>70&&_.push([s-n/2,c-n/2,n])}}let v=e=>{if(_.length){e.beginPath();for(let[t,n,r]of _)e.rect(t-.5,n-.5,r+1,r+1);e.fill()}},{c:y,ctx:b}=u(s);b.fillStyle=`#747169`,b.fillRect(-o/2,-o/2,o,o),b.fillStyle=`#4f5f3c`,f(b,e.parks),b.fillStyle=`#2a3f49`,f(b,e.water),v(b),b.filter=`blur(`+Math.max(1,Math.round(s/1400))+`px)`,b.fillStyle=`rgba(20,22,26,0.42)`,b.beginPath();for(let e of i)d(b,e.p),b.closePath();b.fill(),b.filter=`none`,b.lineJoin=b.lineCap=`round`;for(let e of[0,1,2])g(b,h(e),(ot[e]+st)*2,`#878379`);g(b,h(4),ot[4]*2,`#a39a86`),g(b,h(5),5,`#5e544b`),g(b,h(5),.5,`#2c2a28`),g(b,h(3),ot[3]*2+2,`#6b6a64`);for(let e of[0,1,2])g(b,h(e),ot[e]*2,e===0?`#3f4143`:`#393b3e`);g(b,h(3),ot[3]*2,`#3b3d40`),a||(b.setLineDash([3,9]),g(b,h(1),.35,`rgba(214,176,70,0.75)`),b.setLineDash([]),g(b,h(2),.6,`rgba(214,176,70,0.7)`),g(b,h(3),.35,`rgba(230,230,220,0.55)`));let{c:x,ctx:S}=u(c);S.fillStyle=`#000`,S.fillRect(-o/2,-o/2,o,o),S.globalCompositeOperation=`lighter`,S.fillStyle=`#00ff00`,f(S,e.parks),S.lineJoin=S.lineCap=`round`,S.filter=`blur(1px)`;let C=[.5,.7,.85,.5,.3,0];for(let e=0;e<5;e++){let t=Math.round(C[e]*190);g(S,h(e),ot[e]*2+1.5,`rgb(0,0,${t})`)}S.filter=`none`,S.globalCompositeOperation=`source-over`,S.globalCompositeOperation=`lighter`,S.filter=`blur(`+Math.round(c/180)+`px)`,S.fillStyle=`#800000`,f(S,e.water),v(S),S.filter=`none`,S.fillStyle=`#7f0000`,f(S,e.water),v(S),S.globalCompositeOperation=`source-over`;let w=a?512:1024,{c:T,ctx:E}=u(w);E.fillStyle=`#000`,E.fillRect(-o/2,-o/2,o,o),E.lineJoin=`round`,E.fillStyle=E.strokeStyle=`#fff`;for(let[e,t,n]of[[16,30,14],[30,60,28],[60,120,50],[120,1/0,70]]){E.lineWidth=n,E.beginPath();for(let n of i)n.h<e||n.h>=t||(d(E,n.p),E.closePath());E.fill(),E.stroke()}let D=document.createElement(`canvas`);D.width=D.height=w;let O=D.getContext(`2d`);O.filter=`blur(2px)`,O.drawImage(T,0,0);let k=new we(y);k.colorSpace=Be,k.anisotropy=a?2:8;let A=new we(x);return A.anisotropy=2,{map:k,info:A,span:o,lean:new we(D)}}function Ff(e,t,n,r=0){let i=[],a=[],o=[];for(let r=0;r<=t;r++)for(let o=0;o<=t;o++){let s=(o/t-.5)*e,c=(r/t-.5)*e;i.push(s,n(s,c),c),a.push(o/t,1-r/t)}for(let e=0;e<t;e++)for(let n=0;n<t;n++){let r=e*(t+1)+n,i=r+1,a=r+t+1,s=a+1;o.push(r,a,i,i,a,s)}if(r){let e=[];for(let n=0;n<=t;n++)e.push(n);for(let n=1;n<=t;n++)e.push(n*(t+1)+t);for(let n=t-1;n>=0;n--)e.push(t*(t+1)+n);for(let n=t-1;n>=1;n--)e.push(n*(t+1));e.push(0);for(let t=0;t<e.length-1;t++){let n=e[t],s=e[t+1],c=i.length/3;for(let e of[n,s])i.push(i[e*3],i[e*3+1]-r,i[e*3+2]),a.push(a[e*2],a[e*2+1]);o.push(n,c,s,s,c,c+1)}}let s=new Me;return s.setAttribute(`position`,new m(i,3)),s.setAttribute(`uv`,new m(a,2)),s.setIndex(o),s.computeVertexNormals(),s}function If(e){let t={regionColor:{value:null},hasColor:{value:0}};return e&&new F().load(`/odyssey/geo/`+e.pack.region.color,e=>{e.colorSpace=Be,e.flipY=!1,e.anisotropy=4,e.needsUpdate=!0,t.regionColor.value=e,t.hasColor.value=1}),t}var Lf=`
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
`,Rf=`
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
`,zf=`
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
`,Bf=`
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
`,Vf=`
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
`;function Hf(e,t,n,r,i,a){let o=n?n.dem.n-1:64,s=r.span/2,c=Ff(r.span,o,(e,n)=>{let r=Math.min(1,Math.max(0,(Math.max(Math.abs(e),Math.abs(n))-(s-380))/360));return t.height(e,n)+(t.far(e,n)-t.height(e,n))*r*r*(3-2*r)},n?1.5:0),l=Ri(new Ae({map:r.map,roughness:.92}),i,{key:`ground`,mirror:`max(waterMask,puddleF*.8)`,uniforms:{groundData:{value:r.info},groundLean:{value:r.lean??null},...a,regionSpan:{value:n?.region.span??8e4}},fragmentPars:`const vec3 streetLamp=vec3(${e.lamp.map(e=>e.toFixed(3)).join(`,`)});uniform sampler2D groundData;uniform sampler2D groundLean;uniform sampler2D regionColor;uniform float hasColor;uniform float regionSpan;uniform float night;uniform float wet;uniform float daylight;float waterMask;vec3 waterN;float urbanFar;float photoA;float photoVegF;float asphaltF;float puddleF;float grassF;\n${cd}\n${Rf}\n${Bf}\n${Lf}\n${zf}\n${Vf}`,surface:`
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
    `,roughness:`roughnessFactor=mix(mix(.92-grassF*.02,.86,asphaltF*.6)*(1.-puddleF*.82)-wet*.3*asphaltF,sqrt(.002+seaLost*11.)+.05*wet,waterMask);`,normal:`normal=normalize(mix(normal,(viewMatrix*vec4(waterN,0.)).xyz,waterMask));`,emissive:`{
      float foot=footG;
      float near=smoothstep(380.,850.,dist);
      // the light pools throw onto pavements, forecourts and front gardens is the street mask a mip or two coarser
      float heads;
      vec3 pools=mix(streetLamp,lampPools(vWorld.xz,foot,26.,streetLamp,heads),near);
      float spill=max(0.,textureLod(groundData,vMapUv,2.3).b*1.6-gd.b);
      vec3 road=(gd.b*(.42*streetLamp+.58*pools)+spill*.55*pools)*(1.-waterMask);
      totalEmissiveRadiance+=(road*.024*(1.+wet*1.2)+streetLamp*heads*gd.b*.0035*near)*night;
      if(urbanFar>0.)totalEmissiveRadiance+=urbanFar*gridLights(vWorld.xz,foot)*streetLamp*mix(.16,.016,photoA)*${e.nightlife.toFixed(2)}*night*(1.-waterMask);
      if(waterMask>0.)totalEmissiveRadiance+=glitter(waterN,eyeDir,sunDir,vWorld.xz,stamp,foot)*cloudSun*2.5*waterMask*(1.-wet*.8);
    }`}),u=new Ne(c,l);return u.receiveShadow=!0,u.name=`terrain`,u}function Uf(e,t,n,r,i){let a=e?.region.span??8e4,o=e?e.region.n-1:128,s=a/o,c=Ff(a,o,e?(t,n)=>{let r=e.region,i=r.n-1,a=Math.min(i,Math.max(0,(t/r.span+.5)*i)),o=Math.min(i,Math.max(0,(n/r.span+.5)*i)),s=Math.min(i-1,Math.floor(a)),c=Math.min(i-1,Math.floor(o)),l=a-s,u=o-c,d=(e,t)=>r.data[t*r.n+e],f=d(s,c)*(1-l)*(1-u)+d(s+1,c)*l*(1-u)+d(s,c+1)*(1-l)*u+d(s+1,c+1)*l*u;return r.min+f/65535*(r.max-r.min)-e.dem.min}:()=>-1),l=c.index.array,u=c.getAttribute(`position`),d=[],f=n/2-s;for(let e=0;e<l.length;e+=3){let t=0;for(let n=0;n<3;n++){let r=l[e+n];Math.abs(u.getX(r))<f&&Math.abs(u.getZ(r))<f&&t++}t<3&&d.push(l[e],l[e+1],l[e+2])}c.setIndex(d);let m=null;e&&(m=new Re(e.mask,e.region.n,e.region.n,Fe,ee),m.magFilter=m.minFilter=p,m.needsUpdate=!0);let h={...r,regionMask:{value:m},inner:{value:n}},g=Ri(new Ae({roughness:.95}),t,{key:`region`,uniforms:h,vertexPars:`uniform float inner;varying vec2 vRegionUv;`,displace:`
      vRegionUv=vec2(position.x/${a.toFixed(1)}+.5,position.z/${a.toFixed(1)}+.5);
      float r2=dot(position.xz,position.xz);
      transformed.y-=r2/1.272e7;
    `,fragmentPars:`uniform sampler2D regionColor;uniform sampler2D regionMask;uniform float hasColor;uniform float wet;uniform float night;varying vec2 vRegionUv;float waterMask;vec3 waterN;float urban;const vec3 streetLamp=vec3(${i.lamp.map(e=>e.toFixed(3)).join(`,`)});\n${cd}\n${Rf}\n${Bf}\n${Lf}\n${zf}\n${Vf}`,surface:`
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
      float m=${e?`texture2D(regionMask,vRegionUv).r`:`0.`};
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
    `,roughness:`roughnessFactor=mix(.95,sqrt(.0036+seaLost*11.),waterMask);`,normal:`normal=normalize(mix(normal,(viewMatrix*vec4(waterN,0.)).xyz,waterMask));`,emissive:`totalEmissiveRadiance+=urban*streetLamp*.16*${i.nightlife.toFixed(2)}*night*(1.-waterMask);`}),_=new Ne(c,g);return _.frustumCulled=!1,_.name=`region`,_}function Wf(e,t,n){let r=e?.region.span??8e4,i=new De(r*.47,33e4,128,8).rotateX(-Math.PI/2),a=new Uint8Array(256);if(e){let t=e.region.n;for(let n=0;n<64;n++){let r=0,i=0;for(let a=-12;a<=12;a++){let o=(n+a/12)/64*Math.PI*2,s=Math.cos(o),c=Math.sin(o),l=.49/Math.max(Math.abs(s),Math.abs(c)),u=Math.round((.5+s*l)*(t-1)),d=Math.round((.5+c*l)*(t-1));r+=e.mask[d*t+u]/255,i++}a[n*4]=Math.round(r/i*255)}}let o=new Re(a,64,1,g,ee);o.wrapS=_e,o.magFilter=o.minFilter=p,o.needsUpdate=!0;let s={value:new V(.1,.11,.08)},c=e=>{let t=e?.image;if(!t?.width)return;let n=document.createElement(`canvas`);n.width=n.height=16;let r=n.getContext(`2d`);r.drawImage(t,0,0,16,16);let i=r.getImageData(0,0,16,16).data,a=0,o=0,c=0,l=0;for(let e=0;e<i.length;e+=4)i[e+2]>i[e]*1.6&&i[e+2]>60||(a+=i[e],o+=i[e+1],c+=i[e+2],l++);l&&s.value.setRGB(a/l/255,o/l/255,c/l/255,Be)},l=Ri(new Ae({roughness:.95}),t,{key:`horizon`,noShadow:!0,uniforms:{ringLand:s,ringWater:{value:o}},displace:`transformed.y=${(-(e?e.dem.min:0)).toFixed(2)}-dot(position.xz,position.xz)/1.2742e7;`,fragmentPars:`uniform vec3 ringLand;uniform sampler2D ringWater;uniform float wet;uniform float night;float waterMask;uniform float orthoOn;uniform vec3 orthoFade;uniform vec3 orthoMean;`,surface:`
      vec2 p=vWorld.xz;
      float az=atan(p.y,p.x)/6.2831853;
      waterMask=smoothstep(.15,.85,texture2D(ringWater,vec2(az,.5)).r);
      vec3 rl=orthoOn>.5?mix(ringLand*.78,orthoMean*.85,orthoFade.z):ringLand*.78;
      vec3 land=rl*(.85+.3*fbm(p*.00004));
      diffuseColor.rgb=mix(land*(1.-.25*wet),vec3(.006,.018,.03),waterMask);
    `,roughness:`roughnessFactor=mix(.95,.18,waterMask);`,emissive:`totalEmissiveRadiance+=vec3(1.,.7,.42)*.004*night*(1.-waterMask)*(.6+.8*fbm(vWorld.xz*.00006));`}),u=new Ne(i,l);return u.frustumCulled=!1,u.name=`horizon`,u.onBeforeRender=()=>{n.hasColor.value&&!u.userData.sampled&&(u.userData.sampled=!0,c(n.regionColor.value))},u}var Gf=`
uniform vec3 focus;
uniform float clearance;
float keepClear(vec3 c){
  if(clearance<=0.)return 1.;
  vec3 ray=focus-cameraPosition;
  float k=clamp(dot(c-cameraPosition,ray)/max(.01,dot(ray,ray)),0.,1.);
  float gap=distance(c,cameraPosition+k*ray);
  #ifdef USE_INSTANCING
  float r=max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)*.43);
  #else
  float r=1.;
  #endif
  return smoothstep(r+clearance*.55,r+clearance+1.5,gap);
}
`,Kf=5,qf={seattle:[.42,.14,.32,.12,0],dallas:[.28,.16,.05,.47,.04],nyc:[.38,.27,.03,.32,0],sf:[.32,.16,.16,.14,.22],chicago:[.4,.2,.05,.35,0]};function Jf(e,t){let n=qf[e.id];if(n)return n;let r=e.conifer;return t<34?[.3,.15,r,.4-r,.15]:[.45-r/2,.2,r,.35-r/2,0]}function Yf(e,n,r,i,a){let o=1400,s=document.createElement(`canvas`);s.width=s.height=o;let c=s.getContext(`2d`,{willReadFrequently:!0});c.setTransform(o/i,0,0,o/i,o/2,o/2),c.fillStyle=`#000`,c.fillRect(-i/2,-i/2,i,i),c.fillStyle=`#f00`,c.beginPath();for(let e of r){c.moveTo(e.p[0][0],e.p[0][1]);for(let[t,n]of e.p)c.lineTo(t,n);c.closePath()}c.fill(),c.beginPath();for(let r of e.water){let e=r.map(e=>t(n.center,e));if(e.length){c.moveTo(e[0][0],e[0][1]);for(let[t,n]of e)c.lineTo(t,n);c.closePath()}}c.fill(),c.strokeStyle=`#f00`,c.lineCap=`round`,e.roads.forEach((e,r)=>{let i=a?a[r]:0;c.lineWidth=ot[i]*2+1,c.beginPath(),e.forEach((e,r)=>{let[i,a]=t(n.center,e);r?c.lineTo(i,a):c.moveTo(i,a)}),c.stroke()});let l=c.getImageData(0,0,o,o).data;return(e,t)=>{let n=Math.floor((e/i+.5)*o),r=Math.floor((t/i+.5)*o);return n<0||r<0||n>=o||r>=o||l[(r*o+n)*4]>60}}function Xf(e,t,n){let r=!1;for(let i=0,a=e.length-1;i<e.length;a=i++)e[i][1]>n!=e[a][1]>n&&t<(e[a][0]-e[i][0])*(n-e[i][1])/(e[a][1]-e[i][1])+e[i][0]&&(r=!r);return r}function Zf(e,t,n,r){let i=r.slice();e>5.5&&(i[1]*=.3,i[4]*=.1,i[3]*=1.6),e<3&&(i[3]*=.3,i[1]*=1.5,i[4]*=1.6);let a=i.reduce((e,t)=>e+t,0),o=0,s=0;for(let e=0;e<Kf;e++)if(o+=i[e]/a,t<o){s=e;break}let c=.85+n*.3,l=s===2?(3.6*e+5)*c:s===4?9+6*n:s===3?(1.55*e+4)*c:s===1?(2.9*e+3)*c:(2.1*e+3.5)*c;return{kind:s,h:l,r:s===4?Math.min(e,3.4):s===2?Math.min(e,4.6):e}}function Qf(e,r,i,a,o,s,c,l){let u=a?.dem.span??5700,d=a&&a.pack.roadClass.length===e.roads.length?a.pack.roadClass:null,f=Yf(e,r,s,u,d),p=n(718),m=Jf(i,r.center[1]),h=[],g=a?.trees;if(g&&g.length>=3){let e=Math.round((c?6e3:18e3)*l),t=[];for(let n=0;n<g.length&&t.length<e;n+=3)t.push(n);let n=[0,1,2,3,4,5,6,7].map(e=>[Math.cos(e*Math.PI/4),Math.sin(e*Math.PI/4)]);for(let e of t){let t=g[e],r=g[e+1],i=g[e+2],a=Math.abs(Math.sin(t*12.9898+r*78.233)*43758.5453)%1;if(!hn(t,r,a)||Math.abs(t)>u/2-20||Math.abs(r)>u/2-20)continue;if(f(t,r)){let e=!1;for(let a of[2,3.5,5,Math.min(7,i)])for(let[i,o]of n)!e&&!f(t+i*a,r+o*a)&&(t+=i*a,r+=o*a,e=!0);if(!e)continue}let s=Zf(i,p(),p(),m);h.push({x:t,z:r,y:o.height(t,r),r:s.r,h:s.h,kind:s.kind,tone:p()})}return h}let _=Math.round((c?6500:24e3)*l),v=(e,t,n)=>{if(!hn(e,t,Math.abs(Math.sin(e*12.9898+t*78.233)*43758.5453)%1)||Math.abs(e)>u/2-20||Math.abs(t)>u/2-20||f(e,t))return;let r=Zf(3.4*n*(.7+p()*.6),p(),p(),m);h.push({x:e,z:t,y:o.height(e,t),r:r.r,h:r.h,kind:r.kind,tone:p()})};e.roads.forEach((e,n)=>{let i=d?d[n]:0;if(i>2)return;let a=e.map(e=>t(r.center,e)),o=ot[i]+st*.62,s=i===2?15:12;for(let e=1;e<a.length;e++){let[t,n]=a[e-1],[r,c]=a[e],l=Math.hypot(r-t,c-n);if(l<8)continue;let u=(c-n)/l,d=-(r-t)/l;for(let e=4+p()*6;e<l-3;e+=s+p()*8){if(p()>(i===0?.62:.5))continue;let a=e/l,s=p()<.5?1:-1;v(t+(r-t)*a+u*o*s,n+(c-n)*a+d*o*s,i===0?1:.9)}}});for(let n of e.parks){let e=n.map(e=>t(r.center,e));if(e.length<3)continue;let i=1/0,a=-1/0,o=1/0,s=-1/0;for(let[t,n]of e)i=Math.min(i,t),a=Math.max(a,t),o=Math.min(o,n),s=Math.max(s,n);let c=(a-i)*(s-o),l=Math.min(900,Math.round(c/180));for(let t=0;t<l;t++){let t=i+p()*(a-i),n=o+p()*(s-o);Math.sin(t*.021+r.center[0])*Math.sin(n*.017)+Math.sin(t*.006-n*.009)<.15||!Xf(e,t,n)||v(t,n,1.15)}}for(let e of s)if(!(e.type!==4||p()>.75))for(let t=0;t<2;t++){let t=p()*Math.PI*2,n=Math.sqrt(e.area)*.7+3+p()*5;v(e.center[0]+Math.cos(t)*n,e.center[1]+Math.sin(t)*n,1.05)}if(h.length>_){let e=h.length/_,t=[];for(let n=0;n<_;n++)t.push(h[Math.floor(n*e)]);return t}return h}var $f=512,ep=null;function tp(){ep??=np();let e=new Re(ep,$f,$f,g);return e.colorSpace=Be,e.flipY=!1,e.generateMipmaps=!0,e.minFilter=ge,e.magFilter=p,e.anisotropy=4,e.needsUpdate=!0,e}function np(){let e=$f,t=document.createElement(`canvas`);t.width=t.height=e;let r=t.getContext(`2d`,{willReadFrequently:!0}),i=n(4242),a=(e,t,n,i,a,o)=>{r.save(),r.translate(e,t),r.rotate(a),r.fillStyle=`rgb(${o},${o},${o})`,r.beginPath(),r.moveTo(0,0),r.quadraticCurveTo(i,n*.45,0,n),r.quadraticCurveTo(-i,n*.45,0,0),r.fill(),r.restore()},o=(e,t,n,o)=>{r.strokeStyle=`rgb(70,60,50)`,r.lineWidth=2;for(let n=0;n<5;n++){let n=i()*Math.PI*2;r.beginPath(),r.moveTo(e+128,t+128),r.lineTo(e+128+Math.cos(n)*80,t+128+Math.sin(n)*80),r.stroke()}for(let r=0;r<n;r++){let n=Math.sqrt(i())*108,r=i()*Math.PI*2,s=e+128+Math.cos(r)*n,c=t+128+Math.sin(r)*n,l=175+60*(.5-(Math.cos(r)*n+Math.sin(r)*n)/300)+i()*40-20;a(s,c,o*(.7+i()*.6),o*.42,i()*Math.PI*2,Math.max(120,Math.min(255,Math.round(l))))}};o(0,0,230,22),o(0,256,420,13);for(let e=0;e<46;e++){let e=264+i()*240,t=i()*40-10,n=(i()-.5)*.9,a=26+Math.floor(i()*18);for(let o=0;o<a&&(e+=Math.sin(n+o*.03)*3,t+=6,!(t>252));o++)for(let n of[-1,1]){let a=140+Math.round(i()*100);r.strokeStyle=`rgb(${a},${a},${a})`,r.lineWidth=2.4,r.beginPath(),r.moveTo(e,t),r.lineTo(e+n*(8+i()*7),t+6+i()*5),r.stroke()}}r.save(),r.translate(256,256),r.strokeStyle=`rgb(150,140,110)`,r.lineWidth=4,r.beginPath(),r.moveTo(128,252),r.quadraticCurveTo(136,128,128,6),r.stroke();for(let e=0;e<46;e++){let t=e/46,n=246-t*236,a=128+8*Math.sin(t*Math.PI)*(1-t),o=95*Math.sin(Math.min(1,t*1.25)*Math.PI*.95)+10;for(let e of[-1,1]){let t=170+Math.round(i()*70);r.strokeStyle=`rgb(${t},${t},${t})`,r.lineWidth=4,r.beginPath(),r.moveTo(a,n),r.quadraticCurveTo(a+e*o*.5,n-o*.15,a+e*o,n+o*.35),r.stroke()}}r.restore();let s=r.getImageData(0,0,e,e).data,c=new Uint8Array(s.length);for(let e=0;e<s.length;e+=4){let t=s[e+3];c[e+3]=t;let n=t<8?190:s[e];c[e]=c[e+1]=c[e+2]=n}return c}function rp(e){let t=[],r=[],i=[],a=[],o=[],s=n(91+e*17),c=e=>[e===1||e===2?.5:0,e===3||e===2?.5:0],l=(e,n,s,l,d,f,p,m=0)=>{let[h,g]=c(l),_=t.length/3,v=m?3:2;for(let c=0;c<v;c++)for(let l=0;l<2;l++){let u=l*2-1,_=c/(v-1)*2-1,y=e.clone().addScaledVector(n,u).addScaledVector(s,_);m&&(y.y-=m*(_+1)*(_+1)*.25),t.push(y.x,y.y,y.z),r.push(d.x,d.y,d.z),i.push(h+l*.5,g+(1-c/(v-1))*.5),a.push(f),o.push(p*(m?(_+1)/2:1))}let y=(e,t)=>_+e*2+t;for(let e=0;e<v-1;e++)u.push(y(e,0),y(e,1),y(e+1,0),y(e,1),y(e+1,1),y(e+1,0))},u=[],d=new z(0,1,0),f=e=>{let t=Math.abs(e.y)>.9?new z(1,0,0):d;return new z().crossVectors(t,e).normalize()};if(e===2){for(let e=0;e<3;e++){let n=e*Math.PI/3+.3,s=new z(Math.cos(n),0,Math.sin(n)),c=t.length/3;for(let e=0;e<4;e++){let n=e/3,c=.02+n*.98,l=(1-n)*.95+.04;for(let e of[-1,1]){let u=s.clone().multiplyScalar(l*e);t.push(u.x,c-(1-n)*.05,u.z);let d=new z(u.x,.45,u.z).normalize();r.push(d.x,d.y,d.z),i.push(.5+(e>0?.5:0),.5-n*.5),a.push(.35*(1-n)),o.push(.3+n*.7)}}for(let e=0;e<3;e++){let t=c+e*2;u.push(t,t+1,t+2,t+1,t+3,t+2)}}for(let e=0;e<4;e++){let t=e/3,n=.08+t*.8,r=(1-t)*.95+.08,i=Math.max(3,Math.round(5*(1-t)+3));for(let a=0;a<i;a++){let o=(a+s()*.6+e*.37)/i*Math.PI*2,c=new z(Math.cos(o),0,Math.sin(o)),u=c.clone().multiplyScalar(r*.55).setY(n),d=c.clone().multiplyScalar(r*.55).setY(-.05);l(u,f(c).multiplyScalar(.22+r*.28),d,1,c.clone().multiplyScalar(.8).setY(.6).normalize(),1-r,.6+t*.4,.05)}}}else if(e===4)for(let e=0;e<13;e++){let t=(e+s()*.4)/13*Math.PI*2,n=e%3==0?.55:e%3==1?.2:-.15,r=new z(Math.cos(t),n,Math.sin(t)).normalize(),i=r.clone().multiplyScalar(.5).setY(.92+r.y*.45),a=r.clone().multiplyScalar(.5);l(i,f(new z(r.x,0,r.z)).multiplyScalar(.36),a,2,new z(0,1,0).addScaledVector(r,.4).normalize(),.2,1,.5)}else{let t=e===3?24:e===1?18:20,n=e===1?3:0,r=e===3?.62:e===1?1.55:.95,i=e===1?.72:1;for(let a=0;a<t;a++){let o=a<t*.78,c=1-2*(a+.5)/t,u=Math.sqrt(1-c*c),d=a*2.39996+s()*.4,p=new z(Math.cos(d)*u,c*.9+.05,Math.sin(d)*u).normalize(),m=o?.62+s()*.25:.25+s()*.3,h=new z(p.x*m*i,p.y*m*r,p.z*m*i),g=new z(h.x/(i*i),h.y/(r*r),h.z/(i*i)).normalize(),_=g.clone().lerp(new z(s()-.5,s()-.5,s()-.5),.35).normalize(),v=f(_),y=new z().crossVectors(_,v),b=s()*Math.PI,x=(e===3?.64:.6)*(o?1:.85);l(h,v.clone().multiplyScalar(Math.cos(b)).addScaledVector(y,Math.sin(b)).multiplyScalar(x*i),y.clone().multiplyScalar(Math.cos(b)).addScaledVector(v,-Math.sin(b)).multiplyScalar(x*Math.min(1.25,r)),n,g,1-m,o?1:.5)}}let p=new Me;return p.setAttribute(`position`,new m(t,3)),p.setAttribute(`normal`,new m(r,3)),p.setAttribute(`uv`,new m(i,2)),p.setAttribute(`aShade`,new m(a,1)),p.setAttribute(`aSway`,new m(o,1)),p.setIndex(u),p.computeBoundingSphere(),p}function ip(e){let t=[new H(e===4?.55:.62,1,1,6,1,!0).translate(0,.5,0)];if(e!==2&&e!==4)for(let e=0;e<3;e++){let n=new H(.25,.5,.9,5,1,!0).translate(0,.45,0);n.rotateZ(.55+e*.08),n.rotateY(e*Math.PI*2/3+.4),n.translate(0,.92,0),t.push(n)}let n=ap(t);return t.forEach(e=>e.dispose()),n}function ap(e){let t=[],n=[],r=[],i=0;for(let a of e){let e=a.getAttribute(`position`),o=a.getAttribute(`normal`);for(let r=0;r<e.count;r++)t.push(e.getX(r),e.getY(r),e.getZ(r)),n.push(o.getX(r),o.getY(r),o.getZ(r));let s=a.index;for(let e=0;e<s.count;e++)r.push(i+s.getX(e));i+=e.count}let a=new Me;return a.setAttribute(`position`,new m(t,3)),a.setAttribute(`normal`,new m(n,3)),a.setIndex(r),a}var op=[[[.1,.16,.045],[.12,.17,.05],[.085,.145,.045],[.13,.165,.06]],[[.095,.15,.055],[.115,.16,.065],[.09,.14,.06],[.125,.155,.065]],[[.045,.085,.045],[.052,.092,.05],[.04,.075,.042],[.058,.09,.048]],[[.085,.13,.045],[.1,.14,.055],[.08,.12,.045],[.115,.145,.06]],[[.11,.15,.055],[.12,.155,.06],[.1,.14,.05],[.13,.16,.065]]];function sp(e,t,n){let r=new D,i=tp(),a=(e,r)=>Ri(new Ae({map:i,alphaTest:.5,roughness:.78,side:2,alphaToCoverage:!0}),t,{key:e,uniforms:n,vertexPars:`attribute float aShade;attribute float aSway;varying float vShade;varying float vHeight;uniform float stamp;uniform vec2 wind;`+Gf,displace:`
        vShade=aShade;
        vHeight=position.y;
        #ifdef USE_INSTANCING
        vec3 origin=instanceMatrix[3].xyz;
        float scaleY=length(instanceMatrix[1].xyz);
        #else
        vec3 origin=vec3(0.);
        float scaleY=1.;
        #endif
        transformed*=keepClear(origin);
        // the whole crown leans with the gusts, each card flutters on its own
        vec2 wd=length(wind)>.01?normalize(wind):vec2(.94,.34);
        float ph=origin.x*.043+origin.z*.061;
        float gust=.55+.45*sin(stamp*.37+ph*.3);
        float lean=(sin(stamp*1.05+ph)*.6+sin(stamp*1.9+ph*1.7)*.25+.5)*gust;
        float hy=max(0.,position.y+${r===2||r===4?`0.`:`1.`});
        transformed.xz+=wd*lean*.035*hy*hy/max(scaleY,1.)*${r===4?`6.`:`3.`};
        float fl=sin(stamp*(5.3+aSway*2.)+dot(position,vec3(13.1,7.7,11.3))+ph);
        transformed+=normal*fl*.03*aSway;
      `,fragmentPars:`varying float vShade;varying float vHeight;uniform float daylight;
#define lightLum dot(cloudSun,vec3(.2,.7,.1))`,surface:`
        // crisp alpha-tested edges that keep their coverage in the distance (alpha sharpened by its own gradient)
        diffuseColor.a=clamp((diffuseColor.a-.5)/max(fwidth(diffuseColor.a),1e-4)+.5,0.,1.);
        float inner=1.-vShade;
        diffuseColor.rgb*=(.5+.5*inner)*(${r===2||r===4?`1.`:`.82+.22*smoothstep(-.8,.6,vHeight)`});
        diffuseColor.rgb*=.9+.2*fbm(vWorld.xz*.7+vWorld.y);
      `,emissive:`
        float back=pow(max(0.,dot(-eyeDir,lightDir)),4.);
        float thin=.35+.65*inner;
        vec3 leafT=diffuseColor.rgb*vec3(.8,1.,.45);
        totalEmissiveRadiance+=leafT*(back*.5+.06)*thin*daylight*lightLum;
        totalEmissiveRadiance+=diffuseColor.rgb*cloudAmb*.25*(.5+.5*inner);
      `,normal:`normal=normalize(vNormal);`,occlusion:`reflectedLight.indirectDiffuse*=.4+.6*inner;reflectedLight.directDiffuse*=.55+.45*inner;reflectedLight.indirectSpecular*=.35;`}),o=Array.from({length:Kf},(e,t)=>a(`leaf`+t,t)),s=Array.from({length:Kf},(e,t)=>rp(t)),c=Array.from({length:Kf},(e,t)=>ip(t)),l=Ri(new Ae({color:new V(.12,.095,.075),roughness:.95}),t,{key:`trunk`,uniforms:n,vertexPars:Gf,displace:`#ifdef USE_INSTANCING
transformed*=keepClear(instanceMatrix[3].xyz+vec3(0.,3.,0.));
#endif`,surface:`diffuseColor.rgb*=.8+.4*fbm(vWorld.xz*3.+vWorld.y*vec2(.3,7.));`}),u=new Map;for(let t of e){let e=t.kind+`:`+ +(t.r>=4.5)+`:`+Math.floor((t.x+2850)/712)+`:`+Math.floor((t.z+2850)/712),n=u.get(e);n||u.set(e,n=[]),n.push(t)}let d=new Ie,f=new V;for(let e of u.values()){let t=e[0].kind,n=new R(s[t],o[t],e.length),i=new R(c[t],l,e.length);e.forEach((e,r)=>{let a=t===2||t===4,o=t===2?e.h*.12:t===4?e.h*.82:Math.max(2.2,e.h-e.r*(t===3?1.3:t===1?2.6:1.9)),s=t===2?e.h-o:t===4?e.r*.9:t===1?e.r*1.05:e.r;d.position.set(e.x,e.y+o+(a?0:s*(t===3?.55:t===1?1.4:.85)),e.z),d.rotation.set(0,e.tone*6.28,0),d.scale.set(e.r,s,e.r),d.updateMatrix(),n.setMatrixAt(r,d.matrix);let c=op[t],l=c[Math.floor(e.tone*97)%c.length],u=.85+e.tone*7.31%1*.3;n.setColorAt(r,f.setRGB(l[0]*u,l[1]*u,l[2]*u)),d.position.set(e.x,e.y-.3,e.z),d.rotation.set(0,e.tone*6.28,0);let p=t===2?.3+e.h*.012:t===4?.24:.16+e.r*.035;d.scale.set(p,o+(t===4?.4:a?1:e.r*.3),p),d.updateMatrix(),i.setMatrixAt(r,d.matrix)});let a=e[0].r>=4.5;for(let e of[n,i])e.castShadow=a,e.receiveShadow=!0,e.layers.enable(3),e.computeBoundingSphere(),r.add(e);n.name=`canopy`}return r}var cp={};function lp(e,n,r,i,a,o,s,c,l){let u=performance.now(),d=e=>{let t=performance.now();cp[e]=(cp[e]??0)+t-u,u=t},f=ud(a,s,c);e.add(md(s));let p=cf(i,n.center,(n.landmarks??[]).map(e=>t(n.center,e.point)),r,o,c);d(`footprints`);let m=Pf(i,n,a,p,c);d(`paint`);let h=If(a),g=Hf(r,o,a,m,s,h);g.layers.enable(3),e.add(g);let _=Uf(a,s,m.span,h,r);_.layers.set(5),e.add(_);let v=Wf(a,s,h);v.layers.set(5),e.add(v),d(`terrain`);let y=Sf(p,s,c);d(`buildings`),e.add(...y.meshes),e.add(Cf(y.equipment,s)),y.equipment.beacons.length&&e.add(Tf(y.equipment,s));let b=Qf(i,n,r,a,o,p,c,l.trees);d(`plant`),e.add(sp(b,s,y.uniforms)),d(`trees`);let x=Nf(n,o,s);x&&e.add(x.mesh,x.beacon);let S=qt(s,r.ranges);return S.layers.set(5),e.add(S),{facade:y.uniforms,landmark:x?{point:x.point,height:x.height,base:x.base}:null,span:m.span,imagery:f}}var up=e({CityView:()=>bp,attachControls:()=>xp,sceneInstant:()=>dp});function dp(e){let t=e.net.offer;return rt(_n(t.id,t.center).utcOffset,e.day,e.minute,e.start)}var fp=new z,pp=e=>e*e*e*(e*(e*6-15)+10),mp=(e,t,n)=>e+Math.atan2(Math.sin(t-e),Math.cos(t-e))*n,hp=(e,t)=>Math.imul(e^t,16777619)>>>0,gp=(e,t)=>{for(let n=0;n<t.length;n++)e=hp(e,t.charCodeAt(n));return e},_p=e=>{let t=0x811c9dc5;for(let n of e.places)(n.kind===`home`||n.kind===`work`)&&(t=hp(gp(t,n.id),Math.round(n.point[0])*73856093+Math.round(n.point[1])));return t},vp=e=>{if(!e||e.kind!==`reach`)return 0;let t=hp(gp(0x811c9dc5,e.id),e.points.length);t=hp(t,Math.round(e.limit*100));let n=0;for(let t of e.minutes)Number.isFinite(t)&&(n+=t);return hp(t,Math.round(n*10))||1},yp=(e,t)=>{for(let n of e)if(n.kind===t)return n},bp=class{scene=new ze;camera=new fe(43,1,1.1,14e3);ground;light;life;profile;target=new z;look=new z;distance=5e3;radius=2500;yaw=.05;direction=.05;pitch=.53;elevation=.8;fov=43;operation=`overview`;quality;far=new fe(43,1,30,36e4);overlay=new ze;routes;pins;post;governor;facade;landmark;imagery=null;anchors=-1;reachKey=0;lookArgs={contrast:1,saturation:1,punch:1,split:0,key:.18,range:[.7,1.5,.75]};poseLow=[new z,0,0,0,43];poseHigh=[new z,0,0,0,43];w=0;h=0;span=1800;origin=new z;lastInput;compact;reduced=matchMedia(`(prefers-reduced-motion: reduce)`).matches;labels;aspect=1;point=new z;travelerXY=[0,0];lifeFrame;flight=null;sunCarry=null;configured=!1;departed=!1;constructor(e,t,n){this.lastInput=e,this.compact=n,this.labels=t;let r=new URLSearchParams(location.search).get(`quality`);this.governor=new yn(n,r);let i=this.governor.tier;this.quality=i.name,this.ground=new at(e.world??null);let a=e.net.offer;this.profile=_n(a.id,a.center),this.light=new nn(this.profile,a.center,this.scene,n,i),this.post=new un(i),this.post.sky=this.light.maps.lut.texture;let o=lp(this.scene,a,this.profile,e.geo,e.world??null,this.ground,this.light.uniforms,n,i);this.facade=o.facade,this.landmark=o.landmark,this.imagery=o.imagery,this.far.layers.set(5),this.life=Cu({scene:this.scene,net:e.net,geo:e.geo,world:e.world??null,ground:this.ground,compact:n,reducedMotion:this.reduced,taxis:this.profile.taxis,env:this.light.uniforms}),this.lifeFrame={presence:e.presence,routes:e.routes,minute:e.minute,weekend:!1,stamp:0,delta:0,camera:this.camera,target:this.target,distance:this.distance,street:!1,daylight:1,wet:!1},this.routes=new td(this.ground,n),this.pins=new sd(this.ground,n),this.overlay.add(this.routes.group,this.pins.group)}get instant(){return dp(this.lastInput)}approach(){return this.w||this.resetCamera(),(-this.direction*180/Math.PI%360+360)%360}groundAt(e,t){return this.ground.height(e,t)}placeOf(e){return this.lastInput.places.find(t=>t.id===e)??null}resetCamera(){let{places:e}=this.lastInput,t=[e.find(e=>e.kind===`home`),e.find(e=>e.kind===`work`)].filter(e=>!!e).map(e=>e.point);t.length||t.push(...e.map(e=>e.point)),!t.length&&this.pins.xy.length&&t.push(...this.pins.xy),t.length||t.push([0,0]);let n=t[0],r=t[t.length-1],i=n[0]-r[0],o=n[1]-r[1];this.span=Math.max(850,Math.hypot(i,o));let s=(n[0]+r[0])/2,c=(n[1]+r[1])/2;this.origin.set(s,this.groundAt(s,c)+34,c),this.direction=Math.hypot(i,o)>1?Math.atan2(-o,i):0,Math.abs(this.direction)>Math.PI*.51&&(this.direction+=this.direction<0?Math.PI:-Math.PI),this.direction+=this.profile.id===`seattle`?Math.PI+.17:.22,this.radius=a(this.span*1.92/this.aspect,1050,4150),this.elevation=this.aspect<1?.91:this.compact?.75:.58,this.look.copy(this.origin);let l=[...t,...this.routes.active];this.aspect<.93&&(this.direction+=Math.PI*.26);let u=Math.cos(this.direction),d=Math.sin(this.direction),f=l.map(([e,t])=>u*e-d*t),p=l.map(([e,t])=>d*e+u*t),m=(Math.max(...f)+Math.min(...f))/2,h=(Math.max(...p)+Math.min(...p))/2,g=m*u+h*d,_=-m*d+h*u;this.look.set(g,this.groundAt(g,_)+30,_);let v=(this.aspect>2.2?.259:.29)*this.aspect,y=this.compact?.215:.237,b=f.map((e,t)=>{let n=p[t]-h;return n*Math.cos(this.elevation)+Math.max(Math.abs(e-m)/v,Math.abs(n*Math.sin(this.elevation)+30)/y)});this.radius=Math.max(this.radius*(this.routes.active.length?.6:1),a(Math.max(...b),940,5350)),this.radius=Math.min(this.radius,5350)}interrupt(){if(!this.flight)return;let e=this.flight;this.flight=null,this.light.uniforms.veil.value=0,e.show(),e.resolve(!1)}jump(e,t){this.operation=`free`,this.look.set(e,this.groundAt(e,t)+12,t),this.radius=430,this.elevation=.88}command(e){if(this.interrupt(),e===`in`||e===`out`){this.zoom(e===`in`?.65:1.52);return}if(e===`home`||e===`work`||e.startsWith(`place:`)){let t=e.startsWith(`place:`)?this.placeOf(e.slice(6)):this.lastInput.places.find(t=>t.kind===e);t&&this.jump(t.point[0],t.point[1]);return}if(e===`north`){this.operation=`free`,this.direction=0,this.elevation=1.23;return}if(e===`landmark`&&!this.landmark)return;let t=e;if(this.operation=t,(t===`overview`||t===`orbit`)&&this.resetCamera(),t===`orbit`&&(this.elevation=.52,this.radius=Math.min(this.radius,2260)),(t===`follow`||t===`street`)&&(this.look.copy(this.point),this.elevation=t===`follow`?.99:.36,this.radius=t===`follow`?174:12),t===`landmark`&&this.landmark){let e=this.landmark.height>300,[t,n]=this.landmark.point;this.look.set(t,this.landmark.base+(e?190:90),n),this.radius=e?820:450,this.elevation=.35}}rotate(e,t){this.interrupt(),this.operation!==`follow`&&this.operation!==`street`&&(this.operation=`free`),this.direction-=e*.006,this.elevation=a(this.elevation+t*.004,.12,1.535)}pan(e,t){this.interrupt(),this.operation=`free`;let n=this.radius*.78/Math.max(1,this.h);this.look.x=a(this.look.x-(e*Math.cos(this.direction)+t*Math.sin(this.direction))*n,-2240,2240),this.look.z=a(this.look.z-(-e*Math.sin(this.direction)+t*Math.cos(this.direction))*n,-2240,2240),this.look.y=this.groundAt(this.look.x,this.look.z)+30}zoom(e){this.interrupt(),this.radius=a(this.radius*e,10,4400),this.operation===`orbit`&&(this.operation=`free`)}arrive(e,t={}){let n=typeof e==`object`&&e?e:null,r=typeof e==`number`?e:t.duration??7.5;return this.fly(1,r,n,t.hold??0)}depart(e=5.5){return this.fly(-1,e,null,0)}get arrival(){if(!this.flight)return+!this.departed;let e=this.flight.t;return this.flight.direction===1?e:1-e}get flying(){return!!this.flight}fly(e,t,n,r){this.interrupt(),e===1&&(this.resetCamera(),this.operation=`overview`);let i,o,s=new Promise(e=>i=e),c=new Promise(e=>o=e),l=[this.target.clone(),this.distance,this.yaw,this.pitch,this.fov];if(n){let e=this.ground.datum,t=new z(n.target[0],n.target[1]-e,n.target[2]),r=new z(n.position[0],n.position[1]-e,n.position[2]).clone().sub(t),i=r.length();l=[t,i,Math.atan2(r.x,r.z),Math.asin(a(r.y/i,-1,1)),n.fov]}else e===1&&(l=this.high());this.target.copy(l[0]),e===1&&(this.distance=l[1],this.yaw=l[2],this.pitch=l[3],this.fov=l[4]),this.flight={direction:e,t:0,hold:this.reduced?0:r,duration:this.reduced?.001:Math.max(.5,t),from:l,resolve:i,done:s,show:o,shown:c,drawn:!1,pose:!!n},this.sunCarry=n?.date===void 0?null:{utc:n.date,blend:0},this.departed=!1;let u=this;return{direction:e,get progress(){return u.arrival},done:s,shown:c}}high(e=[new z,0,0,0,43]){return e[0].set(this.look.x*.6,this.groundAt(this.look.x*.6,this.look.z*.6)+40,this.look.z*.6),e[1]=9500,e[2]=this.direction-.75,e[3]=1.38,e[4]=43,e}stepFlight(e){let t=this.flight;if(!t.drawn)return;if(t.hold>0){t.hold-=e;return}t.t=Math.min(1,t.t+e/t.duration);let n=this.poseLow;n[0].copy(this.look),n[1]=this.radius,n[2]=this.direction,n[3]=this.elevation;let r=t.from,a=t.direction===1?n:this.high(this.poseHigh),o=t.direction===1?1-(1-pp(t.t))**1.6:pp(t.t)**1.4;this.target.lerpVectors(r[0],a[0],o),this.distance=Math.exp(i(Math.log(r[1]),Math.log(a[1]),o)),this.yaw=mp(r[2],a[2],o),this.pitch=i(r[3],a[3],o**.7),this.fov=i(r[4],a[4],pp(Math.min(1,t.t*1.6))),t.t>=1&&(this.flight=null,this.departed=t.direction===-1,t.resolve(!0))}label(e,t,n,r){if(!e)return;fp.set(t[0],this.groundAt(t[0],t[1])+n,t[1]).project(this.camera);let i=this.w*(fp.x+1)*.5,a=this.h*(1-fp.y)*.5,o=fp.z<1&&fp.z>0&&i>=r&&i<=this.w-r&&a>=r&&a<this.h-8;e.hidden=!o,o&&(e.style.transform=`translate3d(`+i.toFixed(1)+`px,`+a.toFixed(1)+`px,0)`)}sunInstant(e,t){let n=dp(e),r=this.sunCarry;if(!r)return n;if(this.flight||(r.blend=Math.min(1,r.blend+t/2.5)),r.blend>=1||this.reduced)return this.sunCarry=null,n;let i=r.blend*r.blend*(3-2*r.blend);return r.utc+(n-r.utc)*i}render(e,t,n,r,o,s){this.lastInput=t;let{minute:c}=t;if(!n||!r)return;this.configured||=(e.shadowMap.enabled=!0,e.shadowMap.type=1,e.shadowMap.autoUpdate=!1,!0),this.governor.sample(s)&&(this.post.setTier(this.governor.tier),this.quality=this.governor.tier.name);let l=this.w!==n||this.h!==r;l&&(this.w=n,this.h=r,this.aspect=n/r,this.camera.aspect=this.far.aspect=this.aspect);let u=this.routes.update(t.routes,this.reduced?0:s,t.tint),d=t.overlays;this.pins.update((d&&yp(d,`pins`))??null);let f=d&&yp(d,`reach`),p=vp(f);p!==this.reachKey&&(this.reachKey=p,this.post.reach?.texture.dispose(),this.post.reach=f?nd(f.points,f.minutes,f.limit):null);let m=_p(t);if(this.anchors!==m||(l||u)&&this.operation===`overview`&&!this.flight){let e=this.anchors===-1&&!this.flight;this.anchors=m,this.resetCamera(),this.operation!==`follow`&&this.operation!==`street`&&!this.flight?this.operation=`overview`:this.flight||this.command(this.operation),e&&!this.flight&&(this.target.copy(this.look),this.distance=this.compact?this.radius:Math.min(this.radius*2.2,5600),this.yaw=this.direction+(this.compact?0:.53),this.pitch=this.compact?this.elevation:1.34)}let h=it(t.day,t.start)>=5;this.light.set(this.sunInstant(t,s),c,t.wet,this.reduced?0:o,this.reduced?0:s);let g=t.presence,_=this.life.traveler,v=_.position.lengthSq()>0,y=v?_.position.x:g.point[0],b=v?_.position.z:g.point[1],x=v?_.riding:!g.wait&&(g.via===`rail`||g.via===`bus`||g.via===`car`);if(this.point.set(y,this.groundAt(y,b)+(this.operation===`street`?1.65:2.55),b),(this.operation===`orbit`||this.operation===`landmark`&&!this.reduced)&&(this.direction+=s*.12),this.operation===`follow`||this.operation===`street`){this.look.copy(this.point);let e=v?_.moving:!g.wait;if(this.operation===`street`&&e){let[e,t]=g.ahead,n=(v?_.heading+Math.PI:Math.atan2(g.point[0]-e,g.point[1]-t))+(x?.41:0);this.direction=n+Math.PI*2*Math.round((this.yaw-n)/(Math.PI*2))}}if(this.flight)this.stepFlight(s);else{let e=this.reduced?1:1-Math.exp(-s*4.8);this.target.lerp(this.look,this.operation===`street`?.9:this.operation===`follow`?.7:e);let t=Math.max(32,27/this.aspect),n=this.operation===`street`&&x,r=n?Math.max(t,this.radius*2.72):this.radius;this.distance=i(this.distance,r,e),n&&(this.distance=Math.max(this.distance,t*.92)),this.yaw=i(this.yaw,this.direction,e),this.pitch=i(this.pitch,n?Math.max(.54,this.elevation):this.elevation,e),this.fov=i(this.fov,43,e)}let S=this.distance*Math.cos(this.pitch);this.camera.position.set(Math.sin(this.yaw)*S,this.distance*Math.sin(this.pitch),Math.cos(this.yaw)*S).add(this.target);let C=this.groundAt(this.camera.position.x,this.camera.position.z)+(this.operation===`street`?1.2:3);this.camera.position.y<C&&(this.camera.position.y=C),this.camera.lookAt(this.target),this.camera.fov=this.fov;let w=this.camera.position.y-this.groundAt(this.camera.position.x,this.camera.position.z);this.camera.near=a(Math.min(this.distance*.02,w*.4),.3,60),this.camera.far=Math.max(4e3,Math.hypot(this.camera.position.x,this.camera.position.z)+4300+this.camera.position.y*1.4),this.camera.updateProjectionMatrix(),this.camera.updateMatrixWorld(),this.far.position.copy(this.camera.position),this.far.quaternion.copy(this.camera.quaternion),this.far.fov=this.camera.fov,this.far.updateProjectionMatrix(),this.far.updateMatrixWorld(),this.light.uniforms.veil.value=this.flight&&!this.flight.pose?a((this.camera.position.y-1500)/7e3)**1.2:0,this.light.observer=this.camera.position.y+this.ground.datum,this.light.focus=Math.max(50,this.distance),this.facade.focus.value.copy(this.target),this.facade.clearance.value=this.operation===`street`&&this.distance<120?x?3.2:1.38:0;let T=this.lifeFrame;T.presence=g,T.routes=t.routes,T.minute=c,T.weekend=h,T.stamp=o,T.delta=s,T.distance=this.distance,T.street=this.operation===`street`,T.daylight=this.light.daylight,T.wet=t.wet,this.life.update(T);let E=this.labels;for(let e=0;e<t.places.length;e++)this.label(E.places[e],t.places[e].point,1,1);if(this.travelerXY[0]=y,this.travelerXY[1]=b,this.label(E.traveler,this.travelerXY,2.6,4),this.operation===`landmark`||this.distance<100||this.flight){for(let e of E.places)e&&(e.hidden=!0);E.traveler&&(E.traveler.hidden=!0)}E.traveler&&this.distance<=130&&(E.traveler.hidden=!0);for(let e=t.places.length;e<E.places.length;e++){let t=E.places[e];t&&(t.hidden=!0)}this.routes.group.visible=this.distance>130&&this.operation!==`landmark`&&!this.flight,this.routes.frame(this.distance,this.light.night),this.pins.group.visible=!this.flight;let D=this.governor.tier,O=!this.compact&&D.cascades&&this.distance<1300&&!this.flight,k=this.light.sun;k.shadow.intensity=+!!O,k.shadow.camera.far=a(this.distance*2.6,160,1600),k.shadow.normalBias=a(this.distance*.0035,.06,.6),k.shadow.bias=-a(this.distance*12e-7,6e-5,4e-4),this.light.uniforms.csmOn.value=+!!O;let A=this.operation===`street`||this.operation===`follow`?this.operation===`street`?9:24:a(this.distance*.045,24,170);this.light.probe?.at.set(this.target.x,this.groundAt(this.target.x,this.target.z)+A,this.target.z),this.light.probeHeight=A,this.light.prepare(e,o,!0),this.post.grade=this.flight?.pose?Math.min(1,this.flight.t*1.5):1,this.post.mirrors=!this.flight&&this.distance<3200,this.post.environment=this.light.probe?.ready?this.light.probe.cube.texture:null;let j=this.operation===`street`&&!this.flight&&this.distance<80,M=n/1440*e.getPixelRatio();this.post.focus.set(j?this.distance:0,M*4.2,M*9);let N=this.lookArgs,P=this.light.look;N.contrast=P.contrast,N.saturation=P.saturation,N.punch=P.punch,N.split=P.split,N.key=.18*(1-.4*this.light.wet),N.range[0]=.7,N.range[1]=1.5-.4*this.light.night,N.range[2]=.75,this.post.setLook(N);let F=e.getPixelRatio();this.post.begin(e,Math.round(n*F),Math.round(r*F));let ee=e.autoClear;e.autoClear=!1,e.shadowMap.needsUpdate=!1,e.render(this.scene,this.far),e.clearDepth(),e.shadowMap.needsUpdate=O,e.render(this.scene,this.camera),e.shadowMap.needsUpdate=!1;let I=this.post.reach;I&&this.flight&&(this.post.reach=null);let te=this.post.grade,ne=te<1?Math.exp(i(Math.log(this.light.handover),Math.log(this.light.exposure),te)):this.light.exposure;this.post.finish(e,ne,o,this.light.wet,this.light.night,n,r,this.camera,this.flight||this.distance>3600?0:a(this.distance*.02,1.2,30)),this.post.reach=I,this.pins.frame(this.post.depth,this.light.night),(this.routes.group.visible||this.pins.group.visible)&&e.render(this.overlay,this.camera),e.autoClear=ee,this.flight&&!this.flight.drawn&&(this.flight.drawn=!0,this.flight.show())}destroy(){this.interrupt(),this.imagery?.dispose(),this.life.dispose(),this.light.dispose(),this.post.reach?.texture.dispose(),this.post.dispose(),this.routes.dispose(),this.pins.dispose(),s(this.scene),s(this.overlay)}};function xp(e,t,n){let r=new Map,i=0,o=()=>{let[e,t]=Array.from(r.values());return Math.hypot(e[0]-t[0],e[1]-t[1])};return e.oncontextmenu=e=>e.preventDefault(),e.onpointerdown=t=>{e.setPointerCapture(t.pointerId),r.set(t.pointerId,[t.clientX,t.clientY]),r.size===2&&(i=o())},e.onpointermove=e=>{let a=r.get(e.pointerId);if(!a)return;r.set(e.pointerId,[e.clientX,e.clientY]);let s=e.clientX-a[0],c=e.clientY-a[1];if(r.size===2){let e=o();e>1&&i>1&&t.zoom(i/e),i=e,t.pan(s*.5,c*.5)}else e.shiftKey||e.buttons===2||e.buttons===4?t.pan(s,c):t.rotate(s,c);n(t.operation)},e.onlostpointercapture=e=>r.delete(e.pointerId),e.onwheel=e=>{e.preventDefault(),t.zoom(Math.exp(a(e.deltaY,-200,200)*.0018)),n(t.operation)},e.ondblclick=()=>{t.command(`overview`),n(t.operation)},()=>{e.oncontextmenu=e.onpointerdown=e.onpointermove=e.onlostpointercapture=e.onwheel=e.ondblclick=null}}export{xp as n,up as r,bp as t};