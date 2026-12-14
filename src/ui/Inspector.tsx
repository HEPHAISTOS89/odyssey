import { CalendarRange, ChartScatter, Clock3, Ellipsis, House, LifeBuoy, MessageSquareText, Route, Wallet, X } from 'lucide-react'
import type { Metro } from '../model/metro'
import type { Life } from '../model/life'
import type { LifeSpec } from './engine'
import { actions, type Panel } from './state'
import { DayPanel } from './panels/Day'
import { HomePanel } from './panels/Home'
import { MovePanel } from './panels/Move'
import { MoneyPanel } from './panels/Money'
import { PlanPanel } from './panels/Plan'
import { SeasonPanel } from './panels/Season'
import { RecoveryPanel } from './panels/Recovery'
import { lazy, Suspense, useState } from 'react'
import { Sheet } from './Common'

// the agent layer loads when the panel opens
const AskPanel = lazy(() => import('./Ask').then((m) => ({ default: m.AskPanel })))

export const panelInfo: Record<Panel, { label: string; short: string; title: string; Icon: typeof Clock3 }> = {
  day: { label: 'Day', short: 'Day', title: 'Live a day', Icon: Clock3 },
  home: { label: 'Home', short: 'Home', title: 'Find a home', Icon: House },
  move: { label: 'Move', short: 'Move', title: 'Get to work', Icon: Route },
  money: { label: 'Money', short: 'Money', title: 'Balance the books', Icon: Wallet },
  plan: { label: 'Optimise', short: 'Optimise', title: 'Find a better plan', Icon: ChartScatter },
  season: { label: '90 days', short: '90 days', title: 'Live the 90 days', Icon: CalendarRange },
  recover: { label: 'Recovery', short: 'Recover', title: 'Recover from a setback', Icon: LifeBuoy },
  ask: { label: 'Ask REACH', short: 'Ask', title: 'Ask REACH', Icon: MessageSquareText },
}
const order: Panel[] = ['day', 'home', 'move', 'money', 'plan', 'season', 'recover', 'ask']

/** The instrument rail: icons, each named on selection, hover and focus (and always to assistive tech); pressing
 * the open one closes the panel. On a phone it is a tab bar of five: four instruments and More. */
const phoneTabs: Panel[] = ['day', 'home', 'money', 'ask']
export function Rail({ panel }: { panel: Panel | null }) {
  const [more, setMore] = useState(false)
  return (
    <nav className="rail" aria-label="Instruments">
      {order.map((p) => {
        const { label, short, Icon } = panelInfo[p]
        return (
          <button
            key={p}
            className={'rail-item' + (p === 'ask' ? ' ask' : '') + (phoneTabs.includes(p) ? '' : ' overflow')}
            aria-pressed={panel === p}
            aria-controls="instrument"
            aria-label={label}
            title={label}
            onClick={() => actions.panel(panel === p ? null : p)}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="long">{label}</span>
            <span className="short" aria-hidden="true">
              {short}
            </span>
          </button>
        )
      })}
      {/* on a phone: the other four instruments, in a sheet from the bottom */}
      <button
        className={'rail-item more' + (panel && !phoneTabs.includes(panel) ? ' holds' : '')}
        aria-haspopup="dialog"
        aria-expanded={more}
        aria-label="More"
        onClick={() => setMore(true)}
      >
        <Ellipsis size={20} aria-hidden="true" />
        <span className="short" aria-hidden="true">
          More
        </span>
      </button>
      {more && (
        <Sheet title="More" close={() => setMore(false)} bottom>
          <ul className="more-list">
            {order
              .filter((p) => !phoneTabs.includes(p))
              .map((p) => {
                const { label, title, Icon } = panelInfo[p]
                return (
                  <li key={p}>
                    <button
                      aria-label={label}
                      aria-pressed={panel === p}
                      onClick={() => {
                        actions.panel(p)
                        setMore(false)
                      }}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span>
                        {label}
                        <small>{title}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
          </ul>
        </Sheet>
      )}
    </nav>
  )
}

export function PanelHost({ panel, spec, metro, life }: { panel: Panel; spec: LifeSpec; metro: Metro; life: Life }) {
  const info = panelInfo[panel]
  return (
    <aside className={'panel panel-' + panel} id="instrument" aria-labelledby="panel-title">
      <header className="panel-head">
        <h2 id="panel-title">{info.title}</h2>
        <button className="icon" aria-label="Close the panel" onClick={() => actions.panel(null)}>
          <X size={20} />
        </button>
      </header>
      <div className="panel-scroll">
        {panel === 'day' && <DayPanel life={life} spec={spec} metro={metro} />}
        {panel === 'home' && <HomePanel spec={spec} metro={metro} />}
        {panel === 'move' && <MovePanel spec={spec} metro={metro} />}
        {panel === 'money' && <MoneyPanel spec={spec} metro={metro} life={life} />}
        {panel === 'plan' && <PlanPanel spec={spec} metro={metro} />}
        {panel === 'season' && <SeasonPanel life={life} />}
        {panel === 'recover' && <RecoveryPanel spec={spec} metro={metro} life={life} />}
        {panel === 'ask' && (
          <Suspense fallback={<p className="panel-body muted">Loading REACH…</p>}>
            <AskPanel spec={spec} metro={metro} />
          </Suspense>
        )}
      </div>
    </aside>
  )
}
