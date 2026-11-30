import { useState } from 'react'
import { DayWorkoutPanel } from '../components/program/DayWorkoutPanel'
import { Badge } from '../components/ui/Badge'
import { SectionHeader } from '../components/ui/SectionHeader'
import { listPendingReviewExercises } from '../content/exerciseSafety'
import { WORKOUT_PLAN_30 } from '../content/workoutPlan30'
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

  return (
    <div className="stack">
      <header className="pw-card pw-rise">
        <SectionHeader
          title="Allenamento"
          eyebrow="Premium Wellness"
          as="h1"
        />
        <p className="lede">
          Sessione guidata sul programma dei 30 giorni: solo esercizi attivi già
          previsti, senza intensità inventate.
        </p>
      </header>

      <section className="pw-card fade-in">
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
          className="day-picker-grid"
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
        {session ? (
          <p className="muted tiny" style={{ marginTop: 10 }}>
            Stato registrato per questo giorno:{' '}
            <Badge
              tone={
                session.status === 'completed'
                  ? 'ok'
                  : session.status === 'interrupted'
                    ? 'partial'
                    : 'neutral'
              }
            >
              {session.status}
            </Badge>
          </p>
        ) : null}
      </section>

      <DayWorkoutPanel date={browseDate} dayNumber={browseDay} />

      <section className="pw-card fade-in">
        <SectionHeader
          title="In revisione professionale"
          eyebrow="Non eseguibili"
        />
        <p className="muted tiny">
          Questi esercizi restano in `pending_review` e non sono proposti nella
          sessione guidata.
        </p>
        <ul className="list-plain" style={{ marginTop: 10 }}>
          {pending.map((ex) => (
            <li key={ex.id} className="pw-pending-item">
              <strong>{ex.name}</strong>
              <span className="muted tiny"> · {ex.id}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
