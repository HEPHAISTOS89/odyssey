import { useEffect, useRef, useState, type ReactNode } from 'react'
import { WebGLRenderer } from 'three'
import { Aperture, Compass, Focus, Landmark, Minus, Plus, Scan, UserRound } from 'lucide-react'
import type { Metro } from '../model/metro'
import type { Life } from '../model/life'
import { local, type XY } from '../model/offers'
import { attachControls, CityView, type CameraMode, type Command } from '../world/city'
import type { SceneInput, SceneLabels } from '../world/scene'
import { clockStore, useClock } from './clock'
import { flightStore } from './flight'
import { glyphOf, placesOf, sceneInput } from './scene-input'
import { Sources } from './Common'
import { stageViews } from './stage-views'
import { placeLabels } from './labels'
import { lifeClass, lifeTokens, token, tokenHex } from './tokens'
import { film } from '../world/dev/film'

export interface StageItem {
  id: string
  metro: Metro
  life: Life
  /** Header shown over a compact viewport. */
  title?: ReactNode
}

const hasWebGL2 = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}
/** One canvas, one renderer, one CityView per life (scissored viewports). Falls back to a 2D map. */
export function Stage({ items, onSelect }: { items: StageItem[]; onSelect?: (id: string) => void }) {
  const compact = items.length > 1
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef(items)
  latest.current = items
  const labels = useRef<SceneLabels[]>([])
  const [flat, setFlat] = useState(() => !hasWebGL2())
  const [missing] = useState(() => !hasWebGL2())
  const [loading, setLoading] = useState(!flat)
  const [mode, setMode] = useState<CameraMode>('overview')
  const [cameraOpen, setCameraOpen] = useState(false)
  const cameraRef = useRef<HTMLDivElement>(null)
  // the phone's list of modes closes on Escape and on a tap anywhere else
  useEffect(() => {
    if (!cameraOpen) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setCameraOpen(false)
    const away = (e: PointerEvent) => !cameraRef.current?.contains(e.target as Node) && setCameraOpen(false)
    addEventListener('keydown', key)
    addEventListener('pointerdown', away)
    return () => {
      removeEventListener('keydown', key)
      removeEventListener('pointerdown', away)
    }
  }, [cameraOpen])
  const day = useClock((c) => c.day)
  const key = items.map((i) => i.metro.offer.id).join(':') + (compact ? ':multi' : '')
  const profile = useRef(new URLSearchParams(location.search).has('profile'))

  useEffect(() => {
    if (flat) return
    const c = canvas.current!,
      root = host.current!
    let renderer: WebGLRenderer
    try {
      const context = c.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
      if (!context) throw Error('WebGL 2 unavailable')
      renderer = new WebGLRenderer({ canvas: c, context, antialias: true })
    } catch {
      setFlat(true)
      setLoading(false)
      return
    }
    setLoading(true)
    const surfaces = () => Array.from(root.querySelectorAll<HTMLElement>(':scope > .view-grid > .viewport'))
    const views: CityView[] = []
    let detach: (() => void) | undefined
    let frame = 0,
      stamp = 0,
      last = 0,
      width = 0,
      height = 0,
      ready = false
    const lose = (e: Event) => {
      e.preventDefault()
      setFlat(true)
      setLoading(false)
    }
    c.addEventListener('webglcontextlost', lose)
    renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.2 : 1.6))
    renderer.setScissorTest(true)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    // life A is the accent; in parallel each life wears its own colour (src/base.css)
    const tints = lifeTokens.map((t) => tokenHex(t))
    const inputOf = (i: number): SceneInput => {
      const it = latest.current[i]
      const k = clockStore.get()
      return sceneInput(it.metro, it.life, k.day, k.minute, it.id, compact ? tints[i] : tints[0])
    }
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop)
      if (document.hidden || t - last < (compact && !film ? 30 : 14)) return
      const count = latest.current.length
      if (views.length < count) {
        // build one view per frame so the first city appears quickly
        const i = views.length
        labels.current[i] ??= { traveler: null, places: [] }
        views.push(new CityView(inputOf(i), labels.current[i], compact))
        if (views.length < count) return
        stageViews.views = views
        if (!compact) detach = attachControls(c, views[0], setMode)
      }
      const dt = Math.min(0.085, last ? (t - last) / 1000 : 0.016)
      last = t
      stamp += reduced ? 0 : dt
      // under the opaque globe during a descent, draw only the first frame until the hand-over
      const f = flightStore.get()
      if (ready && f.direction === 'down' && !f.handoff) return
      if (width !== root.clientWidth || height !== root.clientHeight) {
        width = root.clientWidth
        height = root.clientHeight
        renderer.setSize(width, height, false)
      }
      const bounds = root.getBoundingClientRect()
      const boxes = surfaces()
      views.forEach((view, i) => {
        const box = boxes[i]
        if (!box || !latest.current[i]) return
        const r = box.getBoundingClientRect()
        const rect: [number, number, number, number] = [r.left - bounds.left, bounds.bottom - r.bottom, r.width, r.height]
        renderer.setViewport(...rect)
        renderer.setScissor(...rect)
        view.render(renderer, inputOf(i), r.width, r.height, stamp, dt)
      })
      if (!ready) {
        ready = true
        setLoading(false)
        flightStore.set({ cityReady: true })
      }
      if (profile.current) performance.mark('odyssey-frame')
    }
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      detach?.()
      c.removeEventListener('webglcontextlost', lose)
      views.forEach((v) => v.destroy())
      if (stageViews.views === views) stageViews.views = []
      renderer.dispose()
      flightStore.set({ cityReady: false })
    }
  }, [key, compact, flat])

  // annotation: labels clear of markers, of each other and of the view's own controls (after the projection)
  useEffect(() => {
    if (flat) return
    const root = host.current!
    const placer = placeLabels(root, {
      anchors: () => Array.from(root.querySelectorAll<HTMLElement>('.geo-label')),
      keepOut: () => Array.from((root.closest('.stage') ?? root).querySelectorAll<HTMLElement>('.hud, .view-controls, .map-controls, .attribution, .viewport-title')),
    })
    return () => placer.stop()
  }, [key, flat])
  // a new city resets the camera mode
  useEffect(() => setMode('overview'), [key])
  // without WebGL the 2D map is the stage and the hand-over is a plain cross-fade
  useEffect(() => {
    if (flat) flightStore.set({ cityReady: true })
  }, [flat])

  const command = (code: Command) => {
    const v = stageViews.views[0]
    if (!v) return
    v.command(code)
    setMode(v.operation)
  }
  const first = items[0]
  const hasLandmark = !!first && ['seattle', 'dallas', 'nyc'].includes(first.metro.offer.id)
  const cameraModes = [
    ['overview', Scan, 'Overview'],
    ['follow', Focus, 'Follow'],
    ['street', UserRound, 'Street'],
    ['orbit', Aperture, 'Orbit'],
    ...(hasLandmark ? ([['landmark', Landmark, 'Landmark']] as const) : []),
  ] as const
  return (
    <div className={'world' + (compact ? ' multi n' + items.length : '') + (flat ? ' map-only' : '')} ref={host}>
      {!flat && (
        <canvas
          ref={canvas}
          aria-label={
            compact
              ? 'Parallel 3D city views on one clock'
              : '3D city view. Drag to orbit, shift-drag or two fingers to pan, scroll or pinch to zoom, double-click to reset.'
          }
        />
      )}
      <div className="view-grid">
        {items.map((it, i) => {
          const places = placesOf(it.life.days[Math.min(day, it.life.days.length - 1)], it.life.work)
          return (
            <div className={'viewport ' + lifeClass(i)} key={it.id}>
              {flat ? (
                <FlatMap item={it} />
              ) : (
                <>
                  {places.map((p, k) => (
                    <div
                      key={p.id}
                      className={'geo-label place ' + p.kind}
                      data-priority={p.kind === 'home' || p.kind === 'work' ? 2 : 1}
                      hidden
                      ref={(el) => {
                        const L = (labels.current[i] ??= { traveler: null, places: [] })
                        L.places[k] = el
                        L.places.length = places.length
                      }}
                    >
                      <i className="mark" data-mark aria-hidden="true" />
                      {!compact && (
                        <>
                          <b className="leader" data-leader hidden aria-hidden="true" />
                          <button
                            className="tag-label"
                            data-tag
                            onClick={() => command(('place:' + p.id) as Command)}
                            aria-label={glyphOf(p.id) + ': ' + p.name}
                            title={p.name}
                          >
                            {p.kind === 'home' || p.kind === 'work' ? (
                              <>
                                <span className="kind">{glyphOf(p.id)}</span>
                                <span className="name">{p.name}</span>
                              </>
                            ) : (
                              <span className="kind">{glyphOf(p.id)}</span>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  <div
                    className="geo-label traveler"
                    hidden
                    ref={(el) => {
                      ;(labels.current[i] ??= { traveler: null, places: [] }).traveler = el
                    }}
                  >
                    <i data-mark />
                    {!compact && <button className="track-target" onClick={() => command('follow')} aria-label="Follow the person" />}
                  </div>
                </>
              )}
              {it.title && (
                <button className="viewport-title" onClick={() => onSelect?.(it.id)} aria-label={'Open ' + it.id}>
                  {it.title}
                </button>
              )}
            </div>
          )
        })}
      </div>
      {loading && !flat && <div className="building" role="status">Building {compact ? items.length + ' cities' : first?.metro.offer.name}…</div>}
      {!compact && !flat && (
        <div className={'view-controls' + (cameraOpen ? ' open' : '')} ref={cameraRef}>
          {/* on a phone the camera is one button that opens the modes, so no bar covers the world */}
          <button
            className="camera-toggle"
            aria-label={'Camera: ' + (cameraModes.find((c) => c[0] === mode)?.[2] ?? 'Overview')}
            aria-expanded={cameraOpen}
            aria-controls="camera-modes"
            onClick={() => setCameraOpen(!cameraOpen)}
          >
            {(() => {
              const Icon = cameraModes.find((c) => c[0] === mode)?.[1] ?? Scan
              return <Icon size={20} aria-hidden="true" />
            })()}
          </button>
          <div className="camera" id="camera-modes" role="group" aria-label="Camera">
            {cameraModes.map(([code, Icon, label]) => (
              <button
                key={code}
                onClick={() => {
                  command(code)
                  setCameraOpen(false)
                }}
                aria-pressed={mode === code}
                aria-label={label}
                title={label}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!compact && (!flat || !missing) && (
        <div className="map-controls" role="group" aria-label="Map controls">
          {!flat && (
            <>
              <button title="North up" aria-label="North up" onClick={() => command('north')}>
                <Compass size={16} />
              </button>
              <button className="zoom-step" title="Zoom in" aria-label="Zoom in" onClick={() => command('in')}>
                <Plus size={16} />
              </button>
              <button className="zoom-step" title="Zoom out" aria-label="Zoom out" onClick={() => command('out')}>
                <Minus size={16} />
              </button>
            </>
          )}
          {!missing && (
            <button
              className="dimension"
              aria-label={flat ? 'Show 3D' : 'Show 2D'}
              title={flat ? 'Show the 3D city' : 'Show a flat 2D map'}
              onClick={() => {
                setMode('overview')
                setFlat(!flat)
              }}
            >
              {flat ? '3D' : '2D'}
            </button>
          )}
        </div>
      )}
      {missing && <p className="fallback-note">WebGL 2 is not available here, so the city is drawn as a 2D map.</p>}
      <div className="attribution">
        <Sources />
      </div>
    </div>
  )
}

/** 2D fallback: streets, water and parks from the same data, the day's trips, places and the person. */
function FlatMap({ item }: { item: StageItem }) {
  const base = useRef<HTMLCanvasElement>(null)
  const top = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const k = useClock((c) => c)
  const [size, setSize] = useState(600)
  const { metro, life } = item
  const input = sceneInput(metro, life, k.day, k.minute, item.id)
  const pts: XY[] = [...input.places.map((p) => p.point), ...input.routes.flatMap((r) => r.path.points)]
  const xs = pts.map((p) => p[0]),
    zs = pts.map((p) => p[1])
  const span = Math.max(1600, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 1.35
  const x0 = (Math.min(...xs) + Math.max(...xs)) / 2 - span / 2,
    z0 = (Math.min(...zs) + Math.max(...zs)) / 2 - span / 2
  const frameKey = [Math.round(x0), Math.round(z0), Math.round(span), size].join(':')
  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize(Math.max(200, Math.min(el.clientWidth, el.clientHeight))))
    ro.observe(el)
    const placer = placeLabels(el.firstElementChild as HTMLElement, { anchors: () => Array.from(el.querySelectorAll<HTMLElement>('.geo-label')) })
    return () => {
      ro.disconnect()
      placer.stop()
    }
  }, [])
  const project = (ctx: CanvasRenderingContext2D) => {
    const s = (size * devicePixelRatio) / span
    ctx.setTransform(s, 0, 0, s, -x0 * s, -z0 * s)
  }
  useEffect(() => {
    const c = base.current!
    c.width = c.height = size * devicePixelRatio
    const ctx = c.getContext('2d')!
    ctx.fillStyle = token('--ink-2')
    ctx.fillRect(0, 0, c.width, c.height)
    project(ctx)
    const poly = (p: XY[]) => {
      ctx.beginPath()
      p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)))
    }
    for (const p of metro.geo.water) {
      poly(p.map((q) => local(metro.offer.center, q)))
      ctx.fillStyle = token('--map-water')
      ctx.fill()
    }
    for (const p of metro.geo.parks) {
      poly(p.map((q) => local(metro.offer.center, q)))
      ctx.fillStyle = token('--map-park')
      ctx.fill()
    }
    ctx.lineCap = 'round'
    ctx.strokeStyle = token('--map-road')
    ctx.lineWidth = span / 320
    for (const p of metro.net.roads) {
      poly(p)
      ctx.stroke()
    }
  }, [metro, frameKey])
  useEffect(() => {
    const c = top.current!
    c.width = c.height = size * devicePixelRatio
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    project(ctx)
    const unit = span / 260
    for (const o of input.overlays ?? []) {
      if (o.kind === 'reach')
        o.points.forEach((p, i) => {
          const m = o.minutes[i]
          if (!Number.isFinite(m) || m > o.limit) return
          ctx.fillStyle = token('--text-1', Math.round((0.06 + 0.18 * (1 - m / o.limit)) * 20) / 20)
          ctx.fillRect(p[0] - unit, p[1] - unit, unit * 2, unit * 2)
        })
      if (o.kind === 'pins')
        o.points.forEach((p, i) => {
          ctx.beginPath()
          ctx.arc(p[0], p[1], unit * (i === o.selected ? 2.4 : 1.4), 0, Math.PI * 2)
          ctx.fillStyle = i === o.selected ? token('--text-1') : token('--text-3')
          ctx.fill()
        })
    }
    ctx.lineCap = ctx.lineJoin = 'round'
    for (const r of input.routes) {
      ctx.beginPath()
      r.path.points.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)))
      ctx.strokeStyle = r.active ? token('--accent') : token('--accent', 0.35)
      ctx.lineWidth = unit * (r.active ? 1.3 : 0.8)
      ctx.stroke()
    }
  })
  return (
    <div className="flat-map" ref={box}>
      <div style={{ width: size, height: size }}>
        <canvas ref={base} style={{ width: size, height: size }} aria-hidden="true" />
        <canvas ref={top} style={{ width: size, height: size }} role="img" aria-label={'2D map: ' + input.presence.action} />
        {input.places.map((p) => (
          <div
            key={p.id}
            className={'geo-label place ' + p.kind}
            data-priority={p.kind === 'home' || p.kind === 'work' ? 2 : 1}
            style={{ transform: `translate3d(${(((p.point[0] - x0) / span) * size).toFixed(1)}px, ${(((p.point[1] - z0) / span) * size).toFixed(1)}px, 0)` }}
          >
            <i className="mark" data-mark aria-hidden="true" />
            <b className="leader" data-leader hidden aria-hidden="true" />
            <span className="tag-label" data-tag>
              <span className="kind">{p.kind === 'home' ? 'Home' : p.kind === 'work' ? 'Work' : glyphOf(p.id)}</span>
            </span>
          </div>
        ))}
        <div
          className="geo-label traveler"
          style={{ transform: `translate3d(${(((input.presence.point[0] - x0) / span) * size).toFixed(1)}px, ${(((input.presence.point[1] - z0) / span) * size).toFixed(1)}px, 0)` }}
          aria-hidden="true"
        >
          <i data-mark />
        </div>
      </div>
    </div>
  )
}
