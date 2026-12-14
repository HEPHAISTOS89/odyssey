import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** Shared controls. Every control here is a native element with a visible or accessible label. */

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 44 42" width={size} height={size * 0.955} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="22" cy="21" r="13" />
      <ellipse cx="22" cy="21" rx="23" ry="6" transform="rotate(-35 22 21)" strokeWidth="1.7" />
      <circle cx="35.5" cy="7.5" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  )
}
export function Brand({ onClick, label = 'Odyssey home' }: { onClick?: () => void; label?: string }) {
  const body = (
    <>
      <Mark />
      <span className="brand-word">Odyssey</span>
      <span className="brand-by">powered by REACH</span>
    </>
  )
  return onClick ? (
    <button className="brand" onClick={onClick} aria-label={label}>
      {body}
    </button>
  ) : (
    <span className="brand">{body}</span>
  )
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hideLabel,
  className,
}: {
  label: string
  value: T
  options: { value: T; label: ReactNode; title?: string; disabled?: boolean }[]
  onChange: (v: T) => void
  hideLabel?: boolean
  className?: string
}) {
  return (
    <div className={'segmented ' + (className ?? '')} role="group" aria-label={label}>
      {!hideLabel && <span className="field-label">{label}</span>}
      <div className="segmented-row">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            title={o.title}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  hint?: ReactNode
}) {
  const id = useId()
  return (
    <div className="range">
      <div className="range-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format ? format(value) : value}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format ? format(value) : String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': ((value - min) / (max - min || 1)) * 100 + '%' } as React.CSSProperties}
      />
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

export function Check({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )
}

export function Money({
  label,
  cents,
  onChange,
}: {
  label: string
  cents: number
  onChange: (c: number) => void
  /** Accepted for call sites; any whole-dollar amount is valid (a step would make some real values invalid). */
  step?: number
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="money-input">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={Math.round(cents / 100)}
          onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value || 0) * 100)))}
        />
      </div>
    </div>
  )
}

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  hideLabel?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
      </label>
      <select
        id={id}
        value={String(value)}
        onChange={(e) => {
          const raw = e.target.value
          const hit = options.find((o) => String(o.value) === raw)
          if (hit) onChange(hit.value)
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** How a figure is computed: a disclosure next to the figure, closed by default. */
export function How({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="how">
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  )
}

/** Labelled honesty note: synthetic data, authored assumptions, which AI answered. A sentence beside the claim. */
export function Notice({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'warn' }) {
  return <p className={'notice ' + tone}>{children}</p>
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'bad' | 'good' | 'warn' }) {
  return (
    <div className={'stat' + (tone ? ' ' + tone : '')}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  )
}

export function Progress({ done, total, note }: { done?: number; total?: number; note?: string }) {
  const known = !!total && done !== undefined
  return (
    <div className="progress" role="status" aria-live="polite">
      <div className={'progress-bar' + (known ? '' : ' indeterminate')}>
        <i style={known ? { width: (100 * done!) / total! + '%' } : undefined} />
      </div>
      <span>
        {note ?? 'Working'}
        {known ? ` · ${done} of ${total}` : '…'}
      </span>
    </div>
  )
}

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="section" aria-labelledby={id}>
      <div className="section-head">
        <h3 id={id}>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Map credits: complete on a desktop; on a phone "© OpenStreetMap · Sources", with every credit behind Sources. */
export function Sources() {
  return (
    <span className="credit">
      ©{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        OpenStreetMap<span className="credit-long"> contributors</span>
      </a>
      <span className="credit-long">
        {' '}
        ·{' '}
        <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">
          OpenMapTiles
        </a>
      </span>{' '}
      ·{' '}
      <button className="link" onClick={() => dispatchEvent(new Event('odyssey:about'))}>
        About the data
      </button>
    </span>
  )
}

export function Sheet({ children, close, title, wide, bottom }: { children: ReactNode; close: () => void; title: string; wide?: boolean; bottom?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    const back = document.activeElement as HTMLElement | null
    d.showModal()
    return () => {
      d.close()
      back?.focus?.()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={[wide ? 'wide' : '', bottom ? 'bottom' : ''].filter(Boolean).join(' ') || undefined}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      aria-label={title}
    >
      <div className="sheet">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button autoFocus className="icon" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  )
}
