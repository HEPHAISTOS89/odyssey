import * as T from 'three'
import { vertexRay } from './planet'
import { earth } from './astro'

/** NASA SVS Deep Star Maps 2020 background (bright stars removed), right ascension increasing to the left. */
export function milkyWay() {
  const uniforms = {
    rayProjection: { value: new T.Matrix4() },
    rayWorld: { value: new T.Matrix4() },
    milky: { value: null as T.Texture | null },
    sidereal: { value: 0 },
    gain: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertexRay,
    fragmentShader: /* glsl */ `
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
      }`,
    depthTest: false,
    depthWrite: false,
  })
  return { material, uniforms }
}

/** About 9,000 naked-eye stars extracted from the NASA SVS Hipparcos/Tycho foreground map (see public/globe/SOURCES.md):
 * 6 bytes each, right ascension and declination as Uint16, magnitude below the brightest in 0.05 steps, colour balance. */
export function stars(buffer: ArrayBuffer, pixelRatio: number) {
  const view = new DataView(buffer),
    count = Math.floor(buffer.byteLength / 6)
  const position = new Float32Array(count * 3),
    color = new Float32Array(count * 3),
    size = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const ra = (view.getUint16(i * 6, true) / 65535) * 360,
      dec = (view.getUint16(i * 6 + 2, true) / 65535) * 180 - 90
    const mag = view.getUint8(i * 6 + 4) * 0.05,
      tint = (view.getUint8(i * 6 + 5) - 128) / 600
    position.set(earth([ra, dec]), i * 3)
    // Magnitudes compressed (flux^0.55) so the naked-eye sky reads on a display; order and colour are kept.
    const flux = 10 ** (-0.4 * mag * 0.55)
    color.set([flux * (1 - 2.2 * tint), flux, flux * (1 + 2.2 * tint)], i * 3)
    size[i] = 1.5 + 2.4 * flux * flux
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('color', new T.BufferAttribute(color, 3))
  geometry.setAttribute('size', new T.BufferAttribute(size, 1))
  const uniforms = { gain: { value: 0 }, ratio: { value: pixelRatio } }
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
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
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main(){
          vec2 q = gl_PointCoord * 2. - 1.;
          float f = exp(-4.2 * dot(q, q));
          gl_FragColor = vec4(vColor * f, 1.);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  return { points, uniforms }
}
