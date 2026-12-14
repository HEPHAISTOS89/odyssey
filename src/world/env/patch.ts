import * as T from 'three'
import { solarGLSL } from '../solar'
import { noiseGLSL } from './noise'
import { atmosphereGLSL, cloudGLSL, skyLookupGLSL } from './sky'

/** Uniforms every environment surface reads; owned by `Lighting`, shared by reference. */
export type EnvUniforms = Record<string, T.IUniform>

export interface Patch {
  /** Unique per shader variant: three caches programs by this key. */
  key: string
  uniforms?: EnvUniforms
  vertexPars?: string
  /** Runs after `project_vertex`; `transformed`, `vWorld` and `vWorldNormal` are available. */
  vertex?: string
  /** Runs before `begin_vertex`; may edit `objectNormal`. */
  preVertex?: string
  /** Runs after `begin_vertex`; may edit `transformed`. */
  displace?: string
  fragmentPars?: string
  /** After `color_fragment`: set `diffuseColor`. Locals: `eyeDir` (to eye, world), `Nw` (world normal). */
  surface?: string
  /** After `roughnessmap_fragment`. */
  roughness?: string
  /** After `metalnessmap_fragment`. */
  metalness?: string
  /** After `normal_fragment_maps`: may edit view-space `normal`. */
  normal?: string
  /** After `emissivemap_fragment`: add to `totalEmissiveRadiance`. */
  emissive?: string
  /** After `lights_physical_fragment`: edit `material` (specular colour, diffuse share). */
  material?: string
  /** After `lights_fragment_maps`: edit the image-based `radiance` and `iblIrradiance`. */
  ibl?: string
  /** After `aomap_fragment`: scale `reflectedLight`. */
  occlusion?: string
  /** Skip aerial perspective (the caller applies its own). */
  noFog?: boolean
  /** No atlas, cascade or cloud shadows (distant geometry where they only alias). */
  noShadow?: boolean
  /** GLSL expression 0…1: how much of the surface is a mirror for the screen-space reflections (water, glass);
   * written to the HDR target's alpha as 1 − ½·mirror. */
  mirror?: string
}

const fragmentCommon = /* glsl */ `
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
${solarGLSL}
${atmosphereGLSL}
${skyLookupGLSL}
${noiseGLSL}
${cloudGLSL}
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
`

// The sun's own shadow line is dropped and replaced, right after the light info, by cascades blended
// into the city atlas; whitespace in three's bundled chunks varies, so only single lines are matched.
const shadowLine =
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;'
const infoLine = 'getSunLightInfo( sunLight, directLight );'
const chunk = T.ShaderChunk.lights_fragment_begin
if (!chunk.includes(shadowLine) || !chunk.includes(infoLine)) throw Error('three sun light chunk changed')
const sunLoopPatched = chunk.replace(shadowLine, '').replace(
  infoLine,
  `${infoLine}
		float sunVisibility = farShadow( vWorld, vWorldNormal ) * cloudShadow( vWorld );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		if ( csmOn > .5 ) {
			float nearShadow = getSunShadow( sunShadowMap[ i ], sunLightShadows[ i ], UNROLLED_LOOP_INDEX );
			float reach = sunShadowCascade[ 1 ].y;
			float blend = smoothstep( reach * .72, reach * .96, vSunShadowWorldPosition.w );
			sunVisibility = mix( nearShadow * cloudShadow( vWorld ), sunVisibility, blend );
		}
		#endif
		directLight.color *= sunVisibility;`,
)

/** Turn a built-in lit material into an environment surface: far-atlas + cascade shadows, cloud
 * shadows, aerial perspective, plus the caller's procedural surface code. */
export function patch<M extends T.MeshStandardMaterial>(material: M, env: EnvUniforms, p: Patch): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env, p.uniforms ?? {})
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWorld;
varying vec3 vWorldNormal;
${p.vertexPars ?? ''}`,
      )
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
      .replace('#include <common>', `#include <common>\n${fragmentCommon}\n${p.fragmentPars ?? ''}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 eyeDir=normalize(cameraPosition-vWorld);
vec3 Nw=normalize(vWorldNormal);
${p.surface ?? ''}`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.roughness ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${p.metalness ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.normal ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.emissive ?? ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${p.material ?? ''}`)
      .replace('#include <lights_fragment_begin>', p.noShadow ? chunk.replace(shadowLine, '') : sunLoopPatched)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${p.ibl ?? ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${p.occlusion ?? ''}`)
      .replace('#include <fog_fragment>', p.noFog ? '' : 'gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWorld);')
      .replace('#include <opaque_fragment>', p.mirror ? `gl_FragColor=vec4(outgoingLight,1.-.5*clamp(${p.mirror},0.,1.));` : '#include <opaque_fragment>')
  }
  // the sky model carries an isotropic multiple-scattering term and the city probe the bounce off streets and walls;
  // this is the share of higher orders neither holds
  material.envMapIntensity = p.ibl === undefined ? 1.2 : 1.1
  material.customProgramCacheKey = () => 'env:' + p.key
  return material
}
