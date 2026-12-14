/** Places annotation on the world so that no label covers a marker or another label, at any camera position.
 *
 * The 3D layer projects each anchor element every frame (a `translate3d` on the element, `hidden` or
 * `visibility` when off screen). Each anchor holds a marker (`[data-mark]`, centred on the point), a label
 * (`[data-tag]`) and optionally a leader (`[data-leader]`). Every frame, after the projection, labels are placed
 * greedily in priority order: the first of eight positions around the marker that is free, then the same eight
 * one and two steps further out with a leader line back to the marker. A label keeps its position while it stays
 * free, so it does not flicker as the camera moves. Anchors with a marker and no label (the traveller) are
 * obstacles only. */

type Rect = { x0: number; y0: number; x1: number; y1: number }
interface Anchor {
  el: HTMLElement
  tag: HTMLElement | null
  leader: HTMLElement | null
  mark: HTMLElement | null
  x: number
  y: number
  r: number
  w: number
  h: number
  priority: number
}
export interface PlacerOptions {
  /** Anchor elements, in any order. */
  anchors: () => HTMLElement[]
  /** Elements whose boxes labels must stay clear of (the caption, the camera controls). */
  keepOut?: () => HTMLElement[]
  /** Space between a marker and its label, in px. */
  gap?: number
}
export interface Placement {
  /** Labels that could not be placed without overlap in the last frame. */
  overlaps: number
  /** Labels drawn with a leader in the last frame. */
  displaced: number
}

const directions: [number, number][] = [
  [1, 0], // east: the cartographic first choice for a point label
  [-1, 0],
  [0.71, -0.71],
  [-0.71, -0.71],
  [0.71, 0.71],
  [-0.71, 0.71],
  [0, -1],
  [0, 1],
]
const position = /translate3d\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/
const hit = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const area = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))

/** Candidate box for a label of size w×h around a marker of radius r: ring 0 touches the marker, rings 1 and 2
 * are further out and need a leader. */
function candidate(a: Anchor, k: number, gap: number): { box: Rect; ring: number; dx: number; dy: number } {
  const ring = Math.floor(k / directions.length)
  const [ux, uy] = directions[k % directions.length]
  const d = a.r + gap + ring * (a.h + gap * 2)
  // the label's nearest edge sits at distance d along the direction
  const cx = ux * (d + (a.w / 2) * Math.abs(ux)),
    cy = uy * (d + (a.h / 2) * Math.abs(uy))
  const dx = cx - a.w / 2,
    dy = cy - a.h / 2
  return { box: { x0: a.x + dx, y0: a.y + dy, x1: a.x + dx + a.w, y1: a.y + dy + a.h }, ring, dx, dy }
}

export function placeLabels(host: HTMLElement, opts: PlacerOptions): { stop: () => void; last: Placement } {
  const gap = opts.gap ?? 6
  const memory = new WeakMap<HTMLElement, number>()
  const written = new WeakMap<HTMLElement, string>()
  const sizes = new WeakMap<HTMLElement, [number, number]>()
  const last: Placement = { overlaps: 0, displaced: 0 }
  // label sizes change only with their text: measure on resize, never in the frame loop
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement
      sizes.set(el, [el.offsetWidth, el.offsetHeight])
    }
  })
  const observed = new WeakSet<HTMLElement>()
  let keep: Rect[] = []
  // layout is read every 20th frame only: the projection writes transforms every frame, and a read after a write
  // would force a layout in the frame loop
  const offsets = new WeakMap<HTMLElement, [number, number]>()
  let hostBox = { left: 0, top: 0, width: 0, height: 0 }
  let frame = 0,
    tick = 0,
    stopped = false

  const loop = () => {
    if (stopped) return
    frame = requestAnimationFrame(loop)
    const fresh = tick++ % 20 === 0
    if (fresh) {
      const b = host.getBoundingClientRect()
      hostBox = { left: b.left, top: b.top, width: b.width, height: b.height }
    }
    if (!hostBox.width) return
    if (fresh)
      keep = (opts.keepOut?.() ?? [])
        .filter((e) => e.offsetParent)
        .map((e) => {
          const b = e.getBoundingClientRect()
          return { x0: b.left - hostBox.left - gap, y0: b.top - hostBox.top - gap, x1: b.right - hostBox.left + gap, y1: b.bottom - hostBox.top + gap }
        })
    const anchors: Anchor[] = []
    for (const el of opts.anchors()) {
      if (el.hidden || el.style.visibility === 'hidden') continue
      const m = position.exec(el.style.transform)
      if (!m) continue
      const tag = el.querySelector<HTMLElement>('[data-tag]')
      const mark = el.querySelector<HTMLElement>('[data-mark]')
      for (const t of [tag, mark])
        if (t && !observed.has(t)) {
          observed.add(t)
          ro.observe(t)
          sizes.set(t, [t.offsetWidth, t.offsetHeight])
        }
      const [w, h] = (tag && sizes.get(tag)) || [0, 0]
      const r = mark ? (sizes.get(mark)?.[0] ?? 8) / 2 : 0
      // the parent viewport may be offset inside the host (parallel views)
      if (fresh || !offsets.has(el)) {
        const parent = el.parentElement
        const pb = parent && parent !== host ? parent.getBoundingClientRect() : null
        offsets.set(el, pb ? [pb.left - hostBox.left, pb.top - hostBox.top] : [0, 0])
      }
      const [ox, oy] = offsets.get(el)!
      anchors.push({
        el,
        tag: tag && w ? tag : null,
        leader: el.querySelector<HTMLElement>('[data-leader]'),
        mark,
        x: Number(m[1]) + ox,
        y: Number(m[2]) + oy,
        r,
        w,
        h,
        priority: Number(el.dataset.priority ?? 0),
      })
    }
    const obstacles: Rect[] = anchors.filter((a) => a.mark).map((a) => ({ x0: a.x - a.r - 2, y0: a.y - a.r - 2, x1: a.x + a.r + 2, y1: a.y + a.r + 2 }))
    const bounds: Rect = { x0: 4, y0: 4, x1: hostBox.width - 4, y1: hostBox.height - 4 }
    const placed: Rect[] = []
    let overlaps = 0,
      displaced = 0
    const labelled = anchors.filter((a) => a.tag).sort((a, b) => b.priority - a.priority)
    const tries = directions.length * 3
    for (const a of labelled) {
      const free = (k: number) => {
        const c = candidate(a, k, gap)
        const b = c.box
        if (b.x0 < bounds.x0 || b.y0 < bounds.y0 || b.x1 > bounds.x1 || b.y1 > bounds.y1) return null
        if (obstacles.some((o) => hit(o, b)) || placed.some((o) => hit(o, b)) || keep.some((o) => hit(o, b))) return null
        return c
      }
      // hysteresis: keep the last position while it is free and no closer ring has opened up
      const prev = memory.get(a.el)
      let chosen: ReturnType<typeof free> = null
      let index = -1
      for (let k = 0; !chosen && k < tries; k++) {
        chosen = free(k)
        if (chosen) index = k
      }
      if (prev !== undefined && prev !== index && chosen) {
        const kept = free(prev)
        if (kept && kept.ring <= chosen.ring) {
          chosen = kept
          index = prev
        }
      }
      if (!chosen) {
        // nothing is free: take the position that covers the least, inside the view, and count it
        let best = Infinity
        for (let k = 0; k < tries; k++) {
          const c = candidate(a, k, gap)
          const cost = [...obstacles, ...placed, ...keep].reduce((s, o) => s + area(o, c.box), 0) + (c.box.x0 < 0 || c.box.x1 > hostBox.width ? 1e6 : 0)
          if (cost < best) {
            best = cost
            chosen = c
            index = k
          }
        }
        overlaps++
      }
      memory.set(a.el, index)
      placed.push(chosen!.box)
      const t = `translate(${Math.round(chosen!.dx)}px, ${Math.round(chosen!.dy)}px)`
      if (written.get(a.tag!) !== t) {
        a.tag!.style.transform = t
        written.set(a.tag!, t)
      }
      if (a.leader) {
        if (chosen!.ring > 0) {
          displaced++
          // from the marker's edge to the nearest point of the label box
          const b = chosen!.box
          const nx = Math.max(b.x0, Math.min(a.x, b.x1)) - a.x,
            ny = Math.max(b.y0, Math.min(a.y, b.y1)) - a.y
          const len = Math.max(0, Math.hypot(nx, ny) - a.r)
          const ang = Math.atan2(ny, nx)
          a.leader.hidden = false
          a.leader.style.width = len.toFixed(1) + 'px'
          a.leader.style.transform = `rotate(${ang.toFixed(3)}rad) translateX(${a.r.toFixed(1)}px)`
        } else a.leader.hidden = true
      }
    }
    last.overlaps = overlaps
    last.displaced = displaced
    host.dataset.labelOverlaps = String(overlaps)
  }
  frame = requestAnimationFrame(loop)
  return {
    last,
    stop() {
      stopped = true
      cancelAnimationFrame(frame)
      ro.disconnect()
    },
  }
}
