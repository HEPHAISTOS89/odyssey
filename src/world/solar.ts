import * as T from 'three'

/** City-wide sun depth atlas for static casters (layer 3). It covers what the camera-fitted
 * cascades do not reach and is re-rendered only when the light moves by more than `tolerance`. */
export class SolarMap {
  private target: T.WebGLRenderTarget
  private light: T.OrthographicCamera
  private material = new T.MeshDepthMaterial({ side: T.DoubleSide })
  private last = new T.Vector3()
  private dirty = true
  uniforms: {
    solar: { value: T.DepthTexture }
    projectionSun: { value: T.Matrix4 }
    pixel: { value: number }
  }
  constructor(
    size: number,
    extent = 3300,
    private tolerance = 0.0045,
  ) {
    const depth = new T.DepthTexture(size, size, T.UnsignedIntType)
    this.target = new T.WebGLRenderTarget(size, size, { depthTexture: depth })
    this.light = new T.OrthographicCamera(-extent, extent, extent, -extent, 10, 16000)
    this.uniforms = {
      solar: { value: depth },
      projectionSun: { value: new T.Matrix4() },
      pixel: { value: 1 / size },
    }
    this.light.layers.set(3)
  }
  invalidate() {
    this.dirty = true
  }
  update(renderer: T.WebGLRenderer, scene: T.Scene, dir: T.Vector3) {
    if (!this.dirty && this.last.distanceTo(dir) < this.tolerance) return false
    this.dirty = false
    this.last.copy(dir)
    const d = dir.y < 0.06 ? new T.Vector3(dir.x, 0.06, dir.z).normalize() : dir
    this.light.position.copy(d).multiplyScalar(8000)
    this.light.lookAt(0, 0, 0)
    this.light.updateMatrixWorld()
    this.uniforms.projectionSun.value.multiplyMatrices(this.light.projectionMatrix, this.light.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    const background = scene.background
    scene.background = null
    scene.overrideMaterial = this.material
    renderer.setRenderTarget(this.target)
    renderer.render(scene, this.light)
    renderer.setRenderTarget(previous)
    scene.overrideMaterial = null
    scene.background = background
    return true
  }
  dispose() {
    this.target.dispose()
    this.material.dispose()
  }
}

/** Atlas lookup with a 3×3 bilinear PCF; returns 1 outside the atlas. */
export const solarGLSL = `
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
}`
