import { orthoGLSL } from './imagery'
import { PER_ROW, TEXELS } from './facade'

/** A 3×5 capital alphabet for shop signs: random strings of it read as lettering, never as a real name. */
const LETTERS = [
  ['.#.', '#.#', '###', '#.#', '#.#'], ['##.', '#.#', '##.', '#.#', '##.'], ['.##', '#..', '#..', '#..', '.##'],
  ['##.', '#.#', '#.#', '#.#', '##.'], ['###', '#..', '##.', '#..', '###'], ['###', '#..', '##.', '#..', '#..'],
  ['#.#', '#.#', '###', '#.#', '#.#'], ['###', '.#.', '.#.', '.#.', '###'], ['#.#', '#.#', '##.', '#.#', '#.#'],
  ['#..', '#..', '#..', '#..', '###'], ['#.#', '###', '###', '#.#', '#.#'], ['##.', '#.#', '#.#', '#.#', '#.#'],
  ['###', '#.#', '#.#', '#.#', '###'], ['##.', '#.#', '##.', '#..', '#..'], ['##.', '#.#', '##.', '#.#', '#.#'],
  ['.##', '#..', '.#.', '..#', '##.'], ['###', '.#.', '.#.', '.#.', '.#.'], ['#.#', '#.#', '#.#', '#.#', '###'],
  ['#.#', '#.#', '.#.', '.#.', '.#.'],
]
const GLYPHS = LETTERS.map((rows) => {
  const bits = rows.join('')
  let v = 0
  for (let i = 0; i < 15; i++) if (bits[i] === '#') v |= 1 << i
  return v + 'u'
})

/** Per-building facade data (facade.ts) fetched once per vertex and handed to the fragment stage flat. */
export const facadeVertexPars = /* glsl */ `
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
`
export const facadeVertex = /* glsl */ `
{
  int id=int(ident+.5)/64;
  ivec2 c=ivec2((id-(id/${PER_ROW})*${PER_ROW})*${TEXELS},id/${PER_ROW});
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
`

export const facadeFragmentPars = /* glsl */ `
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
${orthoGLSL}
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
const uint FC_GLYPHS[${GLYPHS.length}]=uint[${GLYPHS.length}](${GLYPHS.join(',')});
float fcGlyph(uint g,vec2 c){
  if(c.x<0.||c.x>=3.||c.y<0.||c.y>=5.)return 0.;
  uint bit=uint(floor(c.x))+3u*uint(4.-floor(c.y));
  return float((FC_GLYPHS[g%${GLYPHS.length}u]>>bit)&1u);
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
`

/** Decoding shared by the wall and roof programs: clearance cut, facade data, occupancy. */
const prelude = /* glsl */ `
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

`
const coda = /* glsl */ `
albedo*=1.-.35*wet*(1.-fcGlass);
fcRough=mix(fcRough,fcRough*.55,wet*(1.-fcGlass));
diffuseColor.rgb=albedo;
`

/** Facade surface. Every wall is drawn from the facade data: a storey and bay grid re-cut per wall segment, openings
 * with real depth (jambs, heads and sills shaded by the sun, frames, mullions), glass that reflects the environment
 * with Fresnel and shows an interior behind it (room box, ceiling lights, furniture, blinds), shopfronts, lobbies and
 * entrances at the pavement, cornices and string courses, material detail by class and weathering. Detail is
 * scaled to the pixel: past a few pixels per window only box-filtered averages remain. */
export const facadeSurface = prelude + /* glsl */ `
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
` + coda

/** Roof surface: membranes, ballast, decks and planted roofs, the aerial photograph on low roofs, parapets,
 * shingled pitched roofs. */
export const roofSurface = prelude + /* glsl */ `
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
` + coda

export const facadeNormal = /* glsl */ `
{
#ifdef FC_FAR
  vec3 nw=fcN;
#else
  vec3 nw=normalize(mix(fcN,fcBumpN(fcN,fcH,1.),fcBumpK));
#endif
  normal=normalize((viewMatrix*vec4(nw,0.)).xyz);
}
`
/** Glass reflectance. three's image-based specular reads the dielectric \`specularColor\` (direct light reads the
 * blended one), so both carry the coating. */
export const facadeMaterial = /* glsl */ `
material.specularColor=mix(material.specularColor,fcF0,fcGlass);
material.specularColorBlended=mix(material.specularColorBlended,fcF0,fcGlass);
material.diffuseContribution*=1.-fcGlass*.97;
`
export const facadeOcclusion = /* glsl */ `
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
`
