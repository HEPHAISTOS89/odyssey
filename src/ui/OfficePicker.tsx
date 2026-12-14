import { useEffect, useMemo, useRef } from 'react'
import { workplace, type Metro, type PlaceKind } from '../model/metro'
import { local, type XY } from '../model/offers'
import { lonlat } from '../model/housing'
import { km } from './format'
import { token } from './tokens'

const SPAN = 5200
const kindNames: Partial<Record<PlaceKind, string>> = {
  library: 'Libraries',
  cafe: 'Cafés',
  restaurant: 'Restaurants',
  school: 'Schools',
  clinic: 'Clinics',
  pharmacy: 'Pharmacies',
  grocery: 'Groceries',
  gym: 'Gyms',
  bar: 'Bars',
  transit: 'Transit stops',
}

/** Places the person's own office on the city's real street graph: click the map, or choose a named place (OSM). */
export function OfficePicker({ metro, office, employer, onChange }: { metro: Metro; office: XY; employer: string; onChange: (lonLat: XY) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const center = metro.offer.center
  const at = local(center, office)
  const w = workplace(metro, { office, employer })
  const scenario = local(center, metro.offer.office)
  const named = useMemo(() => {
    const groups: [string, { id: string; name: string; point: XY }[]][] = []
    for (const [kind, label] of Object.entries(kindNames) as [PlaceKind, string][]) {
      const list = (metro.places.get(kind) ?? [])
        .filter((p) => p.source === 'poi' && p.name && !/^(Grocery|Gym|Café|Restaurant|Bar|Library|Clinic|Pharmacy|Transit stop|School and daycare)$/.test(p.name))
        .filter((p) => Math.abs(p.point[0]) < SPAN / 2 && Math.abs(p.point[1]) < SPAN / 2)
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 40)
        .map((p) => ({ id: p.id, name: p.name, point: p.point }))
      if (list.length) groups.push([label, list])
    }
    return groups
  }, [metro])
  const size = 640
  const toPx = (p: XY): XY => [((p[0] + SPAN / 2) / SPAN) * size, ((p[1] + SPAN / 2) / SPAN) * size]
  useEffect(() => {
    const c = canvas.current!
    c.width = c.height = size
    const ctx = c.getContext('2d')!
    ctx.fillStyle = token('--ink-2')
    ctx.fillRect(0, 0, size, size)
    const poly = (pts: XY[]) => {
      ctx.beginPath()
      pts.forEach((p, i) => {
        const [x, y] = toPx(p)
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      })
    }
    for (const p of metro.geo.water) {
      poly(p.map((q) => local(center, q)))
      ctx.fillStyle = token('--map-water')
      ctx.fill()
    }
    for (const p of metro.geo.parks) {
      poly(p.map((q) => local(center, q)))
      ctx.fillStyle = token('--map-park')
      ctx.fill()
    }
    ctx.strokeStyle = token('--map-road')
    ctx.lineWidth = 1
    for (const r of metro.net.roads) {
      poly(r)
      ctx.stroke()
    }
    const dot = (p: XY, r: number, fill: string, ring?: string) => {
      const [x, y] = toPx(p)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      if (ring) {
        ctx.lineWidth = 2
        ctx.strokeStyle = ring
        ctx.stroke()
      }
    }
    dot(scenario, 4, token('--text-3'))
    dot(w.point, 9, token('--text-1', 0.15), token('--text-1'))
    dot(at, 5, token('--text-1'), token('--ink-0'))
  }, [metro, office, w.point])
  return (
    <div className="office-picker">
      <canvas
        ref={canvas}
        role="img"
        aria-label={'Map of ' + metro.offer.name + ': click to put the office there'}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const p: XY = [((e.clientX - r.left) / r.width) * SPAN - SPAN / 2, ((e.clientY - r.top) / r.height) * SPAN - SPAN / 2]
          onChange(lonlat(center, p))
        }}
      />
      <div className="field">
        <label htmlFor="op-place">Or choose a named place</label>
        <select
          id="op-place"
          value=""
          onChange={(e) => {
            const v = e.target.value
            if (v === 'scenario') return onChange(metro.offer.office)
            for (const [, list] of named) {
              const hit = list.find((p) => p.id === v)
              if (hit) return onChange(lonlat(center, hit.point))
            }
          }}
        >
          <option value="" disabled>
            Pick a place…
          </option>
          <option value="scenario">The scenario’s office ({metro.offer.company})</option>
          {named.map(([label, list]) => (
            <optgroup key={label} label={label}>
              {list.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <p className="hint">
        The office is routed from the nearest connected street{w.snapped > 1 ? ', ' + km(w.snapped) + ' from the point you chose' : ''}. The grey dot
        is the scenario’s office; named places come from OpenStreetMap.
      </p>
    </div>
  )
}
