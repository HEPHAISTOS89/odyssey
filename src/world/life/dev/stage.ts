import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/** Dev-only stand-in for city-env's lighting: a sun, a sky light, fog, ACES tone mapping and bloom.
 * It approximates what the real CityView will give street life; it is never shipped. */
export interface Stage {
  renderer: T.WebGLRenderer
  scene: T.Scene
  camera: T.PerspectiveCamera
  controls: OrbitControls
  sun: T.DirectionalLight
  sky: T.HemisphereLight
  daylight: number
  /** Sets light and sky for a minute of the day (Seattle summer: sunrise ≈ 5:20, sunset ≈ 21:05). */
  setMinute(minute: number): void
  render(): void
  /** Draw calls of the last render (scene pass only). */
  calls: number
  triangles: number
  /** Release the environment, its generator and the composer's targets. */
  dispose(): void
}
export function sunAt(minute: number) {
  const day = ((minute - 313) / (1265 - 313)) * Math.PI
  const elevation = Math.sin(day) * 1.05 - 0.05
  const azimuth = Math.PI * 0.5 + (minute / 1440 - 0.55) * Math.PI * 1.6
  return new T.Vector3(Math.cos(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.sin(azimuth) * Math.cos(elevation)).normalize()
}
export function createStage(opts: { bloom?: boolean; shadows?: boolean; env?: boolean } = {}): Stage {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = opts.shadows !== false
  renderer.shadowMap.type = T.PCFShadowMap
  document.body.appendChild(renderer.domElement)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(43, innerWidth / innerHeight, 1.1, 14000)
  camera.position.set(40, 25, 40)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = false
  const sun = new T.DirectionalLight(0xffffff, 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -90
  sun.shadow.camera.right = sun.shadow.camera.top = 90
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 900
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  const sky = new T.HemisphereLight(0xa8ccff, 0x51483d, 1.2)
  scene.add(sun, sun.target, sky)
  scene.fog = new T.Fog(0xb9cde0, 400, 5200)
  let composer: EffectComposer | null = null
  if (opts.bloom !== false) {
    const target = new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 })
    composer = new EffectComposer(renderer, target)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.55, 0.45, 1.05))
    composer.addPass(new OutputPass())
  }
  // A stand-in environment (sky dome with a city band) so paint and glass have something to reflect; the real
  // city supplies scene.environment itself.
  let envDay = -1
  // one generator for the page; each capture's target is the caller's to dispose, so the previous one is
  let pmrem: T.PMREMGenerator | null = new T.PMREMGenerator(renderer)
  let envTarget: T.WebGLRenderTarget | null = null
  const domeMat = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { day: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float day; varying vec3 d;
      void main(){
        float h = d.y;
        vec3 c = h > 0. ? mix(vec3(.62,.7,.8), vec3(.2,.36,.62), pow(h, .6)) : mix(vec3(.24,.23,.22), vec3(.1,.1,.1), -h);
        float b = step(abs(d.y - .07), .07) * (.55 + .45 * step(.5, fract(atan(d.z, d.x) * 7.)));
        c = mix(c, vec3(.16,.17,.18), b * .85);
        c *= .5 * (.03 + .97 * day);
        c += vec3(1.,.8,.5) * b * step(.8, fract(d.y * 90.)) * (1. - day) * .3;
        gl_FragColor = vec4(c, 1.);
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(50, 32, 16), domeMat)
  const domeScene = new T.Scene()
  domeScene.add(dome)
  const stage: Stage = {
    renderer,
    scene,
    camera,
    controls,
    sun,
    sky,
    daylight: 1,
    calls: 0,
    triangles: 0,
    setMinute(minute) {
      const dir = sunAt(minute)
      const d = T.MathUtils.smoothstep(dir.y, -0.12, 0.22)
      stage.daylight = d
      const low = 1 - T.MathUtils.smoothstep(dir.y, 0.05, 0.45)
      sun.color.setRGB(1, 0.93 - 0.28 * low, 0.84 - 0.5 * low)
      sun.intensity = 3.1 * T.MathUtils.smoothstep(dir.y, -0.02, 0.12)
      sun.visible = dir.y > -0.02
      // City nights keep some sky glow.
      sky.intensity = 0.32 + 0.95 * d
      sky.color.setRGB(0.25 + 0.41 * d, 0.32 + 0.48 * d, 0.55 + 0.45 * d)
      sky.groundColor.setRGB(0.1 + 0.22 * d, 0.09 + 0.19 * d, 0.09 + 0.15 * d)
      const fog = new T.Color().setRGB(0.02 + 0.7 * d, 0.03 + 0.77 * d, 0.06 + 0.82 * d)
      ;(scene.fog as T.Fog).color.copy(fog)
      scene.background = fog
      if (opts.env !== false && Math.abs(d - envDay) > 0.05) {
        envDay = d
        domeMat.uniforms.day.value = d
        const next = (pmrem ??= new T.PMREMGenerator(renderer)).fromScene(domeScene, 0.02)
        scene.environment = next.texture
        envTarget?.dispose()
        envTarget = next
      }
    },
    render() {
      const target = controls.target
      controls.update()
      sun.target.position.copy(target)
      const dir = sunAt(currentMinute)
      sun.position.copy(target).addScaledVector(dir, 400)
      sun.target.updateMatrixWorld()
      renderer.info.reset()
      renderer.info.autoReset = false
      if (composer) composer.render()
      else renderer.render(scene, camera)
      stage.calls = renderer.info.render.calls
      stage.triangles = renderer.info.render.triangles
    },
    dispose() {
      scene.environment = null
      envTarget?.dispose()
      envTarget = null
      pmrem?.dispose()
      pmrem = null
      dome.geometry.dispose()
      domeMat.dispose()
      composer?.dispose()
      controls.dispose()
      renderer.dispose()
    },
  }
  let currentMinute = 720
  const set = stage.setMinute
  stage.setMinute = (m) => {
    currentMinute = m
    set(m)
  }
  stage.setMinute(720)
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight)
    composer?.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  })
  return stage
}
