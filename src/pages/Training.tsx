import { useMemo, useState } from 'react'
import { DayWorkoutPanel } from '../components/program/DayWorkoutPanel'
import { Badge } from '../components/ui/Badge'
import { CircularIndicator } from '../components/ui/CircularIndicator'
import { MediaImage } from '../components/ui/MediaImage'
import { ProgressBar } from '../components/ui/ProgressBar'
import { SectionHeader } from '../components/ui/SectionHeader'
import { EXERCISE_BY_ID } from '../content/exerciseCatalog'
import { listPendingReviewExercises } from '../content/exerciseSafety'
import { getWorkoutDay, WORKOUT_PLAN_30 } from '../content/workoutPlan30'
import { useAppState } from '../context/AppStateContext'
import { getProgramDay } from '../lib/calculations'
import { addDays, todayIso } from '../lib/dates'

export function Training() {
  const { state } = useAppState()
  const { profile } = state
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
  const pending = listPendingReviewExercises()
  const session = (state.program?.workoutSessions ?? []).find(
    (s) => s.date === browseDate,
  )
  const plan = getWorkoutDay(browseDay)
  const exerciseCount = useMemo(() => {
    if (!plan) return 0
    return plan.blocks.filter((b) => {
      const ex = EXERCISE_BY_ID[b.exerciseId]
      return ex?.status === 'active'
    }).length
  }, [plan])

  const completedDays = useMemo(() => {
    return WORKOUT_PLAN_30.filter((d) => {
      const date = addDays(profile.startDate, d.dayNumber - 1)
      return (state.program?.workoutSessions ?? []).some(
        (s) => s.date === date && s.status === 'completed',
      )
    }).length
  }, [profile.startDate, state.program?.workoutSessions])

  return (
    <div className="stack pw-training">
      <header className="pw-training-hero pw-rise">
        <div className="pw-training-hero__copy">
          <p className="pw-training-hero__eyebrow">Premium Wellness</p>
          <h1 className="pw-training-hero__title">Allenamento</h1>
          <p className="pw-training-hero__lede">
            Movimento delicato, guidato e coerente con il tuo programma di 30
            giorni.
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
            </div>
          </div>
        </div>
        <div className="pw-training-hero__art" aria-hidden="true">
          <MediaImage
            kind="decor"
            id="training-hero"
            label="Allenamento"
            ext="svg"
            lazy={false}
            fallback=""
          />
        </div>
        <div className="pw-training-hero__wave" aria-hidden="true">
          <MediaImage
            kind="decor"
            id="organic-wave"
            label=""
            ext="svg"
            fallback=""
          />
        </div>
      </header>

      <section className="pw-card pw-training-nav fade-in">
        <SectionHeader
          title="Calendario del movimento"
          eyebrow="30 giorni"
          meta={session ? `Oggi selezionato: ${session.status}` : 'Sessione da fare'}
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
              program.kind === 'active' && program.dayNumber === d.dayNumber
            return (
              <button
                key={d.dayNumber}
                type="button"
                className={`day-picker-cell${browseDay === d.dayNumber ? ' active' : ''}${logged?.status === 'completed' ? ' is-done' : ''}${isCurrentProgramDay ? ' is-today' : ''}`}
                onClick={() => setBrowseDay(d.dayNumber)}
                aria-label={`Giorno ${d.dayNumber}${logged ? `, sessione ${logged.status}` : ''}${isCurrentProgramDay ? ', oggi' : ''}`}
                aria-current={browseDay === d.dayNumber ? 'true' : undefined}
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
          title="In revisione professionale"
          eyebrow="Non eseguibili"
        />
        <p className="muted tiny">
          Questi esercizi restano in attesa di conferma e non sono proposti nella
          sessione guidata.
        </p>
        <ul className="list-plain pw-pending-list" style={{ marginTop: 10 }}>
          {pending.map((ex) => (
            <li key={ex.id} className="pw-pending-item">
              <Badge tone="neutral">In revisione</Badge>
              <div>
                <strong>{ex.name}</strong>
                <span className="muted tiny" style={{ display: 'block' }}>
                  Non disponibile nell’allenamento guidato
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
