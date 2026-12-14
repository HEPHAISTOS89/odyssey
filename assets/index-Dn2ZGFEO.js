const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/Builders-CvnfKHjd.js","assets/react-qcLBchCG.js","assets/rolldown-runtime-DRW34idl.js","assets/metro-cache-DjuvdCa8.js","assets/world-DVOWTgby.js","assets/people-BRTjilpo.js","assets/engine-9mcpwwOf.js","assets/metro-CbG1lyRK.js","assets/life-CeQwCQJW.js","assets/metros-DdmpmGdD.js","assets/Persona-B74UMkiH.js","assets/trash-BGUD9Hsz.js","assets/Opportunity-DJhQYARV.js","assets/tokens-BvV99bDk.js","assets/City-D0OoOHeg.js","assets/World-BLxdlVjq.js","assets/three-webgl-D9b3g_-x.js","assets/three-core-B0nWyMos.js","assets/scene-input-dghNfQvQ.js","assets/city-5oVHJdQM.js","assets/Results-Cfy0MBDp.js"])))=>i.map(i=>d[i]);
import{n as e,r as t,t as n}from"./react-qcLBchCG.js";import{o as r}from"./three-webgl-D9b3g_-x.js";import{$ as i,A as a,At as o,Ct as s,Dn as c,Hn as l,Kn as u,L as d,Nn as f,On as p,Pn as m,S as h,Sn as g,U as _,Un as v,Wn as y,X as b,bt as x,ct as S,d as C,et as ee,f as te,fn as ne,kn as re,ln as ie,o as ae,ot as w,p as oe,s as se,st as ce,un as le,x as ue,xn as de,yn as fe,yt as pe,z as me}from"./three-core-B0nWyMos.js";import{a as he,n as ge,o as T,r as E,s as _e}from"./world-DVOWTgby.js";import{a as ve,c as D,d as ye,f as be,i as O,l as k,o as xe,s as A,t as Se,u as Ce}from"./metro-cache-DjuvdCa8.js";import{i as we,t as Te}from"./people-BRTjilpo.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var Ee=e=>(e.match(/\d+[xX]\d+|[A-Z]?[a-z]+|[A-Z]|\d+/g)??[]).join(`-`).toLowerCase();function De(e,t,n=[]){if(t==null)throw Error(`[lucide]: iconNode is required when icon name is used`);return{name:Ee(e),size:24,node:t,...n.length>0?{aliases:n}:{}}}var Oe=e=>{let t=``,n=!1;for(let r of e)r===`-`||r===`_`||r<=` `?n=t.length>0:(t.length===0?t+=r.toLowerCase():t+=n?r.toUpperCase():r,n=!1);return t},ke=e=>{let t=Oe(e);return t.charAt(0).toUpperCase()+t.slice(1)},Ae=(...e)=>{let t=new Set;for(let n of e)if(typeof n==`string`)for(let e of n.split(/\s+/))e&&t.add(e);return[...t].join(` `)},j={xmlns:`http://www.w3.org/2000/svg`,width:24,height:24,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":2,"stroke-linecap":`round`,"stroke-linejoin":`round`};function je(e){return e!=null}function Me(e,t={}){let n=t.attributeNames??{},r=e=>n[e]??e,i=e.size??e.width??j.width,a=e.size??e.height??j.height,o=e.aliases?.filter(e=>typeof e==`string`&&e.trim()!==``).map(e=>`lucide-${e}`)??[],s=[...e.name?[`lucide-${e.name}`]:[],...o],c=t.className?.split(` `).filter(Boolean)??[],l=t.includeDefaultClasses===!1?Ae(...c):Ae(`lucide`,...s,...c),u=t.strokeWidth??j[`stroke-width`];if(t.absoluteStrokeWidth){let n=Number(u)*Number(e.size??e.width??j.width)/Number(t.size??t.width??j.width);Number.isFinite(n)&&(u=n)}return[`svg`,{...Object.entries(j).reduce((e,[t,n])=>(e[r(t)]=n,e),{}),...`color`in t&&t.color&&{[r(`stroke`)]:t.color},...`size`in t&&je(t.size)&&{[r(`width`)]:t.size,[r(`height`)]:t.size},...`width`in t&&je(t.width)&&{[r(`width`)]:t.width},...`height`in t&&je(t.height)&&{[r(`height`)]:t.height},[r(`stroke-width`)]:u,...l&&{[r(`class`)]:l},[r(`viewBox`)]:`0 0 ${i} ${a}`,...t.hasA11yProp===!1?{[r(`aria-hidden`)]:`true`}:{},...`attributes`in t&&t.attributes},e.node.map(e=>{let[n,i,a]=e,o=t.nonScalingStroke?{[r(`vector-effect`)]:`non-scaling-stroke`,...i}:i;return a?[n,o,a]:[n,o]})]}function Ne(e,t={}){return Me(e,{...t,attributeNames:{...t.attributeNames,class:`className`,"stroke-width":`strokeWidth`,"stroke-linecap":`strokeLinecap`,"stroke-linejoin":`strokeLinejoin`,"vector-effect":`vectorEffect`}})}var Pe=e=>{if(typeof e!=`object`||!e)return!1;for(let t in e)if(Object.prototype.hasOwnProperty.call(e,t)&&(t.startsWith(`aria-`)||t===`role`||t===`title`)&&e[t]!=null)return!0;return!1},M=t(),Fe=(0,M.createContext)({}),Ie=()=>(0,M.useContext)(Fe),Le=(0,M.forwardRef)(({color:e,size:t,width:n,height:r,strokeWidth:i,absoluteStrokeWidth:a,nonScalingStroke:o,className:s=``,children:c,iconNode:l=[],icon:u={node:l,aliases:[],size:24},...d},f)=>{let{size:p=24,strokeWidth:m=2,absoluteStrokeWidth:h=!1,nonScalingStroke:g=!1,color:_=`currentColor`,className:v=``}=Ie()??{},y=Pe(d),[b,x,S=[]]=Ne(u,{color:e??_,width:n??t??p,height:r??t??p,strokeWidth:i??m,absoluteStrokeWidth:a??h,nonScalingStroke:o??g,className:Ae(v,s),hasA11yProp:y,attributes:d});return(0,M.createElement)(b,{ref:f,...x},[...S.map(([e,t])=>(0,M.createElement)(e,t)),...Array.isArray(c)?c:[c]])});function N(e,t=[],n=[]){let r=typeof e==`string`?De(e,t,n):e,i=(0,M.forwardRef)(({className:e,...t},n)=>(0,M.createElement)(Le,{ref:n,icon:r,className:e,...t}));return r.name&&(i.displayName=ke(r.name)),i}var Re={name:`arrow-right`,size:24,node:[[`path`,{d:`M5 12h14`,key:`1ays0h`}],[`path`,{d:`m12 5 7 7-7 7`,key:`xquz4c`}]]};Re.node;var ze=N(Re),Be={name:`arrow-up-right`,size:24,node:[[`path`,{d:`M7 7h10v10`,key:`1tivn9`}],[`path`,{d:`M7 17 17 7`,key:`1vkiza`}]]};Be.node;var Ve=N(Be),He={name:`circle-play`,size:24,node:[[`path`,{d:`M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z`,key:`kmsa83`}],[`circle`,{cx:`12`,cy:`12`,r:`10`,key:`1mglay`}]],aliases:[`play-circle`]};He.node;var Ue=N(He),We={name:`columns-2`,size:24,node:[[`rect`,{width:`18`,height:`18`,x:`3`,y:`3`,rx:`2`,key:`afitv7`}],[`path`,{d:`M12 3v18`,key:`108xh3`}]],aliases:[`columns`]};We.node;var Ge=N(We),Ke={name:`plus`,size:24,node:[[`path`,{d:`M5 12h14`,key:`1ays0h`}],[`path`,{d:`M12 5v14`,key:`s699le`}]]};Ke.node;var qe=N(Ke),Je={name:`rotate-ccw`,size:24,node:[[`path`,{d:`M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`,key:`1357e3`}],[`path`,{d:`M3 3v5h5`,key:`1xhq8a`}]]};Je.node;var Ye=N(Je),Xe={name:`x`,size:24,node:[[`path`,{d:`M18 6 6 18`,key:`1bl5f8`}],[`path`,{d:`m6 6 12 12`,key:`d8bk6v`}]]};Xe.node;var Ze=N(Xe),Qe=e(),$e={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},P=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},et=new pe(-1,1,1,-1,0,1),tt=new class extends se{constructor(){super(),this.setAttribute(`position`,new a([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new a([0,2,0,0,2,0],2))}},nt=class{constructor(e){this._mesh=new ce(tt,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,et)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},rt=class extends P{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof g?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=f.clone(e.uniforms),this.material=new g({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new nt(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},it=class extends P{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},at=class extends P{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},ot=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new l);this._width=n.width,this._height=n.height,t=new u(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:d}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new rt($e),this.copyPass.material.blending=0,this.timer=new re}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}it!==void 0&&(r instanceof it?n=!0:r instanceof at&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new l);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},st=class extends P{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new te}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},ct={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new te(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},lt=class e extends P{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new l(256,256):new l(e.x,e.y),this.clearColor=new te(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new u(i,a,{type:d,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new u(i,a,{type:d,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new u(i,a,{type:d,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let o=ct;this.highPassUniforms=f.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new g({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let s=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(s[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new l(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new v(1,1,1),new v(1,1,1),new v(1,1,1),new v(1,1,1),new v(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=f.clone($e.uniforms),this.blendMaterial=new g({uniforms:this.copyUniforms,vertexShader:$e.vertexShader,fragmentShader:$e.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new te,this._oldClearAlpha=1,this._basic=new S,this._fsQuad=new nt(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new l(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new g({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new l(.5,.5)},direction:{value:new l(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new g({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};lt.BlurDirectionX=new l(1,0),lt.BlurDirectionY=new l(0,1);var ut={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},dt=class extends P{constructor(){super(),this.isOutputPass=!0,this.uniforms=f.clone(ut.uniforms),this.material=new ie({name:ut.name,uniforms:this.uniforms,vertexShader:ut.vertexShader,fragmentShader:ut.fragmentShader}),this._fsQuad=new nt(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},oe.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},F=Math.PI/180,I=6360,ft=Date.UTC(2026,6,15,1,20);function L([e,t]){return[Math.cos(e*F)*Math.cos(t*F),Math.sin(t*F),-Math.sin(e*F)*Math.cos(t*F)]}function pt([e,t,n]){let r=Math.hypot(e,t,n);return[Math.atan2(-n,e)/F,Math.asin(t/r)/F]}function mt([e,t]){let n=e*F,r=t*F;return{east:[-Math.sin(n),0,-Math.cos(n)],north:[-Math.cos(n)*Math.sin(r),Math.cos(r),Math.sin(n)*Math.sin(r)],up:L([e,t])}}var ht=e=>e/864e5+2440587.5;function gt(e){return((280.46061837+360.98564736629*(ht(e)-2451545))%360+360)%360}function _t(e){let t=ht(e)-2451545,n=280.46+.9856474*t,r=(357.528+.9856003*t)*F,i=(n+1.915*Math.sin(r)+.02*Math.sin(2*r))*F,a=(23.439-4e-7*t)*F;return{ra:Math.atan2(Math.cos(a)*Math.sin(i),Math.cos(i))/F,dec:Math.asin(Math.sin(a)*Math.sin(i))/F}}function vt(e){let{ra:t,dec:n}=_t(e);return[((t-gt(e))%360+540)%360-180,n]}function yt(e){return L(vt(e))}function bt(e,t){let n=yt(e),r=L(t);return Math.asin(Math.max(-1,Math.min(1,n[0]*r[0]+n[1]*r[1]+n[2]*r[2])))/F}function xt(e,t){let[n,r]=[e[0]*F,e[1]*F],[i,a]=[t[0]*F,t[1]*F],o=Math.sin(i-n)*Math.cos(a),s=Math.cos(r)*Math.sin(a)-Math.sin(r)*Math.cos(a)*Math.cos(i-n),c=Math.sin((a-r)/2)**2+Math.cos(r)*Math.cos(a)*Math.sin((i-n)/2)**2;return{bearing:(Math.atan2(o,s)/F%360+360)%360,angle:2*Math.asin(Math.min(1,Math.sqrt(c)))}}function St(e,t,n){let[r,i]=[e[0]*F,e[1]*F],a=t*F,o=Math.asin(Math.sin(i)*Math.cos(n)+Math.cos(i)*Math.sin(n)*Math.cos(a));return[((r+Math.atan2(Math.sin(a)*Math.sin(n)*Math.cos(i),Math.cos(n)-Math.sin(i)*Math.sin(o)))/F%360+540)%360-180,o/F]}var Ct=`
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
`,wt=`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,Tt=`
${Ct}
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
}`,Et=`
${Ct}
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
}`,Dt=`
${Ct}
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
}`;function Ot(e){let t=(e,t)=>new u(e,t,{type:d,format:o,minFilter:i,magFilter:i,depthBuffer:!1,generateMipmaps:!1,wrapS:C,wrapT:C}),n=t(256,64),r=t(32,32),a=t(64,16),s=[[n,Tt,{}],[r,Et,{transmittanceTable:{value:n.texture},albedo:{value:.3}}],[a,Dt,{transmittanceTable:{value:n.texture},scatteringTable:{value:r.texture}}]],c=new nt,l=e.getRenderTarget();for(let[t,n,r]of s){let i=new g({uniforms:{...r},vertexShader:wt,fragmentShader:n,depthTest:!1});c.material=i,e.setRenderTarget(t),c.render(e),i.dispose()}return e.setRenderTarget(l),c.dispose(),{targets:{transmittance:n,scattering:r,irradiance:a},transmittance:n.texture,scattering:r.texture,irradiance:a.texture,dispose(){n.dispose(),r.dispose(),a.dispose()}}}function kt(e,t){let n=(e,t)=>.2126*h.fromHalfFloat(e[t*4])+.7152*h.fromHalfFloat(e[t*4+1])+.0722*h.fromHalfFloat(e[t*4+2]),r=e=>Math.max(e,0)**1.2*.9+.08*Math.min(1,Math.max(0,(e+.15)/.45));try{let i=new Uint16Array(1024),a=new Uint16Array(256);e.readRenderTargetPixels(t.targets.transmittance,0,0,256,1,i),e.readRenderTargetPixels(t.targets.irradiance,0,0,64,1,a);let o=Array.from({length:256},(e,t)=>n(i,t)),s=Array.from({length:64},(e,t)=>n(a,t));if(!(o[0]>.5&&s[63]>.01)||o.some(Number.isNaN))return r;let c=6360,l=6460,u=Math.sqrt(l*l-c*c),d=(e,t)=>{let n=Math.min(e.length-2,Math.max(0,Math.floor(t))),r=Math.min(1,Math.max(0,t-n));return e[n]*(1-r)+e[n+1]*r};return e=>{let t=-6360*e+Math.sqrt(c*c*(e*e-1)+l*l);return d(o,(t-100)/(u-100)*255)*Math.max(e,0)*Math.min(1,Math.max(0,(e+.0047)/.0094))+d(s,(e*.5+.5)*63)}}catch{return r}}var At=Math.PI/180,jt=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),R=e=>(e=jt(e),e*e*(3-2*e)),Mt=e=>(e=jt(e),e*e*e*(e*(6*e-15)+10)),Nt=(e,t,n)=>e+(((t-e)%360+540)%360-180)*n;function Pt(e,t){let n=I+e,r=Math.max(.5,-t)*At,i=I*I-n*n*Math.cos(r)**2;if(i<=0)return Math.acos(I/n);let a=n*Math.sin(r)-Math.sqrt(i);return Math.atan2(a*Math.cos(r),n-a*Math.sin(r))}function Ft(e,t,n={}){let r=xt(t,e.at),i=r.angle>.035?(r.bearing+180)%360:20,a=n.heading??i;if(n.heading===void 0&&n.sun&&n.sun.elevation>-4){let e=n.sun.azimuth+180,t=e-50,r=e+50,o=e=>Math.abs(((e-i)%360+540)%360-180);a=(o(t)<o(r)?t:r+360)%360}let o={start:e,target:t,heading:a,end:e};return o.end={...Lt({...o,end:{...e,altitude:n.altitude??2.4,pitch:n.pitch??-21,fov:n.fov??52}},1)},o}var It=(e,t,n)=>{let r=new v(...e),i=new v(...t),a=r.angleTo(i);if(a<1e-7)return t;let o=Math.sin(a),s=r.multiplyScalar(Math.sin((1-n)*a)/o).add(i.multiplyScalar(Math.sin(n*a)/o));return[s.x,s.y,s.z]};function Lt(e,t){let{start:n,end:r,target:i}=e,a=Math.exp(Math.log(n.altitude)+(Math.log(r.altitude)-Math.log(n.altitude))*Mt(t)),o=Math.log(a),s=R((Math.log(3e3)-o)/(Math.log(3e3)-Math.log(350))),c=R((Math.log(350)-o)/(Math.log(350)-Math.log(r.altitude))),l=-90+58*s+(r.pitch+32)*c,u=R(s*1.35),d=Nt(n.heading,e.heading,u),f=3*(1-R((t-.72)/.28))/I,p=St(i,d+180,Pt(a,l)+f),m=pt(It(L(n.at),L(p),R(t/.5))),h=R(s*1.35+.02)-u,g=jt(-(((e.heading-n.heading)%360+540)%360-180)*h*4,-9,9)*Math.sin(Math.PI*u),_=R(t/.32);return{at:m,altitude:a,heading:(d%360+360)%360,pitch:l,roll:g,fov:n.fov+(r.fov-n.fov)*(.55*s+.45*c),cx:n.cx+(.5-n.cx)*_,cy:n.cy+(.5-n.cy)*_}}var Rt=new w,zt=new v,z=new v,Bt=new v;function Vt(e,t,n,r){let i=mt(e.at),a=new v(...i.north),o=new v(...i.east),s=new v(...i.up),c=e.heading*At,l=e.pitch*At,u=e.roll*At,d=a.clone().multiplyScalar(Math.cos(c)).addScaledVector(o,Math.sin(c)),f=d.clone().multiplyScalar(Math.cos(l)).addScaledVector(s,Math.sin(l));z.copy(d).multiplyScalar(-Math.sin(l)).addScaledVector(s,Math.cos(l)),zt.crossVectors(f,z),z.multiplyScalar(Math.cos(u)).addScaledVector(zt,Math.sin(u)),zt.crossVectors(f,z).normalize(),z.normalize(),Bt.copy(f).negate(),Rt.makeBasis(zt,z,Bt),t.quaternion.setFromRotationMatrix(Rt),t.position.copy(s).multiplyScalar(1+e.altitude/I),t.fov=e.fov,t.near=jt(e.altitude/I*.25,2e-6,.03),t.far=120,t.aspect=n/r,t.setViewOffset(n,r,n*(.5-e.cx),r*(.5-e.cy),n,r),t.updateMatrixWorld()}var Ht=`
uniform mat4 rayProjection;
uniform mat4 rayWorld;
varying vec3 vRay;
void main(){
  vec4 v = rayProjection * vec4(position.xy, 1., 1.);
  vRay = (rayWorld * vec4(v.xyz / v.w, 0.)).xyz;
  gl_Position = vec4(position.xy, 0., 1.);
}`,Ut=`
${Ct}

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
}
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
}`;function Wt(e){let t=new ue(new Uint8Array([0,0,0,255]),1,1);t.needsUpdate=!0;let n={rayProjection:{value:new w},rayWorld:{value:new w},transmittanceTable:{value:e.transmittance},scatteringTable:{value:e.scattering},irradianceTable:{value:e.irradiance},camPos:{value:new v(0,0,3)},camC:{value:8},sunDir:{value:new v(1,0,0)},sunLux:{value:10},sunDisc:{value:4e3},day:{value:t},relief:{value:t},lights:{value:t},clouds:{value:t},ready:{value:0},steps:{value:24},drift:{value:0},time:{value:0},lightsGain:{value:1.7},bump:{value:9},cloudKm:{value:4.2},cloudOn:{value:0},shellNear:{value:0},detail:{value:1},clearing:{value:new y(0,1,0,-1)},regionOn:{value:0},rCenter:{value:new l},rSpan:{value:80},rColor:{value:t},rHeight:{value:t},rMask:{value:t},rCell:{value:312},rN:{value:257},rHasColor:{value:0},rPhoto:{value:t},rHasPhoto:{value:0}};return{material:new g({uniforms:n,vertexShader:Ht,fragmentShader:Ut,depthTest:!1,depthWrite:!1,transparent:!0,blending:5,blendEquation:100,blendSrc:201,blendDst:204,blendSrcAlpha:200,blendDstAlpha:201}),uniforms:n,blank:t}}async function Gt(e,t,n=`/odyssey/geo/`){let r=await ge(e,n);if(!r)return null;let{pack:a,region:o,mask:s}=r,c=o.n,l=new Uint16Array(c*c);for(let e=0;e<c*c;e++)l[e]=h.toHalfFloat(o.min+o.data[e]/65535*(o.max-o.min));let u=(e,t)=>{let n=new ue(e,c,c,le,t);return n.minFilter=n.magFilter=i,n.wrapS=n.wrapT=C,n.needsUpdate=!0,n},f=u(l,d),g=u(s,m),_=null;try{_=await new p().loadAsync(n+a.region.color),_.colorSpace=fe,_.flipY=!1,_.anisotropy=t,_.wrapS=_.wrapT=C,_.needsUpdate=!0}catch{_=null}let v=null,y=r.ortho?.levels[2]?.file;if(y)try{v=await new p().loadAsync(n+y),v.colorSpace=fe,v.flipY=!1,v.anisotropy=t,v.wrapS=v.wrapT=C,v.needsUpdate=!0}catch{v=null}return{center:a.center,span:a.region.span/1e3,cell:a.region.span/(c-1),n:c,color:_,photo:v,height:f,mask:g,dispose(){f.dispose(),g.dispose(),_?.dispose(),v?.dispose()}}}function Kt(){let e={rayProjection:{value:new w},rayWorld:{value:new w},milky:{value:null},sidereal:{value:0},gain:{value:0}};return{material:new g({uniforms:e,vertexShader:Ht,fragmentShader:`
      uniform sampler2D milky;
      uniform float sidereal;
      uniform float gain;
      varying vec3 vRay;
      void main(){
        vec3 d = normalize(vRay);
        float ra = atan(-d.z, d.x) + sidereal;
        vec2 uv = vec2(fract(.5 - ra / 6.2831853), .5 - asin(clamp(d.y, -1., 1.)) / 3.14159265);
        vec2 alt = vec2(fract(uv.x + .5), uv.y);
        vec2 dx = dFdx(uv), dy = dFdy(uv), ax = dFdx(alt), ay = dFdy(alt);
        if (abs(ax.x) + abs(ay.x) < abs(dx.x) + abs(dy.x)) { dx.x = ax.x; dy.x = ay.x; }
        vec3 c = textureGrad(milky, uv, dx, dy).rgb;
        gl_FragColor = vec4(c * c * gain, 1.);
      }`,depthTest:!1,depthWrite:!1}),uniforms:e}}function qt(e,t){let n=new DataView(e),r=Math.floor(e.byteLength/6),i=new Float32Array(r*3),a=new Float32Array(r*3),o=new Float32Array(r);for(let e=0;e<r;e++){let t=n.getUint16(e*6,!0)/65535*360,r=n.getUint16(e*6+2,!0)/65535*180-90,s=n.getUint8(e*6+4)*.05,c=(n.getUint8(e*6+5)-128)/600;i.set(L([t,r]),e*3);let l=10**(-.4*s*.55);a.set([l*(1-2.2*c),l,l*(1+2.2*c)],e*3),o[e]=1.5+2.4*l*l}let c=new se;c.setAttribute(`position`,new ae(i,3)),c.setAttribute(`color`,new ae(a,3)),c.setAttribute(`size`,new ae(o,1));let l={gain:{value:0},ratio:{value:t}},u=new s(c,new g({uniforms:l,vertexShader:`
        attribute vec3 color;
        attribute float size;
        uniform float gain;
        uniform float ratio;
        varying vec3 vColor;
        void main(){
          vec3 dir = mat3(viewMatrix) * mat3(modelMatrix) * position;
          gl_Position = projectionMatrix * vec4(dir, 1.);
          gl_Position.z = gl_Position.w * .99999;
          gl_PointSize = size * ratio;
          vColor = color * gain;
        }`,fragmentShader:`
        varying vec3 vColor;
        void main(){
          vec2 q = gl_PointCoord * 2. - 1.;
          float f = exp(-4.2 * dot(q, q));
          gl_FragColor = vec4(vColor * f, 1.);
        }`,transparent:!0,depthTest:!1,depthWrite:!1,blending:2}));return u.frustumCulled=!1,{points:u,uniforms:l}}var Jt=Math.PI/180;function Yt(e){let t=new Set;e.traverse(e=>{if(e instanceof ce||e instanceof s||e instanceof b){e.geometry.dispose(),e instanceof _&&e.dispose();for(let n of Array.isArray(e.material)?e.material:[e.material]){if(n.map&&t.add(n.map),n.uniforms)for(let e of Object.values(n.uniforms))e.value instanceof c&&t.add(e.value);n.dispose()}}}),t.forEach(e=>e.dispose())}var B={high:{steps:24,detail:2,bloom:!0,samples:4,ratio:1.5,size:8192,anisotropy:8,idle:0},low:{steps:12,detail:1,bloom:!1,samples:0,ratio:1.25,size:4096,anisotropy:2,idle:30}};function Xt(){let e=new URLSearchParams(location.search).get(`globe`);if(e===`low`||e===`high`)return e;let t=navigator.deviceMemory;return matchMedia(`(pointer: coarse)`).matches&&Math.min(screen.width,screen.height)<820||t!==void 0&&t<4||navigator.hardwareConcurrency<=4?`low`:`high`}var Zt=()=>{let e=new se;return e.setAttribute(`position`,new a([-1,-1,0,3,-1,0,-1,3,0],3)),e},Qt=class{scene=new de;camera=new x(38,1,.03,120);renderer;pins;sites;coords;lon=-99;lat=36;targetLon=this.lon;targetLat=this.lat;zoom=1;launch=-1;birth=performance.now();dragging=!1;last=[0,0];reduced=matchMedia(`(prefers-reduced-motion: reduce)`).matches;stopped=!1;frame=0;root;resize;quality;phase=`orbit`;progress=0;composer;bloom=null;tables;light;planet;sky;starField=null;textures=[];loaded=0;now=ft;sunFrom=ft;sunTo=ft;sunT=1;sunSeconds=0;exposure=.5;exposureBias=1;debug={};path=null;duration=7600;direction=1;listener;settle=null;rise=null;regions=new Map;region=null;scale=1;slow=0;frames=0;profile=new URLSearchParams(location.search).has(`profile`);constructor(e,t,n,r=_e){this.sites=r,this.coords=r.map(e=>new v(...L(e.center))),this.renderer=e,this.root=t,this.pins=n,this.quality=Xt();let i=B[this.quality];e.toneMapping=4,e.toneMappingExposure=this.exposure,e.setClearColor(0,1),this.tables=Ot(e),this.light=kt(e,this.tables);let a=Kt();this.sky=a.uniforms;let o=new ce(Zt(),a.material);o.frustumCulled=!1,o.renderOrder=0,this.scene.add(o);let s=Wt(this.tables);this.planet=s.uniforms,this.planet.steps.value=i.steps,this.planet.detail.value=i.detail;let c=new ce(Zt(),s.material);c.frustumCulled=!1,c.renderOrder=2,this.scene.add(c);let f=new u(1,1,{type:d,samples:i.samples});this.composer=new ot(e,f),this.composer.addPass(new st(this.scene,this.camera)),i.bloom&&(this.bloom=new lt(new l(1,1),.32,.55,2.2),this.composer.addPass(this.bloom)),this.composer.addPass(new dt),this.loadTextures(i.size,i.anisotropy),this.setDate(ft);let p=e.domElement;p.onpointerdown=e=>{this.dragging=!0,this.last=[e.clientX,e.clientY],p.setPointerCapture(e.pointerId)},p.onpointermove=e=>{!this.dragging||this.launch>=0||(this.targetLon-=(e.clientX-this.last[0])*.155/this.zoom,this.targetLat=E(this.targetLat+(e.clientY-this.last[1])*.14/this.zoom,-73,73),this.last=[e.clientX,e.clientY])},p.onlostpointercapture=()=>this.dragging=!1,p.ondblclick=()=>this.reset(),p.onwheel=e=>{e.preventDefault(),this.launch<0&&(this.zoom=E(this.zoom-e.deltaY*9e-4,.67,1.5))},this.resize=new ResizeObserver(()=>this.measure()),this.resize.observe(t),this.measure();let m=performance.now(),h=e=>{if(this.stopped)return;if(this.frame=requestAnimationFrame(h),document.hidden){m=e;return}let t=B[this.quality].idle;if(t&&this.phase===`orbit`&&!this.dragging&&e-m<1e3/t-4)return;let n=Math.min(.1,(e-m)/1e3);m=e,this.govern(n),this.draw(e,n)};this.frame=requestAnimationFrame(h)}loadTextures(e,t){let n=navigator.deviceMemory,r=Math.min(n!==void 0&&n<8?4096:e,this.renderer.capabilities.maxTextureSize),i=(e,n,r,a,o)=>new me().setOptions({imageOrientation:`none`,premultiplyAlpha:`none`,...o?{resizeWidth:o,resizeHeight:o/2,resizeQuality:`high`}:{}}).load(e,e=>{if(this.stopped)return e.close();let i=new c(e);i.flipY=!1,a&&(i.format=le),i.colorSpace=r?fe:``,i.anisotropy=t,i.wrapS=ne,i.wrapT=C,i.minFilter=ee,i.needsUpdate=!0,this.textures.push(i),n(i),this.loaded++},void 0,()=>{let t=(o??8192)/2;!this.stopped&&t>=1024?i(e,n,r,a,t):this.loaded++}),a=r<8192?r:void 0;i(`/odyssey/globe/day.jpg`,e=>this.planet.day.value=e,!0,!1,a),i(`/odyssey/globe/relief.jpg`,e=>this.planet.relief.value=e,!1,!1,a),i(`/odyssey/globe/lights.jpg`,e=>this.planet.lights.value=e,!1,!0,a),i(`/odyssey/globe/clouds.jpg`,e=>this.planet.clouds.value=e,!1,!0),i(`/odyssey/globe/milkyway.jpg`,e=>this.sky.milky.value=e,!0,!1),fetch(`/odyssey/globe/stars.bin`).then(e=>e.ok?e.arrayBuffer():Promise.reject()).then(e=>{this.stopped||(this.starField=qt(e,this.renderer.getPixelRatio()),this.starField.points.renderOrder=1,this.scene.add(this.starField.points))}).catch(()=>{})}measure(){let e=this.root.clientWidth,t=this.root.clientHeight;if(!e||!t)return;let n=Math.min(window.devicePixelRatio,B[this.quality].ratio)*this.scale;this.renderer.setPixelRatio(n),this.renderer.setSize(e,t,!1),this.composer.setPixelRatio(n),this.composer.setSize(e,t),this.camera.aspect=e/t,this.starField&&(this.starField.uniforms.ratio.value=n)}govern(e){if(this.phase===`orbit`&&B[this.quality].idle||(this.frames++,this.slow+=+(e>1/45),this.frames<120))return;let t=this.slow/this.frames;if(this.frames=this.slow=0,t>.25){if(this.scale>.65)this.scale=Math.max(.6,this.scale-.15);else if(this.quality===`high`)return this.setQuality(`low`);this.measure()}else t<.02&&this.scale<1&&(this.scale=Math.min(1,this.scale+.1),this.measure())}setQuality(e){if(e===this.quality)return;this.quality=e;let t=B[e];this.planet.steps.value=t.steps,this.planet.detail.value=t.detail,this.bloom&&(this.bloom.enabled=t.bloom),this.measure()}setDate(e,t=0){let n=typeof e==`number`?e:e.getTime();t>0&&!this.reduced?(this.sunFrom=this.now,this.sunTo=n,this.sunT=0,this.sunSeconds=t):(this.now=this.sunFrom=this.sunTo=n,this.sunT=1)}get date(){return this.now}reset(){this.phase===`descending`||this.phase===`arrived`?this.ascend():(this.targetLat=36,this.targetLon=-99,this.zoom=1)}prefetch(e){let t=this.sites[e]?.id;if(!t)return Promise.resolve(null);let n=this.regions.get(t);return n||(n=Gt(t,B[this.quality].anisotropy).then(e=>{if(e&&!this.stopped)for(let t of[e.color,e.height,e.mask])t&&this.renderer.initTexture(t);return e}),this.regions.set(t,n)),n}orbitPose(){let e=this.root.clientWidth||1,t=this.root.clientHeight||1,n=e<=760&&t>e,r=(n?Math.min(.546*e,.257*t):Math.min(.394*e,.561*t))/t*this.zoom,i=Math.sqrt(1+(.5/(r*Math.tan(19*Jt)))**2);return{at:[this.lon,this.lat],altitude:(i-1)*I,heading:0,pitch:-90,roll:0,fov:38,cx:n?.5:.772,cy:n?.318:.645}}planTo(e,t){let n=this.sites[e].center,r=mt(n),i=yt(this.sunTo),a=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],o={azimuth:Math.atan2(a(i,r.east),a(i,r.north))/Jt,elevation:bt(this.sunTo,n)};return Ft(this.orbitPose(),n,{sun:o,...t})}arrival(e,t={}){let n=this.path&&this.launch===e?this.path:this.planTo(e,t);return this.describe(e,n.end)}describe(e,t){let n=this.sites[e],[r,i]=he(n.center,t.at),a=mt(n.center),o=yt(this.sunTo),s=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2];return{index:e,city:n.id,position:[r,t.altitude*1e3,i],target:[0,0,0],altitude:t.altitude*1e3,heading:t.heading,pitch:t.pitch,fov:t.fov,sun:[s(o,a.east),s(o,a.up),-s(o,a.north)],sunElevation:bt(this.sunTo,n.center),date:this.sunTo}}fly(e,t={}){if(!this.sites[e])return Promise.resolve(null);this.settle?.(null),this.rise?.(),this.rise=null,this.prefetch(e).then(t=>{this.launch===e&&(this.region=t)}),this.path=this.planTo(e,t),this.launch=e,this.duration=t.duration??7600,this.listener=t.onProgress,this.direction=1,this.phase=`descending`,this.progress=+!!this.reduced,this.region=null;let n=new v(...L(this.sites[e].center));return this.planet.clearing.value.set(n.x,n.y,n.z,70/I),new Promise(e=>this.settle=e)}ascend(e=this.launch,t={}){return e<0||!this.sites[e]?Promise.resolve():(this.path&&this.launch===e||(this.path=this.planTo(e,{}),this.progress=1),this.settle?.(null),this.settle=null,this.rise?.(),this.launch=e,this.duration=t.duration??this.duration,this.listener=t.onProgress,this.direction=-1,this.phase=`ascending`,this.reduced&&(this.progress=0),this.prefetch(e).then(t=>{this.launch===e&&(this.region=t)}),new Promise(e=>this.rise=e))}advance(e){if(this.phase===`descending`||this.phase===`ascending`){if(this.progress=E(this.progress+this.direction*e*1e3/this.duration),this.listener?.(this.progress),this.phase===`descending`&&this.progress>=1){this.phase=`arrived`;let e=this.settle;this.settle=null,e?.(this.describe(this.launch,this.path.end))}else if(this.phase===`ascending`&&this.progress<=0){let e=this.path.start;this.lon=this.targetLon=e.at[0],this.lat=this.targetLat=e.at[1],this.phase=`orbit`,this.launch=-1,this.path=null,this.region=null,this.planet.clearing.value.w=-1;let t=this.rise;this.rise=null,t?.()}}}draw(e,t){let n=this.root.clientWidth,r=this.root.clientHeight;if(!n||!r)return;if(this.advance(t),this.sunT<1){this.sunT=Math.min(1,this.sunT+t/this.sunSeconds);let e=this.sunT*this.sunT*(3-2*this.sunT);this.now=this.sunFrom+(this.sunTo-this.sunFrom)*e}let i;if(this.path&&this.phase!==`orbit`)i=Lt(this.path,this.progress);else{let n=this.reduced||this.dragging?0:Math.sin((e-this.birth)*25e-5)*1.7,r=1-Math.exp(-11*t);this.lon=T(this.lon,this.targetLon+n,r),this.lat=T(this.lat,this.targetLat,r),i=this.orbitPose()}Vt(i,this.camera,n,r);let a=this.camera.position,o=this.planet;o.camPos.value.copy(a);let s=i.altitude/I;o.camC.value=s*(2+s),o.rayProjection.value.copy(this.camera.projectionMatrixInverse),o.rayWorld.value.copy(this.camera.matrixWorld),this.sky.rayProjection.value.copy(this.camera.projectionMatrixInverse),this.sky.rayWorld.value.copy(this.camera.matrixWorld);let c=new v(...yt(this.now));o.sunDir.value.copy(c);let l=gt(this.now)*Jt;this.sky.sidereal.value=l,this.starField&&(this.starField.points.rotation.y=-l);let u=this.reduced?0:(e-this.birth)/1e3;o.time.value=u,o.drift.value=u*.0016,this.loaded>=4&&(o.ready.value=Math.min(1,o.ready.value+t*2.5)),o.cloudOn.value=o.ready.value,o.shellNear.value=1-E((Math.abs(i.altitude-o.cloudKm.value)-.12)/.4);let d=a.clone().normalize(),f=E((Math.log(i.altitude)-Math.log(250))/(Math.log(4e3)-Math.log(250))),p=E((1+d.dot(c))/2/.55),m=T(1.3,4.5,E((Math.log(i.altitude)-Math.log(30))/(Math.log(3e3)-Math.log(30)))),h=d.dot(c),g=T(m,3.5,E((h+.12)/.12)),_=Math.min(g,(this.light(1)/Math.max(this.light(h),1e-6))**.5),y=m**(1-p*p*(3-2*p)),b=this.exposureBias*.42*T(_,y,f);this.exposure=T(this.exposure,b,1-Math.exp(-2.2*t)),this.renderer.toneMappingExposure=this.exposure;let x=this.exposure/1.9;this.sky.gain.value=.9*x,this.starField&&(this.starField.uniforms.gain.value=1.3*Math.sqrt(x)),o.bump.value=T(3,9,f);let S=this.region;S&&this.phase!==`orbit`?(o.regionOn.value=E((Math.log(600)-Math.log(i.altitude))/(Math.log(600)-Math.log(150))),o.rCenter.value.set(S.center[0],S.center[1]),o.rSpan.value=S.span,o.rCell.value=S.cell,o.rN.value=S.n,o.rHeight.value=S.height,o.rMask.value=S.mask,o.rHasColor.value=+!!S.color,S.color&&(o.rColor.value=S.color),o.rHasPhoto.value=S.photo&&S.color?1:0,S.photo&&(o.rPhoto.value=S.photo)):o.regionOn.value=0;let C=new v;this.coords.forEach((e,t)=>{let i=this.pins[t];if(!i)return;let o=e.dot(a)>1.02&&this.phase===`orbit`;C.copy(e).project(this.camera);let s=n*(1+C.x)/2,c=r*(1-C.y)/2;i.style.visibility=o&&s>16&&c>16&&s<n-16&&c<r-16?`visible`:`hidden`,i.style.transform=`translate3d(`+s+`px,`+c+`px,0)`}),this.composer.render(t),this.profile&&performance.mark(`odyssey-frame`)}destroy(){this.stopped=!0,cancelAnimationFrame(this.frame),this.resize.disconnect();let e=this.renderer.domElement;e.onpointerdown=e.onpointermove=e.onlostpointercapture=e.ondblclick=e.onwheel=null,this.settle?.(null),this.rise?.(),Yt(this.scene),this.textures.forEach(e=>{e.image instanceof ImageBitmap&&e.image.close(),e.dispose()}),this.tables.dispose(),this.composer.dispose(),this.regions.forEach(e=>e.then(e=>e?.dispose()))}},V=n();function $t({size:e=26}){return(0,V.jsxs)(`svg`,{viewBox:`0 0 44 42`,width:e,height:e*.955,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,"aria-hidden":`true`,children:[(0,V.jsx)(`circle`,{cx:`22`,cy:`21`,r:`13`}),(0,V.jsx)(`ellipse`,{cx:`22`,cy:`21`,rx:`23`,ry:`6`,transform:`rotate(-35 22 21)`,strokeWidth:`1.7`}),(0,V.jsx)(`circle`,{cx:`35.5`,cy:`7.5`,r:`2.2`,fill:`currentColor`,stroke:`none`})]})}function en({onClick:e,label:t=`Odyssey home`}){let n=(0,V.jsxs)(V.Fragment,{children:[(0,V.jsx)($t,{}),(0,V.jsx)(`span`,{className:`brand-word`,children:`Odyssey`}),(0,V.jsx)(`span`,{className:`brand-by`,children:`powered by REACH`})]});return e?(0,V.jsx)(`button`,{className:`brand`,onClick:e,"aria-label":t,children:n}):(0,V.jsx)(`span`,{className:`brand`,children:n})}function tn({label:e,value:t,options:n,onChange:r,hideLabel:i,className:a}){return(0,V.jsxs)(`div`,{className:`segmented `+(a??``),role:`group`,"aria-label":e,children:[!i&&(0,V.jsx)(`span`,{className:`field-label`,children:e}),(0,V.jsx)(`div`,{className:`segmented-row`,children:n.map(e=>(0,V.jsx)(`button`,{type:`button`,"aria-pressed":e.value===t,title:e.title,disabled:e.disabled,onClick:()=>r(e.value),children:e.label},String(e.value)))})]})}function nn({label:e,value:t,min:n,max:r,step:i=1,onChange:a,format:o,hint:s}){let c=(0,M.useId)();return(0,V.jsxs)(`div`,{className:`range`,children:[(0,V.jsxs)(`div`,{className:`range-head`,children:[(0,V.jsx)(`label`,{htmlFor:c,children:e}),(0,V.jsx)(`output`,{htmlFor:c,children:o?o(t):t})]}),(0,V.jsx)(`input`,{id:c,type:`range`,min:n,max:r,step:i,value:t,"aria-valuetext":o?o(t):String(t),onChange:e=>a(Number(e.target.value)),style:{"--fill":(t-n)/(r-n||1)*100+`%`}}),s&&(0,V.jsx)(`p`,{className:`hint`,children:s})]})}function rn({label:e,checked:t,onChange:n,hint:r}){return(0,V.jsxs)(`label`,{className:`check`,children:[(0,V.jsx)(`input`,{type:`checkbox`,checked:t,onChange:e=>n(e.target.checked)}),(0,V.jsxs)(`span`,{children:[e,r&&(0,V.jsx)(`small`,{children:r})]})]})}function an({label:e,cents:t,onChange:n}){let r=(0,M.useId)();return(0,V.jsxs)(`div`,{className:`field`,children:[(0,V.jsx)(`label`,{htmlFor:r,children:e}),(0,V.jsxs)(`div`,{className:`money-input`,children:[(0,V.jsx)(`span`,{"aria-hidden":`true`,children:`$`}),(0,V.jsx)(`input`,{id:r,type:`number`,inputMode:`decimal`,min:0,step:`any`,value:Math.round(t/100),onChange:e=>n(Math.max(0,Math.round(Number(e.target.value||0)*100)))})]})]})}function on({label:e,value:t,options:n,onChange:r,hideLabel:i}){let a=(0,M.useId)();return(0,V.jsxs)(`div`,{className:`field`,children:[(0,V.jsx)(`label`,{htmlFor:a,className:i?`sr-only`:void 0,children:e}),(0,V.jsx)(`select`,{id:a,value:String(t),onChange:e=>{let t=e.target.value,i=n.find(e=>String(e.value)===t);i&&r(i.value)},children:n.map(e=>(0,V.jsx)(`option`,{value:String(e.value),children:e.label},String(e.value)))})]})}function sn({title:e,children:t}){return(0,V.jsxs)(`details`,{className:`how`,children:[(0,V.jsx)(`summary`,{children:e}),(0,V.jsx)(`div`,{children:t})]})}function cn({children:e,tone:t=`plain`}){return(0,V.jsx)(`p`,{className:`notice `+t,children:e})}function ln({label:e,value:t,sub:n,tone:r}){return(0,V.jsxs)(`div`,{className:`stat`+(r?` `+r:``),children:[(0,V.jsx)(`span`,{className:`stat-label`,children:e}),(0,V.jsx)(`strong`,{className:`stat-value`,children:t}),n&&(0,V.jsx)(`span`,{className:`stat-sub`,children:n})]})}function un({done:e,total:t,note:n}){let r=!!t&&e!==void 0;return(0,V.jsxs)(`div`,{className:`progress`,role:`status`,"aria-live":`polite`,children:[(0,V.jsx)(`div`,{className:`progress-bar`+(r?``:` indeterminate`),children:(0,V.jsx)(`i`,{style:r?{width:100*e/t+`%`}:void 0})}),(0,V.jsxs)(`span`,{children:[n??`Working`,r?` · ${e} of ${t}`:`…`]})]})}function dn({title:e,aside:t,children:n,id:r}){return(0,V.jsxs)(`section`,{className:`section`,"aria-labelledby":r,children:[(0,V.jsxs)(`div`,{className:`section-head`,children:[(0,V.jsx)(`h3`,{id:r,children:e}),t]}),n]})}function fn(){return(0,V.jsxs)(`span`,{className:`credit`,children:[`©`,` `,(0,V.jsxs)(`a`,{href:`https://www.openstreetmap.org/copyright`,target:`_blank`,rel:`noreferrer`,children:[`OpenStreetMap`,(0,V.jsx)(`span`,{className:`credit-long`,children:` contributors`})]}),(0,V.jsxs)(`span`,{className:`credit-long`,children:[` `,`·`,` `,(0,V.jsx)(`a`,{href:`https://openmaptiles.org`,target:`_blank`,rel:`noreferrer`,children:`OpenMapTiles`})]}),` `,`·`,` `,(0,V.jsx)(`button`,{className:`link`,onClick:()=>dispatchEvent(new Event(`odyssey:about`)),children:`About the data`})]})}function pn({children:e,close:t,title:n,wide:r,bottom:i}){let a=(0,M.useRef)(null);return(0,M.useEffect)(()=>{let e=a.current,t=document.activeElement;return e.showModal(),()=>{e.close(),t?.focus?.()}},[]),(0,V.jsx)(`dialog`,{ref:a,className:[r?`wide`:``,i?`bottom`:``].filter(Boolean).join(` `)||void 0,onCancel:e=>{e.preventDefault(),t()},onClick:e=>{e.target===e.currentTarget&&t()},"aria-label":n,children:(0,V.jsxs)(`div`,{className:`sheet`,children:[(0,V.jsxs)(`div`,{className:`sheet-head`,children:[(0,V.jsx)(`h2`,{children:n}),(0,V.jsx)(`button`,{autoFocus:!0,className:`icon`,"aria-label":`Close`,onClick:t,children:(0,V.jsx)(Ze,{size:20})})]}),(0,V.jsx)(`div`,{className:`sheet-body`,children:e})]})})}var mn=new Set,hn={direction:null,city:null,progress:0,cityReady:!1,handoff:!1,globeOver:!1},H={get:()=>hn,set(e){let t={...hn,...e};Object.keys(t).every(e=>t[e]===hn[e])||(hn=t,mn.forEach(e=>e()))},subscribe(e){return mn.add(e),()=>mn.delete(e)}};function U(e){return(0,M.useSyncExternalStore)(H.subscribe,()=>e(H.get()))}var gn=()=>matchMedia(`(prefers-reduced-motion: reduce)`).matches,_n=(e,t={})=>{let n=e/100,r=Math.abs(n).toLocaleString(`en-US`,{minimumFractionDigits:t.exact?2:0,maximumFractionDigits:t.exact?2:0});return(n<0?`−`:t.sign&&n>0?`+`:``)+`$`+r},vn=e=>{let t=e/100,n=Math.abs(t),r=t<0?`−`:``;return n>=1e6?r+`$`+(n/1e6).toFixed(1).replace(/\.0$/,``)+`M`:n>=1e4?r+`$`+Math.round(n/1e3)+`k`:n>=1e3?r+`$`+(n/1e3).toFixed(1).replace(/\.0$/,``)+`k`:r+`$`+Math.round(n)},yn=e=>{let t=(Math.round(e)%1440+1440)%1440,n=Math.floor(t/60),r=t%60;return(n%12||12)+`:`+String(r).padStart(2,`0`)+` `+(n<12?`AM`:`PM`)},bn=e=>{let t=Math.round(e);if(t<60)return t+` min`;let n=Math.floor(t/60),r=t%60;return n+` h`+(r?` `+r+` min`:``)},xn=(e,t=0)=>(e*100).toFixed(t)+`%`,Sn=e=>e>=1e3?(e/1e3).toFixed(1)+` km`:Math.round(e)+` m`,Cn=[`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`,`Sun`],wn=[`Jan`,`Feb`,`Mar`,`Apr`,`May`,`Jun`,`Jul`,`Aug`,`Sep`,`Oct`,`Nov`,`Dec`],Tn=e=>Cn[e]??``,En=(e,t)=>{let[,n,r]=e.split(`-`).map(Number);return(t===void 0?``:Cn[t]+` `)+r+` `+wn[n-1]},Dn={clear:`Clear`,rain:`Rain`,storm:`Storm`,snow:`Snow`,heat:`Heat`},On=e=>e.charAt(0).toUpperCase()+e.slice(1),kn=e=>e.includes(` · `)?e:e.split(`, `).slice(0,2).join(`, `),An=e=>e.includes(` · `)?``:e.split(`, `).slice(2).join(`, `),jn=e=>e.household.adults+e.household.children.length;function Mn(e){return e.owns.car?`car`:`transit`}function Nn(e,t){return{means:Mn(e),depart:t.shift-40,rideHail:!1}}function Pn(e,t,n){return{id:e,persona:t,opportunity:n.id,home:null,mobility:Nn(t,n),lifestyle:{...Te},disruptions:[],interventions:[],seed:128}}var W=e=>k(e.opportunity)?.city??`seattle`;function Fn(e,t){let n=k(e.opportunity),r=ve(W(e)),i=t&&e.home?t.byId.get(e.home):null;return{city:r?.name??``,role:n?n.title:``,employer:n?.employer??``,home:i?kn(i.name):``,homeFull:i?.name??``}}var In=[`day`,`home`,`move`,`money`,`plan`,`season`,`recover`,`ask`],Ln=new Set,Rn=`odyssey.session.v2`,zn=Object.values(we);function Bn(){return{screen:`arrive`,panel:`day`,persona:structuredClone(we.student),lives:[],active:``,parallel:[],customs:[],personaBase:`student`,next:1}}var Vn={encode(e){let t=new TextEncoder().encode(JSON.stringify(e)),n=``;for(let e of t)n+=String.fromCharCode(e);return btoa(n).replace(/\+/g,`-`).replace(/\//g,`_`).replace(/=+$/,``)},decode(e){try{let t=atob(e.replace(/-/g,`+`).replace(/_/g,`/`));return JSON.parse(new TextDecoder().decode(Uint8Array.from(t,e=>e.charCodeAt(0))))}catch{return null}}},Hn=e=>!!e&&typeof e.opportunity==`string`&&!!k(e.opportunity)&&!!e.persona&&!!e.mobility,Un=({id:e,...t})=>A(t.opportunity)?{...t,custom:k(t.opportunity)}:t;function Wn(e){let t=new URLSearchParams(location.search),n={...e},r=t.get(`city`),i=t.get(`view`),a=e=>{let t=[];for(let r of e){let e=Vn.decode(r);if(!e)continue;let{custom:i,...a}=e;i&&A(i.id)&&!n.customs.some(e=>e.id===i.id)&&(n.customs=[...n.customs,i],ye(n.customs)),Hn(a)&&t.push({...a,id:`l`+n.next++})}return t};if(i===`parallel`){let e=a((t.get(`lives`)??``).split(`,`).filter(Boolean));if(e.length>=2)n.lives=e,n.parallel=e.slice(0,4).map(e=>e.id),n.active=e[0].id,n.persona=e[0].persona;else if(n.parallel.length<2){let e=[`seattle`,`dallas`,`nyc`].map(e=>D.find(t=>t.city===e)).filter(e=>!!e).map(e=>Pn(`l`+n.next++,n.persona,e));n.lives=[...n.lives,...e],n.parallel=e.map(e=>e.id),n.active=n.active||e[0].id}return n.screen=`parallel`,n}if(r&&ve(r)){let e=t.get(`life`),i=e?a([e]):[],o=n.lives.find(e=>e.id===n.active);if(i.length&&W(i[0])===r)n.lives=[...n.lives,i[0]],n.active=i[0].id,n.persona=i[0].persona;else if(!o||W(o)!==r){let e=D.find(e=>e.city===r),t=Pn(`l`+n.next++,n.persona,e);n.lives=[...n.lives,t],n.active=t.id}let s=t.get(`panel`);return s&&In.includes(s)&&(n.panel=s),n.screen=`city`,n}return n.screen=`arrive`,n}function Gn(){let e=Bn();try{let t=sessionStorage.getItem(Rn);if(t){let n=JSON.parse(t);n&&Array.isArray(n.lives)&&(ye(Array.isArray(n.customs)?n.customs:[]),e={...e,...n,customs:n.customs??[],lives:n.lives.filter(Hn)})}}catch{}return Wn(e)}var G=Gn(),Kn=0;function qn(){try{sessionStorage.setItem(Rn,JSON.stringify(G))}catch{}clearTimeout(Kn),Kn=window.setTimeout(()=>{let e=G.lives.find(e=>e.id===G.active),t=new URLSearchParams;G.screen===`city`&&e?(t.set(`city`,W(e)),t.set(`life`,Vn.encode(Un(e))),G.panel&&t.set(`panel`,G.panel)):G.screen===`parallel`&&(t.set(`view`,`parallel`),t.set(`lives`,G.parallel.map(e=>G.lives.find(t=>t.id===e)).filter(e=>!!e).map(e=>Vn.encode(Un(e))).join(`,`)));let n=new URLSearchParams(location.search);for(let e of[`profile`,`quality`,`globe`])n.has(e)&&t.set(e,n.get(e));let r=t.toString()?`?`+t.toString():location.pathname;r!==location.search&&history.replaceState(null,``,r)},120)}var K={get:()=>G,subscribe(e){return Ln.add(e),()=>Ln.delete(e)},set(e){let t=e(G);t!==G&&(G=t,qn(),Ln.forEach(e=>e()))}};function q(e){return(0,M.useSyncExternalStore)(K.subscribe,()=>e(K.get()))}var J={go(e){K.set(t=>({...t,screen:e}))},panel(e){K.set(t=>({...t,panel:e}))},persona(e,t){K.set(n=>({...n,persona:e,personaBase:t??n.personaBase}))},saveCustom(e){K.set(t=>{let n=t.customs.some(t=>t.id===e.id)?t.customs.map(t=>t.id===e.id?e:t):[...t.customs,e];return ye(n),{...t,customs:n}})},removeCustom(e){K.set(t=>{let n=t.customs.filter(t=>t.id!==e);ye(n);let r=t.lives.filter(t=>t.opportunity!==e);return{...t,customs:n,lives:r,parallel:t.parallel.filter(e=>r.some(t=>t.id===e)),active:r.some(e=>e.id===t.active)?t.active:r[0]?.id??``,screen:r.length||t.screen===`arrive`?t.screen:`arrive`}})},startOver(){ye([]),K.set(()=>Bn())},add(e,t=!0){let n=``;return K.set(r=>(n=`l`+r.next,{...r,lives:[...r.lives,{...e,id:n}],active:t?n:r.active,next:r.next+1})),n},update(e,t){K.set(n=>({...n,lives:n.lives.map(n=>n.id===e?t(n):n)}))},activate(e){K.set(t=>({...t,active:e}))},setParallel(e){K.set(t=>({...t,parallel:e.slice(0,4)}))},remove(e){K.set(t=>{let n=t.lives.filter(t=>t.id!==e);return{...t,lives:n,parallel:t.parallel.filter(t=>t!==e),active:t.active===e?n[0]?.id??``:t.active}})}},Jn=[`citizen`,`permanent`,`F-1`,`J-1`,`H-1B`,`other`],Yn={citizen:`US citizen`,permanent:`Permanent resident`,"F-1":`F-1 student`,"J-1":`J-1 exchange visitor`,"H-1B":`H-1B worker`,other:`Other status`},Xn=[`remittance`,`loan`,`support`,`tuition`,`subscription`,`other`],Zn={remittance:`Remittance`,loan:`Loan`,support:`Support`,tuition:`Tuition`,subscription:`Subscription`,other:`Other`},Qn=e=>e.obligations.reduce((e,t)=>e+(t.every===`month`?t.amount:Math.round(t.amount*52/12)),0);function $n(e){let t=e.household,n=[t.adults+` adult`+(t.adults>1?`s`:``)+(t.children.length?`, `+t.children.length+` child`+(t.children.length>1?`ren`:``):``),Yn[e.status.visa]+(e.status.authorisation?` (`+e.status.authorisation+`)`:``),e.status.resident?`tax resident`:`nonresident for tax`,_n(e.savings)+` saved`];return Qn(e)&&n.push(_n(Qn(e))+`/mo committed`),n.join(` · `)}var er=e=>zn.find(t=>JSON.stringify(t)===JSON.stringify(e));function tr({persona:e,onPick:t}){let n=er(e);return(0,V.jsx)(`div`,{className:`presets`,role:`group`,"aria-label":`Quick starts`,children:zn.map(e=>(0,V.jsx)(`button`,{type:`button`,"aria-pressed":n?.id===e.id,onClick:()=>t(structuredClone(e),e.id),title:e.summary,children:e.label},e.id))})}function nr(e){let t=D.find(t=>t.city===e)??D[0];return{...structuredClone(t),id:`custom-`+Date.now().toString(36),city:t.city,title:`My role`,employer:`My employer`}}var rr=[[1,0],[-1,0],[.71,-.71],[-.71,-.71],[.71,.71],[-.71,.71],[0,-1],[0,1]],ir=/translate3d\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/,ar=(e,t)=>e.x0<t.x1&&t.x0<e.x1&&e.y0<t.y1&&t.y0<e.y1,or=(e,t)=>Math.max(0,Math.min(e.x1,t.x1)-Math.max(e.x0,t.x0))*Math.max(0,Math.min(e.y1,t.y1)-Math.max(e.y0,t.y0));function sr(e,t,n){let r=Math.floor(t/rr.length),[i,a]=rr[t%rr.length],o=e.r+n+r*(e.h+n*2),s=i*(o+e.w/2*Math.abs(i)),c=a*(o+e.h/2*Math.abs(a)),l=s-e.w/2,u=c-e.h/2;return{box:{x0:e.x+l,y0:e.y+u,x1:e.x+l+e.w,y1:e.y+u+e.h},ring:r,dx:l,dy:u}}function cr(e,t){let n=t.gap??6,r=new WeakMap,i=new WeakMap,a=new WeakMap,o={overlaps:0,displaced:0},s=new ResizeObserver(e=>{for(let t of e){let e=t.target;a.set(e,[e.offsetWidth,e.offsetHeight])}}),c=new WeakSet,l=[],u=new WeakMap,d={left:0,top:0,width:0,height:0},f=0,p=0,m=!1,h=()=>{if(m)return;f=requestAnimationFrame(h);let g=p++%20==0;if(g){let t=e.getBoundingClientRect();d={left:t.left,top:t.top,width:t.width,height:t.height}}if(!d.width)return;g&&(l=(t.keepOut?.()??[]).filter(e=>e.offsetParent).map(e=>{let t=e.getBoundingClientRect();return{x0:t.left-d.left-n,y0:t.top-d.top-n,x1:t.right-d.left+n,y1:t.bottom-d.top+n}}));let _=[];for(let n of t.anchors()){if(n.hidden||n.style.visibility===`hidden`)continue;let t=ir.exec(n.style.transform);if(!t)continue;let r=n.querySelector(`[data-tag]`),i=n.querySelector(`[data-mark]`);for(let e of[r,i])e&&!c.has(e)&&(c.add(e),s.observe(e),a.set(e,[e.offsetWidth,e.offsetHeight]));let[o,l]=r&&a.get(r)||[0,0],f=i?(a.get(i)?.[0]??8)/2:0;if(g||!u.has(n)){let t=n.parentElement,r=t&&t!==e?t.getBoundingClientRect():null;u.set(n,r?[r.left-d.left,r.top-d.top]:[0,0])}let[p,m]=u.get(n);_.push({el:n,tag:r&&o?r:null,leader:n.querySelector(`[data-leader]`),mark:i,x:Number(t[1])+p,y:Number(t[2])+m,r:f,w:o,h:l,priority:Number(n.dataset.priority??0)})}let v=_.filter(e=>e.mark).map(e=>({x0:e.x-e.r-2,y0:e.y-e.r-2,x1:e.x+e.r+2,y1:e.y+e.r+2})),y={x0:4,y0:4,x1:d.width-4,y1:d.height-4},b=[],x=0,S=0,C=_.filter(e=>e.tag).sort((e,t)=>t.priority-e.priority),ee=rr.length*3;for(let e of C){let t=t=>{let r=sr(e,t,n),i=r.box;return i.x0<y.x0||i.y0<y.y0||i.x1>y.x1||i.y1>y.y1||v.some(e=>ar(e,i))||b.some(e=>ar(e,i))||l.some(e=>ar(e,i))?null:r},a=r.get(e.el),o=null,s=-1;for(let e=0;!o&&e<ee;e++)o=t(e),o&&(s=e);if(a!==void 0&&a!==s&&o){let e=t(a);e&&e.ring<=o.ring&&(o=e,s=a)}if(!o){let t=1/0;for(let r=0;r<ee;r++){let i=sr(e,r,n),a=[...v,...b,...l].reduce((e,t)=>e+or(t,i.box),0)+(i.box.x0<0||i.box.x1>d.width?1e6:0);a<t&&(t=a,o=i,s=r)}x++}r.set(e.el,s),b.push(o.box);let c=`translate(${Math.round(o.dx)}px, ${Math.round(o.dy)}px)`;if(i.get(e.tag)!==c&&(e.tag.style.transform=c,i.set(e.tag,c)),e.leader){if(o.ring>0){S++;let t=o.box,n=Math.max(t.x0,Math.min(e.x,t.x1))-e.x,r=Math.max(t.y0,Math.min(e.y,t.y1))-e.y,i=Math.max(0,Math.hypot(n,r)-e.r),a=Math.atan2(r,n);e.leader.hidden=!1,e.leader.style.width=i.toFixed(1)+`px`,e.leader.style.transform=`rotate(${a.toFixed(3)}rad) translateX(${e.r.toFixed(1)}px)`}else e.leader.hidden=!0}}o.overlaps=x,o.displaced=S,e.dataset.labelOverlaps=String(x)};return f=requestAnimationFrame(h),{last:o,stop(){m=!0,cancelAnimationFrame(f),s.disconnect()}}}var lr=`modulepreload`,ur=function(e){return`/odyssey/`+e},dr={},fr={},pr=function(e){return e.pathname.endsWith(`.css`)},mr=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},Y=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=ur(t,n);let r=s(t),i=pr(r);return mr(dr,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?fr[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:lr,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete fr[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(fr[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},hr=(0,M.lazy)(()=>Y(()=>import(`./Builders-CvnfKHjd.js`).then(e=>({default:e.LandingBuilder})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11]))),gr=(0,M.lazy)(()=>Y(()=>import(`./Opportunity-DJhQYARV.js`).then(e=>({default:e.OpportunityEditor})),__vite__mapDeps([12,1,2,11,3,4,5,6,7,8,9,13]))),X={orbit:null,pins:0};function _r({city:e,yours:t}){return(0,V.jsxs)(V.Fragment,{children:[(0,V.jsx)(`i`,{"data-mark":!0,"aria-hidden":`true`}),(0,V.jsx)(`b`,{className:`leader`,"data-leader":!0,hidden:!0,"aria-hidden":`true`}),(0,V.jsxs)(`span`,{className:`pin-name`,"data-tag":!0,children:[e.name,t&&(0,V.jsx)(`small`,{children:` · yours`})]})]})}function vr({mounted:e,visible:t,hover:n,selected:i,onPin:a,onSkip:o}){let s=(0,M.useRef)(null),[c,l]=(0,M.useState)(!1),u=U(e=>e.globeOver),d=U(e=>e.direction),f=U(e=>e.city),p=U(e=>e.progress),m=U(e=>e.cityReady),h=q(e=>e.customs);(0,M.useEffect)(()=>{if(!e)return;let t=s.current,n;try{let e=t.querySelector(`canvas`),i=e.getContext(`webgl2`,{antialias:!0,alpha:!0,powerPreference:`high-performance`});if(!i)throw Error(`WebGL 2 unavailable`);n=new r({canvas:e,context:i,antialias:!0,alpha:!0})}catch{l(!0);return}let i=new Qt(n,t,Array.from(t.querySelectorAll(`:scope > .pin`)),O.map(e=>({id:e.id,center:e.center})));X.orbit=i,X.pins=i.coords.length;let a=cr(t,{anchors:()=>Array.from(t.querySelectorAll(`:scope > .pin`)),keepOut:()=>Array.from(document.querySelectorAll(`.landing .intro, .landing-top, .landing-foot`))});return()=>{a.stop(),i.destroy(),n.dispose(),X.orbit=null}},[e]);let g=!t&&!d?`hidden`:d&&!u?`under`:`over`,_=O.find(e=>e.id===f);return(0,V.jsxs)(`div`,{className:`globe-layer`+(c?` flat`:``),"data-state":g,ref:s,"aria-hidden":g===`hidden`,onPointerDown:()=>d&&o(),children:[e&&(0,V.jsx)(`canvas`,{"aria-label":`Earth. Drag to turn, scroll to zoom, double-click to recentre.`}),O.map((e,t)=>(0,V.jsx)(`button`,{className:`pin`+(i===e.id?` on`:``)+(n===e.id?` hot`:``),"data-priority":i===e.id?3:n===e.id?2:1,tabIndex:-1,"aria-label":`Show opportunities in `+e.name,onClick:()=>a(e.id),style:c?{display:`none`}:void 0,"data-index":t,children:(0,V.jsx)(_r,{city:e,yours:h.some(t=>t.city===e.id)})},e.id)),c&&(0,V.jsx)(yr,{hover:n,selected:i,onPin:a}),d===`down`&&_&&(0,V.jsxs)(`div`,{className:`arrival`+(p>=1&&!m?` waiting`:``),role:`status`,children:[(0,V.jsx)(`small`,{children:p<1?`Descending to`:m?`Arriving in`:`Building the streets and buildings of`}),(0,V.jsx)(`em`,{children:_.name}),(0,V.jsx)(`span`,{className:`arrival-bar`,children:(0,V.jsx)(`i`,{style:p>=1&&!m?void 0:{width:Math.round(p*100)+`%`}})}),(0,V.jsxs)(`button`,{className:`skip`,onClick:o,"aria-label":`Skip the descent`,children:[`Skip`,(0,V.jsx)(`span`,{className:`key-hint`,children:` (Esc)`})]})]})]})}function yr({hover:e,selected:t,onPin:n}){let r=(0,M.useRef)(null),i=q(e=>e.customs),[a,o]=(0,M.useState)([0,0]);(0,M.useEffect)(()=>{let e=r.current,t=new ResizeObserver(()=>o([e.clientWidth,e.clientHeight]));t.observe(e);let n=cr(e,{anchors:()=>Array.from(e.querySelectorAll(`.pin`))});return()=>{t.disconnect(),n.stop()}},[]);let s=e=>(e+128)/62*a[0],c=e=>(50-e)/26*a[1];return(0,V.jsx)(`div`,{className:`flat-globe`,ref:r,role:`group`,"aria-label":`Map of the cities`,children:O.map(r=>(0,V.jsx)(`button`,{className:`pin flat-city`+(t===r.id?` on`:``)+(e===r.id?` hot`:``),"data-priority":t===r.id?3:1,style:{transform:`translate3d(${s(r.center[0]).toFixed(1)}px, ${c(r.center[1]).toFixed(1)}px, 0)`},onClick:()=>n(r.id),"aria-label":`Show opportunities in `+r.name,tabIndex:-1,children:(0,V.jsx)(_r,{city:r,yours:i.some(e=>e.city===r.id)})},r.id))})}function br({onExplore:e,onParallel:t,setHover:n,picked:r,setPicked:i,onAbout:a,rising:o}){let s=q(e=>e.persona),c=q(e=>e.personaBase),l=q(e=>e.customs),u=q(e=>e.lives),d=q(e=>e.lives.find(t=>t.id===e.active)??null),f=U(e=>e.direction===`down`),[p,m]=(0,M.useState)(!1),[h,g]=(0,M.useState)(null),[_,v]=(0,M.useState)(!1),y=O.find(e=>e.id===r)??O[0],b=d?Fn(d,Se(W(d))):null;return(0,V.jsxs)(`main`,{className:`landing`+(f?` leaving`:``)+(o?` rising`:``),children:[(0,V.jsxs)(`header`,{className:`landing-top`,children:[(0,V.jsx)(en,{}),(0,V.jsxs)(`nav`,{className:`landing-nav`,"aria-label":`Session`,children:[(0,V.jsxs)(`a`,{className:`ghost launch-film`,href:`./film/`,"aria-label":`Watch film`,title:`Watch film`,children:[(0,V.jsx)(Ue,{size:16,"aria-hidden":`true`}),` `,(0,V.jsx)(`span`,{children:`Watch film`})]}),u.length>=2&&(0,V.jsxs)(`button`,{className:`ghost`,onClick:t,children:[(0,V.jsx)(Ge,{size:16,"aria-hidden":`true`}),` Parallel lives`]})]})]}),(0,V.jsx)(`div`,{className:`globe-window`,"aria-hidden":`true`,onClick:e=>xr(e.clientX,e.clientY,i)}),(0,V.jsxs)(`section`,{className:`intro`,"aria-labelledby":`promise`,children:[(0,V.jsxs)(`h1`,{id:`promise`,children:[`Explore the life `,(0,V.jsx)(`em`,{children:`behind`}),` every opportunity.`]}),(0,V.jsx)(`p`,{className:`lede`,children:`Choose a city; live its first ninety days.`}),(0,V.jsxs)(`div`,{className:`choose`,children:[(0,V.jsx)(`div`,{className:`city-tabs`,role:`tablist`,"aria-label":`Cities`,onKeyDown:e=>{if(e.key!==`ArrowRight`&&e.key!==`ArrowLeft`&&e.key!==`Home`&&e.key!==`End`)return;e.preventDefault();let t=O.findIndex(e=>e.id===y.id),n=O.length,r=e.key===`Home`?0:e.key===`End`?n-1:(t+(e.key===`ArrowRight`?1:-1)+n)%n;i(O[r].id),e.currentTarget.children[r].focus()},children:O.map(e=>(0,V.jsxs)(`button`,{role:`tab`,id:`tab-`+e.id,"aria-selected":e.id===y.id,"aria-controls":`city-panel`,tabIndex:e.id===y.id?0:-1,onClick:()=>i(e.id),onMouseEnter:()=>n(e.id),onMouseLeave:()=>n(null),onFocus:()=>n(e.id),onBlur:()=>n(null),children:[e.name,l.some(t=>t.city===e.id)&&(0,V.jsx)(`i`,{className:`yours-dot`,"aria-label":`has your opportunity`})]},e.id))}),(0,V.jsx)(Sr,{city:y,customs:l,onExplore:e,onEdit:g}),(0,V.jsxs)(`button`,{className:`link define`,onClick:()=>g(nr(y.id)),"aria-label":`Define your own opportunity in `+y.name,children:[(0,V.jsx)(qe,{size:16,"aria-hidden":`true`}),` Your own offer`]})]}),(0,V.jsxs)(`div`,{className:`who`,children:[(0,V.jsxs)(`p`,{className:`who-line`,title:$n(s),children:[(0,V.jsx)(`span`,{className:`sr-only`,children:`You are simulated as `}),(0,V.jsx)(`strong`,{children:s.label}),(0,V.jsxs)(`span`,{className:`sr-only`,children:[`. `,$n(s)]})]}),(0,V.jsx)(`button`,{className:`link`,onClick:()=>m(!0),"aria-label":`Edit: build your profile`,children:`Edit`})]}),b&&d&&(0,V.jsxs)(`button`,{className:`resume`,onClick:()=>J.go(`city`),children:[(0,V.jsxs)(`span`,{children:[(0,V.jsx)(`small`,{children:`Continue`}),b.city,` · `,b.role,b.home?` · `+b.home:``]}),(0,V.jsx)(ze,{size:16,"aria-hidden":`true`})]})]}),(0,V.jsxs)(`footer`,{className:`landing-foot`,children:[(0,V.jsxs)(`p`,{className:`foot-line`,children:[(0,V.jsx)(`span`,{className:`mark`,title:`Offers, employers and homes are illustrative; streets, buildings and terrain are real`,children:`Illustrative`}),` `,(0,V.jsx)(`button`,{className:`link`,onClick:a,children:`About the data`}),` `,_?(0,V.jsxs)(`span`,{className:`confirm`,role:`group`,"aria-label":`Start over`,children:[`Clear your profile, opportunities and lives?`,` `,(0,V.jsx)(`button`,{className:`link`,onClick:()=>{J.startOver(),v(!1)},children:`Clear`}),` `,(0,V.jsx)(`button`,{className:`link`,onClick:()=>v(!1),children:`Keep`})]}):(0,V.jsx)(`button`,{className:`link`,onClick:()=>v(!0),children:`Start over`})]}),(0,V.jsx)(`button`,{className:`icon recentre`,onClick:()=>X.orbit?.reset(),"aria-label":`Recentre the globe`,title:`Recentre the globe`,children:(0,V.jsx)(Ye,{size:20,"aria-hidden":`true`})})]}),p&&(0,V.jsx)(pn,{title:`Who you are`,close:()=>m(!1),wide:!0,children:(0,V.jsx)(M.Suspense,{fallback:(0,V.jsx)(`p`,{className:`muted`,children:`Loading the profile builder…`}),children:(0,V.jsx)(hr,{city:y.id,customs:l,persona:s,base:c})})}),h&&(0,V.jsx)(pn,{title:l.some(e=>e.id===h.id)?`Edit your opportunity`:`Your own opportunity`,close:()=>g(null),wide:!0,children:(0,V.jsx)(M.Suspense,{fallback:(0,V.jsx)(`p`,{className:`muted`,children:`Loading the editor…`}),children:(0,V.jsx)(gr,{value:h,persona:s,onCancel:()=>g(null),onDelete:l.some(e=>e.id===h.id)?()=>(J.removeCustom(h.id),g(null)):void 0,onSave:(t,n)=>{J.saveCustom(t),g(null),i(t.city),n&&e(t.id)}})})})]})}function xr(e,t,n){let r=null;document.querySelectorAll(`.globe-layer > .pin`).forEach((n,i)=>{if(n.style.visibility===`hidden`)return;let a=[n.querySelector(`[data-mark]`),n.querySelector(`[data-tag]`)].map(e=>e?.getBoundingClientRect());for(let n of a){if(!n)continue;let a=Math.hypot(Math.max(n.left-e,0,e-n.right),Math.max(n.top-t,0,t-n.bottom));a<24&&(!r||a<r[0])&&(r=[a,O[i].id])}}),r&&n(r[1])}function Sr({city:e,customs:t,onExplore:n,onEdit:r}){let i=[...t.filter(t=>t.city===e.id),...D.filter(t=>t.city===e.id)];return(0,V.jsx)(`div`,{className:`city-offers`,"data-city":e.id,role:`tabpanel`,id:`city-panel`,"aria-labelledby":`tab-`+e.id,children:(0,V.jsx)(`ul`,{children:i.map(t=>(0,V.jsxs)(`li`,{className:A(t.id)?`mine`:void 0,children:[(0,V.jsxs)(`button`,{className:`opp`,onClick:()=>n(t.id),"aria-label":`Explore ${t.title} at ${t.employer}, ${e.name}`,children:[(0,V.jsxs)(`span`,{className:`opp-title`,children:[t.title,(0,V.jsxs)(`small`,{children:[t.employer,A(t.id)?` · yours`:``]})]}),(0,V.jsx)(`span`,{className:`opp-pay`,title:be(t),children:Ce(t)}),(0,V.jsx)(Ve,{size:16,"aria-hidden":`true`})]}),A(t.id)&&(0,V.jsx)(`button`,{className:`link edit-opp`,onClick:()=>r(t),"aria-label":`Edit `+t.title,children:`Edit`})]},t.id))})})}var Cr=new Set,Z={day:0,minute:460,playing:!1,speed:1,span:`day`},Q={get:()=>Z,set(e){let t={...Z,...e};t.day=Math.max(0,Math.min(89,Math.round(t.day))),t.minute=Math.max(0,Math.min(1439,t.minute)),(t.day!==Z.day||t.minute!==Z.minute||t.playing!==Z.playing||t.speed!==Z.speed||t.span!==Z.span)&&(Z=t,Cr.forEach(e=>e()))},subscribe(e){return Cr.add(e),()=>Cr.delete(e)}};function wr(e){return(0,M.useSyncExternalStore)(Q.subscribe,()=>e(Q.get()))}function Tr(e,t){let n=wr(e=>e.playing);(0,M.useEffect)(()=>{if(!n)return;let r=performance.now(),i=0,a=0,o=n=>{if(i=requestAnimationFrame(o),document.hidden){r=n;return}let s=Math.min(.1,(n-r)/1e3);r=n;let c=Q.get();if(c.span===`season`){if(a+=s*4*c.speed,a<1)return;let e=Math.floor(a);a-=e;let n=Math.min(t-1,c.day+e);Q.set({day:n,playing:n<t-1});return}let l=e.filter(e=>!!e).map(e=>e.days[c.day]).filter(e=>!!e),u=l.some(e=>e.journeys.some(e=>c.minute>=e.start-2&&c.minute<=e.end+1)),d=l.flatMap(e=>e.journeys.map(e=>e.start-2)).filter(e=>e>c.minute).reduce((e,t)=>Math.min(e,t),1440),f=u?2.4:75,p=Math.min(c.minute+s*f*c.speed,u?1440:d);p>=1439?(p=1439,Q.set({minute:p,playing:!1})):Q.set({minute:p})};return i=requestAnimationFrame(o),()=>cancelAnimationFrame(i)},[n,e,t])}var Er={views:[]},Dr=(0,M.lazy)(()=>Y(()=>import(`./City-D0OoOHeg.js`).then(e=>e.t).then(e=>({default:e.CityScreen})),__vite__mapDeps([14,2,1,15,16,17,4,18,8,7,5,13,19,3,6,9,10,11,12]))),Or=(0,M.lazy)(()=>Y(()=>import(`./Results-Cfy0MBDp.js`).then(e=>({default:e.ParallelScreen})),__vite__mapDeps([20,1,2,15,16,17,4,18,8,7,5,13,19,3,6,9]))),kr=()=>Promise.all([Y(()=>import(`./City-D0OoOHeg.js`).then(e=>e.t),__vite__mapDeps([14,2,1,15,16,17,4,18,8,7,5,13,19,3,6,9,10,11,12])),Y(()=>import(`./engine-9mcpwwOf.js`),__vite__mapDeps([6,1,2,7,4,8,5,3,9])),Y(()=>import(`./city-5oVHJdQM.js`).then(e=>e.r),__vite__mapDeps([19,2,4,16,17]))]),Ar=e=>new Promise(t=>setTimeout(t,e));function jr(e,t){return new Promise(n=>{if(e())return n(!0);let r=H.subscribe(()=>{e()&&(r(),clearTimeout(i),n(!0))}),i=setTimeout(()=>{r(),n(!1)},t)})}var $=0,Mr=0;function Nr(){let e=H.get();e.direction&&($++,Mr++,e.direction===`down`?(H.set({direction:null,globeOver:!1,handoff:!1}),Er.views[0]?.command(`overview`)):(H.set({direction:null,globeOver:!1}),J.go(`arrive`)))}async function Pr(e){let t=k(e);if(!t||H.get().direction===`down`)return;let n=++$;H.set({direction:null,globeOver:!1});let r=Pn(``,K.get().persona,t),{id:i,...a}=r;J.add(a);let o=kr();Q.set({day:0,minute:r.mobility.depart-20,span:`day`,playing:!1});let s=xe(t.city),c=X.orbit,l=Y(()=>import(`./metros-DdmpmGdD.js`).then(e=>e.n).then(e=>e.loadMetro(t.city)),__vite__mapDeps([9,2,7,4,3,5]));if(!c||gn()||s<0||s>=X.pins){J.go(`city`);return}Promise.all([l,o]).then(([e,[,,n]])=>c.setDate(n.sceneInstant({net:e.net,day:1,minute:Q.get().minute,start:t.start}),3)).catch(()=>{}),H.set({direction:`down`,city:t.city,progress:0,handoff:!1,globeOver:!0}),J.go(`city`);let u=Mr>0,d=await c.fly(s,{duration:u?3400:5200,onProgress:e=>n===$&&H.set({progress:e})});if(n!==$)return;if(!d){H.set({direction:null,globeOver:!1,handoff:!1});return}if(await jr(()=>H.get().cityReady,3e4),n!==$)return;let f=Er.views[0];if(H.set({handoff:!0}),f){let e=f.arrive(d,{hold:u?.4:.6,duration:u?2.4:3.6});await Promise.race([e.shown,Ar(1500)])}n===$&&(H.set({globeOver:!1}),await Ar(1e3),n===$&&(Mr++,H.set({direction:null,handoff:!1})))}async function Fr(){let e=H.get().direction;if(e===`down`){$++,H.set({direction:null,globeOver:!1,handoff:!1}),X.orbit?.reset(),J.go(`arrive`);return}if(e)return;let t=++$,n=K.get(),r=n.lives.find(e=>e.id===n.active),i=r?W(r):null,a=i?xe(i):-1,o=X.orbit,s=Er.views[0];if(!r||!i||!o||gn()||a<0||a>=X.pins||!s){J.go(`arrive`);return}let c=Se(i);if(c){let e=Q.get(),[{lifeOf:t},{sceneInput:n},{sceneInstant:i}]=await Promise.all([Y(()=>import(`./engine-9mcpwwOf.js`),__vite__mapDeps([6,1,2,7,4,8,5,3,9])),Y(()=>import(`./scene-input-dghNfQvQ.js`).then(e=>e.a),__vite__mapDeps([18,2,8,7,4,5])),Y(()=>import(`./city-5oVHJdQM.js`).then(e=>e.r),__vite__mapDeps([19,2,4,16,17]))]);o.setDate(i(n(c,t(r,c),e.day,e.minute,r.id)))}if(Q.set({playing:!1}),H.set({direction:`up`,city:i,globeOver:!1,handoff:!1,progress:1}),s.depart(3.6),await Ar(1200),t!==$)return;let l=o.ascend(a,{duration:4200,onProgress:e=>t===$&&H.set({progress:e})});H.set({globeOver:!0}),await Ar(900),t===$&&(J.go(`arrive`),await l,t===$&&H.set({direction:null,globeOver:!1}))}function Ir(){K.set(e=>{let t=e.lives,n=e.next,r=t.find(t=>t.id===e.active)??t[0];if(!r)return e;let i=e.parallel.filter(e=>t.some(t=>t.id===e));i.includes(r.id)||(i=[r.id,...i].slice(0,4));for(let e of t)i.length<3&&!i.includes(e.id)&&(i=[...i,e.id]);if(i.length<2){let e=k(r.opportunity),a=e.pay.kind,o=D.filter(t=>t.city!==e.city&&t.pay.kind===a).slice(0,2).map(e=>Pn(`l`+n++,r.persona,e));t=[...t,...o],i=[...i,...o.map(e=>e.id)]}return{...e,lives:t,next:n,parallel:i,active:r.id,screen:`parallel`}})}function Lr(){let e=q(e=>e.screen),t=U(e=>e.direction),n=U(e=>e.cityReady),[r,i]=(0,M.useState)(e===`arrive`),[a,o]=(0,M.useState)(null),[s,c]=(0,M.useState)(()=>{let e=K.get(),t=e.lives.find(t=>t.id===e.active);return t?W(t):`seattle`}),[l,u]=(0,M.useState)(!1);return(0,M.useEffect)(()=>{let e=()=>u(!0);return addEventListener(`odyssey:about`,e),()=>removeEventListener(`odyssey:about`,e)},[]),(0,M.useEffect)(()=>{if(e===`arrive`&&i(!0),r||!n)return;let t=setTimeout(()=>i(!0),4e3);return()=>clearTimeout(t)},[e,n,r]),(0,M.useEffect)(()=>{let e=e=>{if(H.get().direction&&(e.key===`Escape`||e.key===`Enter`||e.key===` `)){e.preventDefault(),Nr();return}if(K.get().screen===`arrive`||document.querySelector(`dialog[open]`)||e.target?.closest(`input, select, textarea, button, [contenteditable]`))return;let t=Q.get();if(e.code===`Space`)e.preventDefault(),Q.set({playing:!t.playing});else if(e.key===`ArrowLeft`||e.key===`ArrowRight`){let n=e.key===`ArrowLeft`?-1:1;Q.set(t.span===`season`?{day:t.day+n,playing:!1}:{minute:t.minute+n*15,playing:!1})}else e.key===`Escape`&&K.get().panel&&J.panel(null)};return window.addEventListener(`keydown`,e),()=>window.removeEventListener(`keydown`,e)},[]),(0,V.jsxs)(V.Fragment,{children:[(0,V.jsxs)(M.Suspense,{fallback:e===`arrive`?null:(0,V.jsx)(`div`,{className:`deck-loading`,role:`status`,children:`Loading the city instruments…`}),children:[e===`city`&&(0,V.jsx)(Dr,{onEarth:Fr,onParallel:Ir}),e===`parallel`&&(0,V.jsx)(Or,{onEarth:()=>J.go(`arrive`),onOpen:e=>{J.activate(e),J.go(`city`)}})]}),(0,V.jsx)(vr,{mounted:r||e===`arrive`||!!t,visible:e===`arrive`,hover:a,selected:s,onPin:c,onSkip:Nr}),e===`arrive`&&(0,V.jsx)(br,{onExplore:Pr,onParallel:Ir,setHover:o,picked:s,setPicked:c,onAbout:()=>u(!0),rising:t===`up`}),l&&(0,V.jsx)(Rr,{close:()=>u(!1)})]})}function Rr({close:e}){return(0,V.jsxs)(pn,{title:`About the data`,close:e,children:[(0,V.jsx)(`p`,{children:`You choose who you are, a city and an offer. Odyssey simulates the ninety days that follow: where you sleep, how you get to work, what you spend, what goes wrong and how you recover. Every number on screen comes from the REACH engine running in this browser; nothing leaves it unless you choose an AI provider and give it your own key. Your profile stays in this tab.`}),(0,V.jsx)(`h3`,{children:`What is real, what is synthetic`}),(0,V.jsxs)(`ul`,{className:`bullets`,children:[(0,V.jsx)(`li`,{children:`Streets, buildings, terrain, water, parks and places come from OpenStreetMap and public elevation data.`}),(0,V.jsx)(`li`,{children:`Employers, offers, authored homes, venues and transit lines are fictional scenario design.`}),(0,V.jsx)(`li`,{children:`About 300 listings per city are synthetic: an authored rent model places them on real building footprints.`}),(0,V.jsx)(`li`,{children:`Taxes are modelled assumptions with a confidence for every rate, not tax advice.`}),(0,V.jsx)(`li`,{children:`Weather follows authored climate normals with a fixed seed; it is not a forecast.`})]}),(0,V.jsx)(`h3`,{children:`How a season is simulated`}),(0,V.jsx)(`p`,{children:`Every day is scheduled (sleep, meals, work, errands, exercise, friends, weekends) and every trip is routed on the street graph with terrain, road classes, a timetable, weather and congestion. Money is an integer-cent ledger that reconciles to the cent. Uncertainty comes from 64 runs with matched seeds, so two plans see the same weather and delays.`}),(0,V.jsx)(`h3`,{children:`Ask REACH`}),(0,V.jsx)(`p`,{children:`Four agents (Housing Scout, Life Planner, Recovery and Narrator) answer through the engine’s tools, and every number in an answer is checked against the tool results. Without a model, the local deterministic planner answers with rules and templates and says so.`}),(0,V.jsx)(`h3`,{children:`Keys`}),(0,V.jsx)(`p`,{children:`Space plays or pauses. The arrow keys move 15 minutes, or a day in the 90-day view. Escape closes a panel.`}),(0,V.jsx)(`p`,{children:(0,V.jsx)(`a`,{className:`link`,href:`/odyssey/geo/SOURCES.md`,target:`_blank`,rel:`noreferrer`,children:`Sources and licences`})})]})}(0,Qe.createRoot)(document.getElementById(`root`)).render((0,V.jsx)(Lr,{}));export{qe as $,xn as A,an as B,On as C,An as D,bn as E,H as F,tn as G,un as H,U as I,fn as J,on as K,en as L,_n as M,vn as N,kn as O,Tn as P,Ye as Q,rn as R,jn as S,En as T,nn as U,cn as V,dn as W,Yt as X,ln as Y,Ze as Z,W as _,Y as a,Fn as b,tr as c,er as d,Ge as et,Yn as f,q as g,zn as h,Tr as i,Dn as j,Sn as k,Xn as l,J as m,Q as n,N as nt,cr as o,Jn as p,pn as q,wr as r,nr as s,Er as t,Ve as tt,Zn as u,Mn as v,yn as w,Pn as x,Nn as y,sn as z};