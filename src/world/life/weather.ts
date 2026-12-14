import * as T from 'three'
import { glow, lampPhotometryGLSL } from './materials'
import type { Ground } from '../env/ground'
import { LAMPS, type LifeUniforms } from './uniforms'

/** Street-level rain: falling streaks in two boxes that travel with the camera (animated entirely on the GPU), a
 * close one and a wide sparse one so the rain still reads down the street, and splash rings on the ground near it.
 * Each drop is lit where it falls: by the sky, by the nearest lamps with a strong forward lobe (rain glitters
 * against a lamp you look towards) and by the light field (lamps and shopfronts further off). Visible only when
 * `frame.wet`. */
const near = { box: new T.Vector3(70, 36, 70), count: 7000, range: [2, 6, 24, 34], stretch: 1, alpha: 0.16 }
const far = { box: new T.Vector3(240, 70, 240), count: 9000, range: [22, 34, 95, 120], stretch: 2.2, alpha: 0.13 }

const fallFallback = { lifeField: { value: null }, lifeFieldBox: { value: new T.Vector4() }, lifeLampColor: { value: new T.Color(1, 0.84, 0.64) } }

export class Rain {
  readonly group = new T.Group()
  private layers: T.LineSegments[] = []
  private splashes: T.InstancedMesh
  private life: Float32Array
  private where: Float32Array
  private m = new T.Matrix4()
  private c = new T.Color()
  private fwd = new T.Vector3()
  private random: () => number
  private center = { value: new T.Vector3() }
  private light = { value: 1 }
  constructor(
    readonly ground: Ground,
    u: LifeUniforms,
    count = near.count,
  ) {
    this.group.name = 'street-life:rain'
    let seed = 99
    this.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
    for (const layer of [
      { ...near, count },
      { ...far, count: Math.round((far.count * count) / near.count) },
    ]) {
      const pos = new Float32Array(layer.count * 6)
      const seedAttr = new Float32Array(layer.count * 2)
      const tail = new Float32Array(layer.count * 2)
      for (let i = 0; i < layer.count; i++) {
        const x = this.random() * layer.box.x,
          y = this.random() * layer.box.y,
          z = this.random() * layer.box.z
        pos.set([x, y, z, x, y, z], i * 6)
        seedAttr[i * 2] = seedAttr[i * 2 + 1] = this.random()
        tail[i * 2 + 1] = 1
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(pos, 3))
      g.setAttribute('tail', new T.BufferAttribute(tail, 1))
      g.setAttribute('seed', new T.BufferAttribute(seedAttr, 1))
      const streaks = new T.LineSegments(
        g,
        new T.ShaderMaterial({
          uniforms: {
            center: this.center,
            size: { value: layer.box },
            time: u.lifeTime,
            light: this.light,
            range: { value: new T.Vector4(...layer.range) },
            stretch: { value: layer.stretch },
            alpha: { value: layer.alpha },
            lifeLamp: u.lifeLamp,
            lifeField: u.lifeField ?? fallFallback.lifeField,
            lifeFieldBox: u.lifeFieldBox ?? fallFallback.lifeFieldBox,
            lifeLampColor: u.lifeLampColor ?? fallFallback.lifeLampColor,
          },
          transparent: true,
          depthWrite: false,
          vertexShader: /* glsl */ `
          attribute float tail;
          attribute float seed;
          uniform vec3 center;
          uniform vec3 size;
          uniform float time;
          uniform float light;
          uniform vec4 range;
          uniform float stretch;
          uniform vec4 lifeLamp[${LAMPS}];
          uniform sampler2D lifeField;
          uniform vec4 lifeFieldBox;
          uniform vec3 lifeLampColor;
          varying float fade;
          varying vec3 lit;
          ${lampPhotometryGLSL}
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
            for (int i = 0; i < ${LAMPS}; i++) {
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
          }`,
          fragmentShader: /* glsl */ `
          uniform float alpha;
          varying float fade;
          varying vec3 lit;
          void main(){ gl_FragColor = vec4(lit, alpha * fade); }`,
        }),
      )
      streaks.frustumCulled = false
      streaks.renderOrder = 5
      this.layers.push(streaks)
      this.group.add(streaks)
    }
    const ring = new T.RingGeometry(0.8, 1, 14).rotateX(-Math.PI / 2)
    const n = 220
    this.splashes = new T.InstancedMesh(ring, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, ...glow }), n)
    this.splashes.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    this.splashes.frustumCulled = false
    this.life = new Float32Array(n).map(() => this.random())
    this.where = new Float32Array(n * 3)
    this.group.add(this.splashes)
  }

  update(wet: boolean, camera: T.Camera, delta: number, daylight: number, reduced: boolean) {
    this.group.visible = wet
    if (!wet) return
    const cam = camera.position
    this.center.value.copy(cam)
    this.light.value = 0.025 + 0.875 * daylight
    if (reduced) {
      this.splashes.count = 0
      return
    }
    const fwd = this.fwd
    camera.getWorldDirection(fwd)
    const n = this.splashes.instanceMatrix.count
    for (let i = 0; i < n; i++) {
      this.life[i] += delta * 2.6
      if (this.life[i] >= 1 || this.where[i * 3 + 1] === 0) {
        this.life[i] %= 1
        // Mostly in view, within ~28 m.
        const d = 2 + this.random() * 18,
          a = (this.random() - 0.5) * 1.6
        const h = Math.atan2(fwd.x, fwd.z) + a
        const x = cam.x + Math.sin(h) * d,
          z = cam.z + Math.cos(h) * d
        this.where[i * 3] = x
        this.where[i * 3 + 1] = this.ground.height(x, z) + 0.09
        this.where[i * 3 + 2] = z
      }
      const t = this.life[i]
      const r = 0.02 + t * 0.09
      this.m.makeScale(r, 1, r).setPosition(this.where[i * 3], this.where[i * 3 + 1], this.where[i * 3 + 2])
      this.splashes.setMatrixAt(i, this.m)
      this.splashes.setColorAt(i, this.c.setScalar((1 - t) * (1 - t) * 0.1 * (0.35 + 0.65 * daylight)))
    }
    this.splashes.count = n
    this.splashes.instanceMatrix.needsUpdate = true
    this.splashes.instanceColor!.needsUpdate = true
  }

  dispose() {
    for (const l of this.layers) {
      l.geometry.dispose()
      ;(l.material as T.Material).dispose()
    }
    this.splashes.geometry.dispose()
    ;(this.splashes.material as T.Material).dispose()
  }
}
