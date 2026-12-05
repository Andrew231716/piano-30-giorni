import { PulzLogo } from './PulzBrand'
import {
  CalendarDays,
  ChartNoAxesCombined,
  Dumbbell,
  Salad,
  SunMedium,
  UserRound,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useAppState } from '../context/AppStateContext'
import { flushProgramAutosave } from '../lib/personalization/programAutosaveRegistry'
import type { TabId } from '../types'

const TABS: { id: TabId; label: string; icon: typeof SunMedium }[] = [
  { id: 'oggi', label: 'Oggi', icon: SunMedium },
  { id: 'piano', label: 'Piano', icon: CalendarDays },
  { id: 'alimentazione', label: 'Alimentazione', icon: Salad },
  { id: 'allenamento', label: 'Allenamento', icon: Dumbbell },
  { id: 'progressi', label: 'Progressi', icon: ChartNoAxesCombined },
  { id: 'profilo', label: 'Profilo', icon: UserRound },
]

export function Layout({ children }: { children: ReactNode }) {
  const { state, tab, setTab, setSelectedPlanDay } = useAppState()

  const go = (id: TabId) => {
    // Flush autosave programmi prima di smontare Allenamento.
    if (tab === 'allenamento' && id !== 'allenamento') {
      const flushed = flushProgramAutosave()
      if (!flushed.ok || flushed.hasUnresolved) {
        // Resta su Allenamento; errori irrisolti bloccano la navigazione.
        return
      }
    }
    setSelectedPlanDay(null)
    setTab(id)
  }

  return (
    <div className="app-shell with-nav" data-pulz-theme={state.pulzPreferences?.theme ?? 'sport'}>
      <aside className="side-nav" aria-label="Navigazione principale">
        <div className="brand pw-brand-mark">
          <PulzLogo className="pulz-sidebar-logo" />
        </div>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </aside>

      <div className="main-panel fade-in">
        {tab !== 'oggi' && <div className="pulz-mobile-masthead">
          <PulzLogo className="pulz-mobile-logo" />
          <span>{TABS.find(item => item.id === tab)?.label}</span>
        </div>}
        {children}
      </div>

      <nav className="bottom-nav" aria-label="Navigazione principale">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            aria-label={label}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}
          >
            <Icon size={20} aria-hidden="true" />
            {id === 'alimentazione' ? 'Pasti' : id === 'allenamento' ? 'Attività' : label}
          </button>
        ))}
      </nav>
    </div>
  )
}
