import { PulzPersonalSession } from '../components/program/PulzPersonalSession'
import { GymFoodPlanner } from '../components/program/GymFoodNative'
import { PulzStrengthProgress } from '../components/program/PulzStrengthProgress'
import { GymLog } from '../components/program/GymLog'
import { useRef, useState, type KeyboardEvent } from 'react'
import { ExerciseLibraryPanel } from '../components/program/ExerciseLibraryPanel'
import { WorkoutProgramPanel } from '../components/program/WorkoutProgramPanel'
import { SectionHeader } from '../components/ui/SectionHeader'
import { flushProgramAutosave } from '../lib/personalization/programAutosaveRegistry'

const TAB_DEFS = [
  {
    label: 'Registro',
    id: 'training-tab-programma',
    panelId: 'training-panel-programma',
  },
  {
    label: 'Esercizi',
    id: 'training-tab-esercizi',
    panelId: 'training-panel-esercizi',
  },
  {
    label: 'Programmi',
    id: 'training-tab-programmi',
    panelId: 'training-panel-programmi',
  },
] as const

type TrainingTab = (typeof TAB_DEFS)[number]['label']

function tabDef(label: TrainingTab) {
  return TAB_DEFS.find((t) => t.label === label)!
}

export function Training() {
  const [tab, setTab] = useState<TrainingTab>('Registro')
  const [navErrors, setNavErrors] = useState<string[]>([])
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  function selectTrainingTab(next: TrainingTab) {
    if (tab === 'Programmi' && next !== 'Programmi') {
      const flushed = flushProgramAutosave()
      if (!flushed.ok || flushed.hasUnresolved) {
        setNavErrors(
          flushed.errors.length
            ? flushed.errors
            : ['Salvataggio non completato. Riprova prima di cambiare sezione.'],
        )
        return
      }
    }
    setNavErrors([])
    setTab(next)
  }

  function onTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const idx = TAB_DEFS.findIndex((t) => t.label === tab)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const next =
        e.key === 'ArrowRight'
          ? (idx + 1) % TAB_DEFS.length
          : (idx - 1 + TAB_DEFS.length) % TAB_DEFS.length
      selectTrainingTab(TAB_DEFS[next]!.label)
      tabRefs.current[next]?.focus()
    }
  }

  return (
    <div className="stack pw-training">
      <header className="panel pulz-section-hero">
        <SectionHeader title="Allenamento" eyebrow="PULZ · Fitness" as="h1"/>
        <p className="lede">Registra le sedute, consulta gli esercizi e costruisci le tue schede personali, senza un ciclo prestabilito.</p>
      </header>
      <div
        className="pw-section-tabs"
        role="tablist"
        aria-label="Sezioni allenamento"
        aria-orientation="horizontal"
        onKeyDown={onTabKeyDown}
      >
        {TAB_DEFS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            type="button"
            role="tab"
            id={t.id}
            aria-controls={t.panelId}
            aria-selected={tab === t.label}
            tabIndex={tab === t.label ? 0 : -1}
            className={`pw-section-tab${tab === t.label ? ' is-active' : ''}`}
            onClick={() => selectTrainingTab(t.label)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {navErrors.length > 0 ? (
        <ul className="banner danger" role="alert">
          {navErrors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      ) : null}

      {tab === 'Registro' && (
        <div role="tabpanel" id={tabDef('Registro').panelId} aria-labelledby={tabDef('Registro').id} className="stack">
          <GymLog/><PulzPersonalSession/><PulzStrengthProgress/><section className="panel"><h2>Pianificazione libera</h2><GymFoodPlanner/></section>
        </div>
      )}

      {tab === 'Esercizi' ? (
        <div
          role="tabpanel"
          id={tabDef('Esercizi').panelId}
          aria-labelledby={tabDef('Esercizi').id}
        >
          <ExerciseLibraryPanel />
        </div>
      ) : null}

      {tab === 'Programmi' ? (
        <div
          role="tabpanel"
          id={tabDef('Programmi').panelId}
          aria-labelledby={tabDef('Programmi').id}
        >
          <WorkoutProgramPanel />
        </div>
      ) : null}
    </div>
  )
}
