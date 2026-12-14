import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { Metro } from '../../model/metro'
import { defaultLifestyle, type Lifestyle } from '../../model/people'
import { Range, Segmented, Select } from '../Common'
import { lifeOf, type LifeSpec } from '../engine'
import { actions } from '../state'
import { duration, usd } from '../format'

type Budget = 'groceries' | 'dining' | 'fun' | 'fitness'
const budgets: [Budget, string][] = [
  ['groceries', 'Grocery spending'],
  ['dining', 'Meals out'],
  ['fun', 'Evenings out'],
  ['fitness', 'Fitness'],
]

/** The engine's Lifestyle for this life: habit overrides, where you exercise, where you go out, spending levels. */
export function LifestyleEditor({ spec, metro }: { spec: LifeSpec; metro: Metro }) {
  const [open, setOpen] = useState(false)
  const [before, setBefore] = useState(spec.lifestyle)
  const life = spec.lifestyle
  const habits = spec.persona.habits
  const set = (change: (l: Lifestyle) => void) =>
    actions.update(spec.id, (x) => {
      const next = structuredClone(x.lifestyle)
      change(next)
      return { ...x, lifestyle: next }
    })
  const effect = useMemo(() => {
    if (!open || JSON.stringify(before) === JSON.stringify(life)) return null
    const a = lifeOf({ ...spec, lifestyle: before }, metro),
      b = lifeOf(spec, metro)
    return {
      cash: b.ledger.closing - a.ledger.closing,
      free: b.metrics.wellbeing.freeMinutes - a.metrics.wellbeing.freeMinutes,
      social: b.metrics.wellbeing.socialPerWeek - a.metrics.wellbeing.socialPerWeek,
      wellbeing: b.metrics.wellbeing.index - a.metrics.wellbeing.index,
    }
  }, [open, before, life, spec, metro])
  const summary = [
    (life.exercise ?? habits.exercise) + ' workouts a week at ' + (life.exerciseAt === 'home' ? 'home' : 'the ' + life.exerciseAt),
    (life.social ?? habits.social) + ' evenings out at ' + (metro.venues[life.venue]?.name ?? 'a venue'),
    'groceries every ' + (life.groceryEvery ?? habits.groceryEvery) + ' days',
    Object.values(life.budget).some((v) => v !== undefined && v !== 1) ? 'budgets adjusted' : 'budgets as modelled',
  ].join(' · ')
  return (
    <div className="disclosure">
      <button
        className="disclosure-head"
        aria-expanded={open}
        onClick={() => {
          if (!open) setBefore(spec.lifestyle)
          setOpen(!open)
        }}
      >
        How you live
        <span className="muted">{open ? 'Lifestyle for this life' : summary}</span>
      </button>
      {open && (
        <div className="disclosure-body">
          <div className="two">
            <Range
              label="Exercise"
              value={life.exercise ?? habits.exercise}
              min={0}
              max={7}
              format={(v) => v + ' a week' + (life.exercise === undefined ? ' (profile)' : '')}
              onChange={(v) => set((l) => void (l.exercise = v))}
            />
            <Range
              label="Evenings with friends"
              value={life.social ?? habits.social}
              min={0}
              max={6}
              format={(v) => v + ' a week' + (life.social === undefined ? ' (profile)' : '')}
              onChange={(v) => set((l) => void (l.social = v))}
            />
          </div>
          <Segmented
            label="Exercise at"
            value={life.exerciseAt}
            options={[
              { value: 'gym', label: 'Gym' },
              { value: 'park', label: 'Park' },
              { value: 'home', label: 'Home' },
            ]}
            onChange={(v) => set((l) => void (l.exerciseAt = v))}
          />
          <div className="two">
            <Select
              label="Evenings out at"
              value={life.venue}
              options={metro.venues.map((v, i) => ({ value: i, label: v.name + (v.price ? ' · ' + usd(v.price) : ' · free') }))}
              onChange={(v) => set((l) => void (l.venue = v))}
            />
            <Range
              label="Grocery runs"
              value={life.groceryEvery ?? habits.groceryEvery}
              min={2}
              max={14}
              format={(v) => 'every ' + v + ' days'}
              onChange={(v) => set((l) => void (l.groceryEvery = v))}
            />
          </div>
          <span className="field-label">Spending, against the modelled level</span>
          <div className="two">
            {budgets.map(([k, label]) => (
              <Range
                key={k}
                label={label}
                value={life.budget[k] ?? 1}
                min={0.5}
                max={1.5}
                step={0.05}
                format={(v) => (Math.abs(v - 1) < 0.001 ? 'as modelled' : '×' + v.toFixed(2))}
                onChange={(v) => set((l) => void (l.budget[k] = v))}
              />
            ))}
          </div>
          {effect && (
            <p className="effect-line" aria-live="polite">
              Since you opened this: day-90 cash <b className={effect.cash < 0 ? 'bad' : 'good'}>{usd(effect.cash, { sign: true })}</b>, free time{' '}
              <b>
                {effect.free >= 0 ? '+' : '−'}
                {duration(Math.abs(effect.free))}
              </b>{' '}
              a day, friends {effect.social >= 0 ? '+' : '−'}
              {Math.abs(effect.social).toFixed(1)} a week, wellbeing {effect.wellbeing >= 0 ? '+' : '−'}
              {Math.abs(effect.wellbeing).toFixed(2)}.
            </p>
          )}
          <button className="link" onClick={() => actions.update(spec.id, (x) => ({ ...x, lifestyle: { ...defaultLifestyle } }))}>
            <RotateCcw size={16} /> Reset to the profile’s habits
          </button>
        </div>
      )}
    </div>
  )
}
