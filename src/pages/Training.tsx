import { GymLog } from '../components/program/GymLog'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { DayWorkoutPanel } from '../components/program/DayWorkoutPanel'
import { ExerciseLibraryPanel } from '../components/program/ExerciseLibraryPanel'
import { WorkoutProgramPanel } from '../components/program/WorkoutProgramPanel'
import { Badge } from '../components/ui/Badge'
import { CircularIndicator } from '../components/ui/CircularIndicator'
import { MediaImage } from '../components/ui/MediaImage'
import { ProgressBar } from '../components/ui/ProgressBar'
import { SectionHeader } from '../components/ui/SectionHeader'
import {
  getActiveTrainingProgram,
  resolveExerciseById,
  resolveWorkoutDayPlan,
} from '../content/exerciseResolve'
import { listPendingReviewExercises } from '../content/exerciseSafety'
import { WORKOUT_PLAN_30 } from '../content/workoutPlan30'
import { useAppState } from '../context/AppStateContext'
import { getProgramDay } from '../lib/calculations'
import { explainExerciseNotExecutable } from '../lib/personalization/exerciseValidation'
import { flushProgramAutosave } from '../lib/personalization/programAutosaveRegistry'
import { addDays, todayIso } from '../lib/dates'

const TAB_DEFS = [
  {
    label: 'Programma 30 giorni',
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
  const { state } = useAppState()
  const { profile } = state
  const [tab, setTab] = useState<TrainingTab>('Programma 30 giorni')
  const [navErrors, setNavErrors] = useState<string[]>([])
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const today = todayIso()
  const program = getProgramDay(profile.startDate, today)
  const currentDay =
    program.kind === 'active'
      ? program.dayNumber
      : program.kind === 'after'
        ? 30
        : 1
  const [browseDay, setBrowseDay] = useState(currentDay)
  const browseDate =
    program.kind === 'before'
      ? today
      : addDays(profile.startDate, browseDay - 1)
  const pendingBuiltin = listPendingReviewExercises()
  const pendingPersonal = state.userExerciseLibrary.filter(
    (e) => e.status === 'pending_review' || e.status === 'draft',
  )
  const session = (state.program?.workoutSessions ?? []).find(
    (s) => s.date === browseDate,
  )
  const resolved = useMemo(
    () => resolveWorkoutDayPlan(browseDay, state.customPrograms),
    [browseDay, state.customPrograms],
  )
  const plan = resolved.plan
  const activeCustom = getActiveTrainingProgram(state.customPrograms)
  const exerciseCount = useMemo(() => {
    if (!plan) return 0
    return plan.blocks.filter((b) => {
      const ex = resolveExerciseById(b.exerciseId, state.userExerciseLibrary)
      return ex?.status === 'active'
    }).length
  }, [plan, state.userExerciseLibrary])

  const completedDays = useMemo(() => {
    return WORKOUT_PLAN_30.filter((d) => {
      const date = addDays(profile.startDate, d.dayNumber - 1)
      return (state.program?.workoutSessions ?? []).some(
        (s) => s.date === date && s.status === 'completed',
      )
    }).length
  }, [profile.startDate, state.program?.workoutSessions])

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
      <header className="pw-training-hero pw-rise">
        <div className="pw-training-hero__copy">
          <p className="pw-training-hero__eyebrow">PULZ</p>
          <h1 className="pw-training-hero__title">Allenamento</h1>
          <p className="pw-training-hero__lede">
            Movimento delicato, guidato e coerente con il tuo programma di 30
            giorni. Personalizza esercizi e piani senza alterare il built-in.
          </p>
          <div className="pw-training-hero__meta">
            <CircularIndicator
              value={browseDay}
              max={30}
              label={`${browseDay}/30`}
              size={84}
            />
            <div className="pw-training-hero__summary">
              <p className="pw-training-hero__day">Giorno {browseDay}</p>
              <p className="muted tiny">
                {plan
                  ? `${plan.kind === 'recovery' ? 'Recupero' : 'Attività'} · ${exerciseCount} esercizi · ~${plan.durationMinutes} min`
                  : 'Nessuna sessione'}
              </p>
              <p className="muted tiny" style={{ marginTop: 6 }}>
                Sessioni completate nel ciclo: {completedDays}/30
              </p>
              <p className="muted tiny" style={{ marginTop: 4 }}>
                Fonte:{' '}
                {resolved.source === 'custom'
                  ? activeCustom?.name ?? 'Programma personale'
                  : 'Programma built-in'}
              </p>
            </div>
          </div>
        </div>
        <div className="pw-training-hero__art" aria-hidden="true">
          <MediaImage
            kind="decor"
            id="training-hero"
            label="Allenamento"
            lazy={false}
            fallback=""
          />
        </div>
        <div className="pw-training-hero__wave" aria-hidden="true">
          <MediaImage kind="decor" id="organic-wave" label="" fallback="" />
        </div>
      </header>

      {tab === 'Programma 30 giorni' && <GymLog />}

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

      {tab === 'Programma 30 giorni' ? (
        <div
          role="tabpanel"
          id={tabDef('Programma 30 giorni').panelId}
          aria-labelledby={tabDef('Programma 30 giorni').id}
          className="stack"
        >
          <section className="pw-card pw-training-nav fade-in">
            <SectionHeader
              title="Calendario del movimento"
              eyebrow="30 giorni"
              meta={
                session
                  ? `Oggi selezionato: ${session.status}`
                  : 'Sessione da fare'
              }
            />
            <div className="nutrition-day-nav">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={browseDay <= 1}
                onClick={() => setBrowseDay((d) => Math.max(1, d - 1))}
              >
                Giorno precedente
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={browseDay >= 30}
                onClick={() => setBrowseDay((d) => Math.min(30, d + 1))}
              >
                Giorno successivo
              </button>
            </div>
            <label className="field" htmlFor="training-day-select">
              Vai al giorno
              <input
                id="training-day-select"
                type="number"
                min={1}
                max={30}
                value={browseDay}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isFinite(n)) {
                    setBrowseDay(Math.min(30, Math.max(1, Math.round(n))))
                  }
                }}
              />
            </label>
            <div
              className="day-picker-grid pw-training-days"
              role="group"
              aria-label="Seleziona il giorno del programma allenamento"
            >
              {WORKOUT_PLAN_30.map((d) => {
                const date = addDays(profile.startDate, d.dayNumber - 1)
                const logged = (state.program?.workoutSessions ?? []).find(
                  (s) => s.date === date,
                )
                const isCurrentProgramDay =
                  program.kind === 'active' &&
                  program.dayNumber === d.dayNumber
                return (
                  <button
                    key={d.dayNumber}
                    type="button"
                    className={`day-picker-cell${browseDay === d.dayNumber ? ' active' : ''}${logged?.status === 'completed' ? ' is-done' : ''}${isCurrentProgramDay ? ' is-today' : ''}`}
                    onClick={() => setBrowseDay(d.dayNumber)}
                    aria-label={`Giorno ${d.dayNumber}${logged ? `, sessione ${logged.status}` : ''}${isCurrentProgramDay ? ', oggi' : ''}`}
                    aria-current={
                      browseDay === d.dayNumber ? 'true' : undefined
                    }
                  >
                    {d.dayNumber}
                  </button>
                )
              })}
            </div>
            <div style={{ marginTop: 14 }}>
              <ProgressBar
                value={completedDays}
                max={30}
                label="Sessioni completate nel ciclo"
                valueLabel={`${completedDays}/30`}
              />
            </div>
          </section>

          <DayWorkoutPanel date={browseDate} dayNumber={browseDay} />

          <section className="pw-card pw-pending-panel fade-in">
            <SectionHeader
              title="Non ancora eseguibili"
              eyebrow="Sicurezza"
            />
            <p className="muted tiny">
              Built-in in revisione e esercizi personali non attivi restano fuori
              dalla sessione guidata.
            </p>
            <ul className="list-plain pw-pending-list" style={{ marginTop: 10 }}>
              {pendingBuiltin.map((ex) => (
                <li key={ex.id} className="pw-pending-item">
                  <Badge tone="neutral">Built-in · In revisione</Badge>
                  <div>
                    <strong>{ex.name}</strong>
                    <span className="muted tiny" style={{ display: 'block' }}>
                      Non disponibile nell’allenamento guidato
                    </span>
                  </div>
                </li>
              ))}
              {pendingPersonal.map((ex) => (
                <li key={ex.id} className="pw-pending-item">
                  <Badge tone="partial">
                    Personale ·{' '}
                    {ex.status === 'draft' ? 'Bozza' : 'In revisione'}
                  </Badge>
                  <div>
                    <strong>{ex.name}</strong>
                    <span className="muted tiny" style={{ display: 'block' }}>
                      {explainExerciseNotExecutable(ex)}
                    </span>
                  </div>
                </li>
              ))}
              {pendingBuiltin.length === 0 && pendingPersonal.length === 0 ? (
                <li className="muted tiny">Nessun esercizio in attesa.</li>
              ) : null}
            </ul>
          </section>
        </div>
      ) : null}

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
