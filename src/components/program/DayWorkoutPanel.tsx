import { useMemo, useState } from 'react'
import {
  getActiveTrainingProgram,
  resolveExerciseById,
  resolveWorkoutDayPlan,
} from '../../content/exerciseResolve'
import { formatWorkoutBlockDose } from '../../content/workoutDose'
import { useAppState } from '../../context/AppStateContext'
import { canShowPrescribedActivity } from '../../lib/calculations'
import { COPY } from '../../lib/content'
import { SafetyBanner } from '../SafetyBanner'
import { Modal } from '../Modal'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { CircularIndicator } from '../ui/CircularIndicator'
import { CompletionFeedback } from '../ui/CompletionFeedback'
import { ExerciseCard, type ExerciseCardStatus } from '../ui/ExerciseCard'
import { Expandable } from '../ui/Expandable'
import { MediaImage } from '../ui/MediaImage'
import { ProgressBar } from '../ui/ProgressBar'
import { SectionHeader } from '../ui/SectionHeader'
import {
  GuidedWorkoutSession,
  type ActiveWorkoutBlock,
} from './GuidedWorkoutSession'
import type { WorkoutSessionStatus } from '../../types'

type Props = {
  date: string
  dayNumber: number
  /** Compact embed su Oggi: nasconde navigazione esterna. */
  compact?: boolean
  personalOnly?: boolean
}

function blockKey(dayNumber: number, blockIndex: number, exerciseId: string) {
  return `${dayNumber}-${blockIndex}-${exerciseId}`
}

export function DayWorkoutPanel({ date, dayNumber, compact = false, personalOnly = false }: Props) {
  const { state, recordWorkoutSession } = useAppState()
  const resolved = useMemo(
    () => resolveWorkoutDayPlan(dayNumber, state.customPrograms),
    [dayNumber, state.customPrograms],
  )
  const plan = personalOnly && resolved.source!=='custom' ? undefined : resolved.plan
  const personalProgramId=personalOnly?resolved.programId:undefined
  const activeProgram = getActiveTrainingProgram(state.customPrograms)
  const cleared = canShowPrescribedActivity(
    state.profile.health.clinicianClearedActivity,
  )
  const existing = (state.program?.workoutSessions ?? []).find(
    (s) => s.date === date && (personalOnly ? s.personalProgramId===personalProgramId && s.dayNumber===dayNumber : !s.personalProgramId),
  )
  const [detailId, setDetailId] = useState<string | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [guidedOpen, setGuidedOpen] = useState(false)
  const [status, setStatus] = useState<WorkoutSessionStatus>('completed')
  const [discomfort, setDiscomfort] = useState('')
  const [notes, setNotes] = useState('')

  const activeBlocks: ActiveWorkoutBlock[] = useMemo(() => {
    if (!plan) return []
    return plan.blocks
      .map((block, blockIndex) => {
        const ex = resolveExerciseById(block.exerciseId, state.userExerciseLibrary)
        if (!ex || ex.status !== 'active') return null
        return {
          block,
          key: blockKey(dayNumber, blockIndex, block.exerciseId),
          exercise: ex,
        }
      })
      .filter((b): b is ActiveWorkoutBlock => b != null)
  }, [plan, dayNumber, state.userExerciseLibrary])

  const skippedNonActive = useMemo(() => {
    if (!plan) return []
    return plan.blocks
      .map((block) => {
        const ue = state.userExerciseLibrary.find(
          (e) => e.id === block.exerciseId,
        )
        if (ue && ue.status !== 'active') {
          return {
            id: ue.id,
            name: ue.name,
            statusLabel:
              ue.status === 'draft'
                ? 'bozza'
                : ue.status === 'pending_review'
                  ? 'in revisione'
                  : ue.status === 'archived'
                    ? 'archiviato'
                    : ue.status,
          }
        }
        const ex = resolveExerciseById(
          block.exerciseId,
          state.userExerciseLibrary,
          { includeNonActive: true },
        )
        if (!ex || ex.status === 'active') return null
        return {
          id: ex.id,
          name: ex.name,
          statusLabel:
            ex.status === 'pending_review' ? 'in revisione' : ex.status,
        }
      })
      .filter((e): e is NonNullable<typeof e> => e != null)
  }, [plan, state.userExerciseLibrary])

  if (!plan) {
    return (
      <section className="pw-card">
        <SectionHeader title="Allenamento" eyebrow="Programma" />
        <p className="muted">Nessuna sessione programmata.</p>
      </section>
    )
  }

  const detail = detailId
    ? resolveExerciseById(detailId, state.userExerciseLibrary, {
        includeNonActive: true,
      })
    : undefined
  const progressMax = Math.max(activeBlocks.length, 1)
  const progressValue =
    existing?.status === 'completed'
      ? progressMax
      : existing
        ? Math.min(1, progressMax)
        : 0
  const dayStatusLabel = existing
    ? existing.status === 'completed'
      ? 'Sessione completata'
      : existing.status === 'interrupted'
        ? 'Sessione interrotta'
        : 'Sessione saltata'
    : 'Da fare'

  const cardStatus = (exerciseId: string): ExerciseCardStatus => {
    if (!cleared) return 'blocked'
    if (existing?.status === 'completed') return 'done'
    if (existing) return 'todo'
    if (guidedOpen) return 'todo'
    void exerciseId
    return 'todo'
  }

  return (
    <section
      className={`pw-card fade-in pw-workout-panel${compact ? ' is-compact' : ''}`}
    >
      <div className="pw-nutrition-hero">
        <div style={{ minWidth: 0, flex: '1 1 200px' }}>
          <SectionHeader
            title={personalOnly ? `Sessione ${dayNumber}` : compact ? 'Allenamento di oggi' : `Giorno ${dayNumber} di 30`}
            eyebrow={plan.kind === 'recovery' ? 'Recupero' : 'Attività'}
            meta={plan.title}
            as={compact ? 'h2' : 'h2'}
          />
          <div className="btn-row" style={{ marginTop: 8 }}>
            <Badge
              tone={
                existing?.status === 'completed'
                  ? 'ok'
                  : existing
                    ? 'partial'
                    : 'neutral'
              }
            >
              {dayStatusLabel}
            </Badge>
            <Badge tone={resolved.source === 'custom' ? 'ok' : 'neutral'}>
              {resolved.source === 'custom'
                ? activeProgram?.name ?? 'Programma personale'
                : 'Programma built-in'}
            </Badge>
            <span className="muted tiny">
              {activeBlocks.length} esercizi · ~{plan.durationMinutes} min
            </span>
          </div>
          <p className="muted tiny" style={{ marginTop: 8 }}>
            {plan.focus}
          </p>
        </div>
        {!personalOnly && <CircularIndicator
          value={dayNumber}
          max={30}
          label={`${dayNumber}/30`}
          size={76}
        />}
      </div>

      <ProgressBar
        value={progressValue}
        max={progressMax}
        label="Progresso sessione del giorno"
        valueLabel={
          existing?.status === 'completed'
            ? 'Completata'
            : existing
              ? existing.status
              : `0/${activeBlocks.length}`
        }
      />

      <SafetyBanner health={state.profile.health} />
      <p className="muted tiny" style={{ marginTop: 8 }}>
        Programma orientativo da confrontare con le indicazioni del tuo medico o
        fisioterapista. L’app non dichiara che un esercizio sia clinicamente
        sicuro. Gli esercizi non attivi non vengono proposti nella sessione
        guidata.
      </p>

      {!cleared ? (
        <p className="muted" style={{ marginTop: 12 }}>
          {COPY.activityBlocked}
        </p>
      ) : (
        <>
          <div className="pw-exercise-list" style={{ marginTop: 14 }}>
            {activeBlocks.map(({ block, key, exercise: ex }) => (
              <ExerciseCard
                key={key}
                exerciseId={ex.id}
                title={ex.name}
                description={ex.description}
                dose={formatWorkoutBlockDose(block, ex)}
                status={cardStatus(ex.id)}
                onOpenDetail={() => setDetailId(ex.id)}
              />
            ))}
          </div>

          {skippedNonActive.length > 0 ? (
            <div className="banner info" style={{ marginTop: 12 }} role="status">
              <p className="tiny" style={{ margin: 0 }}>
                {skippedNonActive.length} esercizi esclusi dalla sessione perché
                non sono in stato attivo:
              </p>
              <ul className="list-plain" style={{ marginTop: 6 }}>
                {skippedNonActive.map((ex) => (
                  <li key={ex.id} className="tiny">
                    <strong>{ex.name}</strong> — {ex.statusLabel}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="muted tiny" style={{ marginTop: 10 }}>
            {plan.cooldownNote}
          </p>

          {existing ? (
            <div style={{ marginTop: 12 }}>
              <CompletionFeedback
                message={`Sessione registrata: ${existing.status}`}
              />
              <p className="muted tiny" style={{ marginTop: 6 }} role="note">
                Registrazione salvata per questa data (stato:{' '}
                {existing.status}
                {existing.completedAt
                  ? ` · ${existing.completedAt.slice(0, 10)}`
                  : ''}
                ). Il badge del piano qui sopra indica solo il programma
                attualmente attivo, non riscrive lo storico.
              </p>
              {existing.discomfort ? (
                <p className="muted tiny" style={{ marginTop: 6 }}>
                  Fastidio: {existing.discomfort}
                </p>
              ) : null}
              {existing.notes ? (
                <p className="muted tiny" style={{ marginTop: 4 }}>
                  Note: {existing.notes}
                </p>
              ) : null}
              <div className="btn-row" style={{ marginTop: 10 }}>
                <Button variant="secondary" onClick={() => setLogOpen(true)}>
                  Aggiorna registrazione
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setGuidedOpen(true)}
                  disabled={activeBlocks.length === 0}
                >
                  Rivedi in modalità guidata
                </Button>
              </div>
            </div>
          ) : (
            <div className="btn-row" style={{ marginTop: 14 }}>
              <Button
                variant="primary"
                onClick={() => setGuidedOpen(true)}
                disabled={activeBlocks.length === 0}
              >
                Avvia sessione guidata
              </Button>
              <Button variant="secondary" onClick={() => setLogOpen(true)}>
                Registra sessione
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(detail)}
        title={detail?.name ?? 'Esercizio'}
        onClose={() => setDetailId(null)}
      >
        {detail && (
          <div className="stack pw-exercise-detail">
            <div className="pw-exercise-detail__media">
              <MediaImage
                kind="exercise"
                id={detail.id}
                label={detail.name}
                fallback={detail.name.slice(0, 1)}
              />
            </div>
            {activeBlocks.find((b) => b.block.exerciseId === detail.id) ? (
              <p className="pw-exercise-card__dose">
                {formatWorkoutBlockDose(
                  activeBlocks.find((b) => b.block.exerciseId === detail.id)!
                    .block,
                  detail,
                )}
              </p>
            ) : null}
            <p className="lede">{detail.description}</p>
            <Expandable title="Istruzioni" defaultOpen>
              <ol style={{ paddingLeft: 18, margin: 0 }}>
                {detail.instructions.map((step) => (
                  <li key={step} style={{ marginBottom: 6 }}>
                    {step}
                  </li>
                ))}
              </ol>
            </Expandable>
            <div className="banner danger">
              {detail.safetyNotes.join(' ')} Interrompi se compaiono sintomi
              nuovi.
            </div>
            <p className="muted tiny">Difficoltà: {detail.difficulty}</p>
            {detail.status === 'pending_review' ? (
              <p className="banner info" role="status">
                In revisione professionale: non eseguibile nell’app.
              </p>
            ) : null}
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
          <Button
            variant="primary"
            onClick={() => {
              recordWorkoutSession({
                date,
                dayNumber,
                personalProgramId,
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
          </Button>
        </div>
      </Modal>

      {guidedOpen && cleared ? (
        <GuidedWorkoutSession
          plan={plan}
          blocks={activeBlocks}
          open={guidedOpen}
          onClose={() => setGuidedOpen(false)}
          onPersist={(input) => {
            recordWorkoutSession({
              date,
              dayNumber,
              personalProgramId,
              status: input.status,
              discomfort: input.discomfort,
              notes: input.notes,
            })
          }}
        />
      ) : null}
    </section>
  )
}
