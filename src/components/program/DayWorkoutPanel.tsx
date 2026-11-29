import { useState } from 'react'
import { EXERCISE_BY_ID } from '../../content/exerciseCatalog'
import { getWorkoutDay } from '../../content/workoutPlan30'
import { useAppState } from '../../context/AppStateContext'
import { canShowPrescribedActivity } from '../../lib/calculations'
import { COPY } from '../../lib/content'
import { SafetyBanner } from '../SafetyBanner'
import { Modal } from '../Modal'
import type { WorkoutSessionStatus } from '../../types'

type Props = {
  date: string
  dayNumber: number
}

export function DayWorkoutPanel({ date, dayNumber }: Props) {
  const { state, recordWorkoutSession } = useAppState()
  const plan = getWorkoutDay(dayNumber)
  const cleared = canShowPrescribedActivity(
    state.profile.health.clinicianClearedActivity,
  )
  const existing = (state.program?.workoutSessions ?? []).find((s) => s.date === date)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [status, setStatus] = useState<WorkoutSessionStatus>('completed')
  const [discomfort, setDiscomfort] = useState('')
  const [notes, setNotes] = useState('')

  if (!plan) {
    return (
      <section className="panel">
        <h2>Attività</h2>
        <p className="muted">Nessuna sessione programmata.</p>
      </section>
    )
  }

  const detail = detailId ? EXERCISE_BY_ID[detailId] : undefined

  return (
    <section className="panel fade-in">
      <div className="section-title">
        <h2>Attività fisica</h2>
        <span className={`status-pill ${plan.kind === 'recovery' ? 'partial' : 'completed'}`}>
          {plan.kind === 'recovery' ? 'Recupero' : 'Attività'}
        </span>
      </div>
      <p className="lede">{plan.title}</p>
      <p className="muted tiny">
        Durata indicativa {plan.durationMinutes} min · {plan.focus}
      </p>
      <SafetyBanner health={state.profile.health} />
      <p className="muted tiny" style={{ marginTop: 8 }}>
        Programma orientativo da confrontare con le indicazioni del tuo medico o
        fisioterapista. L’app non dichiara che un esercizio sia clinicamente sicuro.
        Gli esercizi in attesa di conferma professionale non vengono proposti come
        attività da eseguire.
      </p>

      {!cleared ? (
        <p className="muted" style={{ marginTop: 12 }}>
          {COPY.activityBlocked}
        </p>
      ) : (
        <>
          <ul className="list-plain" style={{ marginTop: 12 }}>
            {plan.blocks.map((block) => {
              const ex = EXERCISE_BY_ID[block.exerciseId]
              if (!ex || ex.status !== 'active') return null
              return (
                <li key={`${block.exerciseId}-${block.reps ?? block.durationMinutes}`}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                    onClick={() => setDetailId(ex.id)}
                  >
                    <span>
                      <strong>{ex.name}</strong>
                      <span className="muted tiny" style={{ display: 'block' }}>
                        {block.durationMinutes
                          ? `${block.durationMinutes} min`
                          : `${block.sets ?? ex.defaultSets ?? 1}× ${block.reps ?? ex.defaultReps ?? ''}`}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="muted tiny" style={{ marginTop: 10 }}>
            {plan.cooldownNote}
          </p>
          {existing ? (
            <div className="banner info" style={{ marginTop: 12 }} role="status">
              Sessione registrata: {existing.status}
              {existing.discomfort ? ` · Fastidio: ${existing.discomfort}` : ''}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 12 }}
              onClick={() => setLogOpen(true)}
            >
              Registra sessione
            </button>
          )}
        </>
      )}

      <Modal
        open={Boolean(detail)}
        title={detail?.name ?? 'Esercizio'}
        onClose={() => setDetailId(null)}
      >
        {detail && (
          <div className="stack">
            <p className="lede">{detail.description}</p>
            <ol style={{ paddingLeft: 18, margin: 0 }}>
              {detail.instructions.map((step) => (
                <li key={step} style={{ marginBottom: 6 }}>
                  {step}
                </li>
              ))}
            </ol>
            <div className="banner danger">
              {detail.safetyNotes.join(' ')} Interrompi se compaiono sintomi nuovi.
            </div>
            <p className="muted tiny">Difficoltà: {detail.difficulty}</p>
          </div>
        )}
      </Modal>

      <Modal open={logOpen} title="Registra sessione" onClose={() => setLogOpen(false)}>
        <div className="stack">
          <div className="field">
            <label htmlFor="wstatus">Esito</label>
            <select
              id="wstatus"
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkoutSessionStatus)}
            >
              <option value="completed">Completata</option>
              <option value="interrupted">Interrotta</option>
              <option value="skipped">Saltata</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="discomfort">Fastidi o difficoltà (facoltativo)</label>
            <input
              id="discomfort"
              maxLength={1000}
              value={discomfort}
              onChange={(e) => setDiscomfort(e.target.value.slice(0, 1000))}
              placeholder="es. tensione lombare lieve"
            />
          </div>
          <div className="field">
            <label htmlFor="wnotes">Note</label>
            <textarea
              id="wnotes"
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 1000))}
            />
          </div>
          <p className="muted tiny">
            Nessuna penalità per sessioni saltate o interrotte. In caso di dolore
            irradiato o sintomi urgenti, ferma l’attività e valuta 112/118.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              recordWorkoutSession({
                date,
                dayNumber,
                status,
                discomfort: discomfort || undefined,
                notes: notes || undefined,
              })
              setLogOpen(false)
              setDiscomfort('')
              setNotes('')
            }}
          >
            Salva
          </button>
        </div>
      </Modal>
    </section>
  )
}
