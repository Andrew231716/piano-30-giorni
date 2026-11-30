import { useEffect, useMemo, useState } from 'react'
import { EXERCISE_BY_ID } from '../../content/exerciseCatalog'
import type { DayWorkoutPlan, WorkoutBlock } from '../../content/programTypes'
import {
  explicitDurationSeconds,
  formatWorkoutBlockDose,
} from '../../content/workoutDose'
import type { WorkoutSessionStatus } from '../../types'
import { Modal } from '../Modal'
import { Button } from '../ui/Button'
import { CompletionFeedback } from '../ui/CompletionFeedback'
import { MediaImage } from '../ui/MediaImage'
import { ProgressBar } from '../ui/ProgressBar'

export type ActiveWorkoutBlock = {
  block: WorkoutBlock
  key: string
}

type Phase = 'intro' | 'active' | 'summary'

type Props = {
  plan: DayWorkoutPlan
  blocks: ActiveWorkoutBlock[]
  open: boolean
  onClose: () => void
  onPersist: (input: {
    status: WorkoutSessionStatus
    discomfort?: string
    notes?: string
  }) => void
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Sessione guidata: uno esercizio alla volta, timer solo se durata esplicita nel piano. */
export function GuidedWorkoutSession({
  plan,
  blocks,
  open,
  onClose,
  onPersist,
}: Props) {
  if (!open) return null
  return (
    <GuidedWorkoutSessionInner
      key={`${plan.dayNumber}-${blocks.map((b) => b.key).join('|')}`}
      plan={plan}
      blocks={blocks}
      onClose={onClose}
      onPersist={onPersist}
    />
  )
}

function GuidedWorkoutSessionInner({
  plan,
  blocks,
  onClose,
  onPersist,
}: Omit<Props, 'open'>) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [doneKeys, setDoneKeys] = useState<string[]>([])
  const [exitConfirm, setExitConfirm] = useState(false)
  const [status, setStatus] = useState<WorkoutSessionStatus>('completed')
  const [discomfort, setDiscomfort] = useState('')
  const [notes, setNotes] = useState('')
  const [saved, setSaved] = useState(false)

  const current = blocks[index]
  const exercise = current ? EXERCISE_BY_ID[current.block.exerciseId] : undefined
  const timerSeconds = current
    ? explicitDurationSeconds(current.block)
    : null
  const [remaining, setRemaining] = useState<number | null>(timerSeconds)

  // Allinea il timer quando cambia esercizio (durata solo se esplicita).
  const timerKey = current?.key ?? 'none'
  const [boundTimerKey, setBoundTimerKey] = useState(timerKey)
  if (boundTimerKey !== timerKey) {
    setBoundTimerKey(timerKey)
    setRemaining(timerSeconds)
    setPaused(false)
  }

  useEffect(() => {
    if (phase !== 'active' || paused || remaining == null || remaining <= 0) {
      return
    }
    const id = window.setInterval(() => {
      setRemaining((r) => (r == null ? r : Math.max(0, r - 1)))
    }, 1000)
    return () => window.clearInterval(id)
  }, [phase, paused, remaining, timerKey])

  const dirty = useMemo(() => {
    if (phase === 'summary' && saved) return false
    return phase !== 'intro' || doneKeys.length > 0 || index > 0
  }, [phase, saved, doneKeys.length, index])

  const markDone = () => {
    if (!current) return
    setDoneKeys((prev) =>
      prev.includes(current.key) ? prev : [...prev, current.key],
    )
  }

  const goNext = () => {
    markDone()
    if (index >= blocks.length - 1) {
      setPhase('summary')
      return
    }
    setIndex((i) => i + 1)
  }

  const goPrev = () => {
    if (index <= 0) return
    setIndex((i) => i - 1)
  }

  const requestClose = () => {
    if (dirty && !saved) {
      setExitConfirm(true)
      return
    }
    onClose()
  }

  const persist = () => {
    onPersist({
      status,
      discomfort: discomfort || undefined,
      notes: notes || undefined,
    })
    setSaved(true)
  }

  return (
    <div
      className="pw-session"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pw-session-title"
    >
      <div className="pw-session__chrome">
        <h2 id="pw-session-title" className="pw-session__title">
          Sessione guidata
        </h2>
        <Button variant="ghost" onClick={requestClose} aria-label="Chiudi sessione">
          Esci
        </Button>
      </div>

      {phase === 'intro' && (
        <div className="pw-session__body pw-session__intro stack">
          <div className="pw-session__intro-art" aria-hidden="true">
            <MediaImage
              kind="decor"
              id="training-hero"
              label=""
              ext="svg"
              fallback=""
            />
          </div>
          <p className="pw-session__kicker">Pronto quando lo sei tu</p>
          <p className="lede">{plan.title}</p>
          <p className="muted tiny">
            Durata indicativa {plan.durationMinutes} min · {plan.focus}
          </p>
          <p className="muted tiny">
            {blocks.length} esercizi previsti dal programma. Nessuna intensità
            aggiuntiva: solo ciò che è già nel piano.
          </p>
          <ol className="pw-session__preview list-plain">
            {blocks.map((b, i) => {
              const ex = EXERCISE_BY_ID[b.block.exerciseId]
              if (!ex) return null
              return (
                <li key={b.key} className="pw-session__preview-item">
                  <div className="pw-session__preview-thumb">
                    <MediaImage
                      kind="exercise"
                      id={ex.id}
                      label={ex.name}
                      ext="svg"
                      fallback={ex.name.slice(0, 1)}
                    />
                  </div>
                  <div>
                    <strong>
                      {i + 1}. {ex.name}
                    </strong>
                    <span className="muted tiny" style={{ display: 'block' }}>
                      {formatWorkoutBlockDose(b.block, ex)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>
          <Button
            variant="primary"
            onClick={() => {
              setPhase('active')
              setIndex(0)
              const first = blocks[0]
              setRemaining(
                first ? explicitDurationSeconds(first.block) : null,
              )
              setPaused(false)
            }}
            disabled={blocks.length === 0}
          >
            Inizia
          </Button>
        </div>
      )}

      {phase === 'active' && current && exercise && (
        <div className="pw-session__body pw-session__active stack" key={current.key}>
          <ProgressBar
            value={index + 1}
            max={blocks.length}
            label={`Esercizio ${index + 1} di ${blocks.length}`}
            valueLabel={`${index + 1}/${blocks.length}`}
          />
          <div className="pw-session__media pw-session__media--hero">
            <MediaImage
              kind="exercise"
              id={exercise.id}
              label={exercise.name}
              ext="svg"
              fallback={exercise.name.slice(0, 1)}
            />
          </div>
          <h3 className="pw-session__exercise-name">{exercise.name}</h3>
          <p className="pw-session__dose">
            Dose: {formatWorkoutBlockDose(current.block, exercise)}
          </p>
          <p className="lede">{exercise.description}</p>
          <ol className="pw-session__steps">
            {exercise.instructions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="banner danger" role="note">
            {exercise.safetyNotes.join(' ')} Interrompi se compaiono sintomi nuovi.
          </div>

          {timerSeconds != null && remaining != null ? (
            <div className="pw-session__timer" aria-live="polite">
              <p className="pw-session__timer-label muted tiny">
                Timer dalla durata del piano
              </p>
              <p className="pw-session__timer-value">{formatClock(remaining)}</p>
              <div className="btn-row">
                <Button
                  variant="secondary"
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? 'Riprendi' : 'Pausa'}
                </Button>
              </div>
            </div>
          ) : (
            <p className="muted tiny">
              Nessun timer automatico: avanza manualmente quando hai completato
              la dose prevista.
              {current.block.restSeconds != null && current.block.restSeconds > 0
                ? ` Pausa indicativa nel piano dopo questo blocco: ${current.block.restSeconds} s.`
                : ''}
            </p>
          )}

          <div className="btn-row pw-session__nav">
            <Button
              variant="secondary"
              onClick={goPrev}
              disabled={index === 0}
            >
              Precedente
            </Button>
            <Button variant="primary" onClick={goNext}>
              {index >= blocks.length - 1
                ? 'Termina esercizi'
                : 'Completa e avanti'}
            </Button>
          </div>
          {paused ? (
            <p className="muted tiny" role="status">
              Sessione in pausa.
            </p>
          ) : null}
        </div>
      )}

      {phase === 'summary' && (
        <div className="pw-session__body stack">
          <CompletionFeedback message="Esercizi della sessione conclusi" />
          <p className="lede">
            Completati in questa sessione: {doneKeys.length}/{blocks.length}
          </p>
          <ul className="list-plain">
            {blocks.map((b) => {
              const ex = EXERCISE_BY_ID[b.block.exerciseId]
              if (!ex) return null
              const done = doneKeys.includes(b.key)
              return (
                <li key={b.key}>
                  {done ? '✓' : '○'} {ex.name}
                </li>
              )
            })}
          </ul>
          {!saved ? (
            <>
              <div className="field">
                <label htmlFor="guided-status">Esito sessione</label>
                <select
                  id="guided-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as WorkoutSessionStatus)
                  }
                >
                  <option value="completed">Completata</option>
                  <option value="interrupted">Interrotta</option>
                  <option value="skipped">Saltata</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="guided-discomfort">
                  Fastidi o difficoltà (facoltativo)
                </label>
                <input
                  id="guided-discomfort"
                  maxLength={1000}
                  value={discomfort}
                  onChange={(e) => setDiscomfort(e.target.value.slice(0, 1000))}
                />
              </div>
              <div className="field">
                <label htmlFor="guided-notes">Note</label>
                <textarea
                  id="guided-notes"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value.slice(0, 1000))}
                />
              </div>
              <p className="muted tiny">
                Nessuna penalità per sessioni saltate o interrotte. In caso di
                dolore irradiato o sintomi urgenti, ferma l’attività e valuta
                112/118.
              </p>
              <Button variant="primary" onClick={persist}>
                Salva sessione
              </Button>
            </>
          ) : (
            <>
              <CompletionFeedback message="Sessione salvata sul dispositivo" />
              <Button variant="primary" onClick={onClose}>
                Chiudi
              </Button>
            </>
          )}
        </div>
      )}

      <Modal
        open={exitConfirm}
        title="Uscire dalla sessione?"
        onClose={() => setExitConfirm(false)}
      >
        <div className="stack">
          <p className="lede">
            Ci sono progressi non salvati. Se esci ora, la sessione non verrà
            registrata.
          </p>
          <div className="btn-row">
            <Button variant="secondary" onClick={() => setExitConfirm(false)}>
              Resta
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setExitConfirm(false)
                onClose()
              }}
            >
              Esci senza salvare
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
