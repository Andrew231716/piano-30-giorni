import { useState } from 'react'
import { Ruler, Scale } from 'lucide-react'
import { Checklist } from '../components/Checklist'
import { Modal } from '../components/Modal'
import { NewCycleConfirmButton } from '../components/NewCycleConfirmButton'
import { DayMealsPanel } from '../components/program/DayMealsPanel'
import { DayWorkoutPanel } from '../components/program/DayWorkoutPanel'
import { WellbeingPanel } from '../components/program/WellbeingPanel'
import { Badge } from '../components/ui/Badge'
import { CircularIndicator } from '../components/ui/CircularIndicator'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useAppState } from '../context/AppStateContext'
import { getMealPlanDay } from '../content/mealPlan30'
import { getWorkoutDay } from '../content/workoutPlan30'
import { MEAL_SLOTS } from '../content/programTypes'
import {
  getProgramDay,
  habitCompletionCount,
  latestWaist,
  latestWeight,
  weightDelta,
} from '../lib/calculations'
import { COPY, ENCOURAGEMENTS } from '../lib/content'
import { formatItalianDateLong, todayIso } from '../lib/dates'
import { validateWaistCm, validateWeightKg } from '../lib/validation'

export function Today() {
  const {
    state,
    getLogForDate,
    toggleHabit,
    addWeight,
    addWaist,
    setTab,
  } = useAppState()
  const today = todayIso()
  const program = getProgramDay(state.profile.startDate, today)
  const log = getLogForDate(today)
  const weight = latestWeight(state.weightEntries)
  const waist = latestWaist(state.waistEntries)
  const delta = weightDelta(state.profile.startWeightKg, weight?.weightKg ?? null)
  const dayOfMonth = Number(today.slice(-2))
  const encouragement = ENCOURAGEMENTS[dayOfMonth % ENCOURAGEMENTS.length]

  const [weightOpen, setWeightOpen] = useState(false)
  const [waistOpen, setWaistOpen] = useState(false)
  const [weightValue, setWeightValue] = useState(
    String(weight?.weightKg ?? state.profile.startWeightKg),
  )
  const [waistValue, setWaistValue] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const done = habitCompletionCount(log.habits)
  const progress =
    program.kind === 'active'
      ? Math.round((program.dayNumber / 30) * 100)
      : program.kind === 'after'
        ? 100
        : 0

  const dayNumber = program.kind === 'active' ? program.dayNumber : null
  const mealPlan = dayNumber != null ? getMealPlanDay(dayNumber) : undefined
  const workoutPlan = dayNumber != null ? getWorkoutDay(dayNumber) : undefined
  const mealsDone =
    dayNumber != null
      ? MEAL_SLOTS.filter(
          (slot) =>
            mealPlan?.meals[slot] &&
            state.program?.mealsCompletedByDate[today]?.[slot] === true,
        ).length
      : 0
  const mealsTotal =
    dayNumber != null
      ? MEAL_SLOTS.filter((slot) => Boolean(mealPlan?.meals[slot])).length
      : 0
  const workoutSession = (state.program?.workoutSessions ?? []).find(
    (s) => s.date === today,
  )

  const dayStatusLabel =
    log.dayStatus === 'completed'
      ? 'Completata'
      : log.dayStatus === 'partial'
        ? 'Parziale'
        : 'Da fare'

  const focusText =
    program.kind === 'active'
      ? program.phase.focus
      : program.kind === 'before'
        ? `Il percorso inizia il ${formatItalianDateLong(program.startDate)}.`
        : COPY.endOfPlan

  const saveWeight = () => {
    const value = Number(weightValue)
    const err = validateWeightKg(value)
    if (err) {
      setFormError(err)
      return
    }
    addWeight({ date: today, weightKg: value })
    setWeightOpen(false)
    setFormError(null)
  }

  const saveWaist = () => {
    const value = Number(waistValue)
    const err = validateWaistCm(value)
    if (err) {
      setFormError(err)
      return
    }
    addWaist({ date: today, waistCm: value })
    setWaistOpen(false)
    setFormError(null)
  }

  return (
    <div className="stack">
      <header className="panel pw-rise">
        <p className="muted tiny">Ciao · {formatItalianDateLong(today)}</p>
        {program.kind === 'active' && (
          <div
            style={{
              display: 'flex',
              gap: 14,
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginTop: 4,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 180px' }}>
              <h1 style={{ fontSize: '1.8rem' }}>
                Giorno {program.dayNumber} di 30
              </h1>
              <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <span className="phase-chip">
                  {program.phase.label} · {program.phase.range}
                </span>
                <Badge
                  tone={
                    log.dayStatus === 'completed'
                      ? 'ok'
                      : log.dayStatus === 'partial'
                        ? 'partial'
                        : 'neutral'
                  }
                >
                  {dayStatusLabel}
                </Badge>
              </div>
              <p className="muted tiny" style={{ marginTop: 8 }}>
                {workoutPlan
                  ? `Attività: ${workoutPlan.kind === 'recovery' ? 'recupero' : 'prevista'}`
                  : 'Attività: —'}
                {mealsTotal > 0 ? ` · Pasti: ${mealsDone}/${mealsTotal}` : ''}
                {workoutSession ? ` · Sessione: ${workoutSession.status}` : ''}
              </p>
            </div>
            <CircularIndicator
              value={program.dayNumber}
              max={30}
              label={`${program.dayNumber}/30`}
              size={76}
            />
          </div>
        )}
        {program.kind === 'before' && (
          <h1 style={{ fontSize: '1.6rem', marginTop: 4 }}>Ancora non iniziato</h1>
        )}
        {program.kind === 'after' && (
          <h1 style={{ fontSize: '1.6rem', marginTop: 4 }}>Ciclo completato</h1>
        )}
        <div style={{ marginTop: 16 }}>
          <ProgressBar
            value={progress}
            max={100}
            label="Avanzamento ciclo"
            valueLabel={`${progress}%`}
          />
        </div>
        <p className="muted tiny" style={{ marginTop: 8 }}>
          {encouragement}
        </p>
      </header>

      <section className="panel">
        <h2>Focus di oggi</h2>
        <p className="lede">{focusText}</p>
        {program.kind === 'after' && (
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setTab('progressi')}
            >
              Vedi report
            </button>
            <NewCycleConfirmButton>Nuovo ciclo</NewCycleConfirmButton>
          </div>
        )}
      </section>

      <section className="metric-row">
        <div className="metric">
          <div className="label">Peso recente</div>
          <div className="value">
            {weight ? `${weight.weightKg} kg` : 'Da inserire'}
          </div>
          <p className="tiny muted">
            {delta == null
              ? 'Rispetto all’inizio: —'
              : `Δ inizio: ${delta > 0 ? '+' : ''}${delta} kg`}
          </p>
        </div>
        <div className="metric">
          <div className="label">Girovita</div>
          <div className="value">{waist ? `${waist.waistCm} cm` : 'Da misurare'}</div>
          <p className="tiny muted">Una volta a settimana</p>
        </div>
      </section>

      <section className="btn-row">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setWeightOpen(true)}
        >
          <Scale size={16} aria-hidden="true" /> Registra peso
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setWaistOpen(true)}
        >
          <Ruler size={16} aria-hidden="true" /> Registra girovita
        </button>
      </section>

      {program.kind === 'active' && dayNumber != null && (
        <>
          <DayMealsPanel date={today} dayNumber={dayNumber} />
          <DayWorkoutPanel date={today} dayNumber={dayNumber} compact />
          <WellbeingPanel date={today} />

          <section className="panel">
            <div className="section-title">
              <h2>Checklist abitudini</h2>
              <span className={`status-pill ${log.dayStatus}`}>
                {done}/6 · {dayStatusLabel}
              </span>
            </div>
            <p className="muted tiny" style={{ marginBottom: 10 }}>
              Completa pasti, attività e abitudini senza pressione: una giornata
              incompleta non obbliga a recuperare.
            </p>
            <Checklist
              habits={log.habits}
              onToggle={(key) => toggleHabit(today, key)}
            />
            <p className="muted tiny" style={{ marginTop: 12 }}>
              {COPY.endOfDay}
            </p>
          </section>
        </>
      )}

      <Modal
        open={weightOpen}
        title="Registra peso"
        onClose={() => {
          setWeightOpen(false)
          setFormError(null)
        }}
      >
        <p className="lede">{COPY.weightNote}</p>
        <div className="field">
          <label htmlFor="w">Peso (kg)</label>
          <input
            id="w"
            type="number"
            step="0.1"
            value={weightValue}
            onChange={(e) => setWeightValue(e.target.value)}
          />
          {formError && <span className="error">{formError}</span>}
        </div>
        <button type="button" className="btn btn-primary" onClick={saveWeight}>
          Salva
        </button>
      </Modal>

      <Modal
        open={waistOpen}
        title="Registra girovita"
        onClose={() => {
          setWaistOpen(false)
          setFormError(null)
        }}
      >
        <p className="lede">{COPY.waistNote}</p>
        <div className="field">
          <label htmlFor="waist">Circonferenza (cm)</label>
          <input
            id="waist"
            type="number"
            step="0.1"
            value={waistValue}
            onChange={(e) => setWaistValue(e.target.value)}
          />
          {formError && <span className="error">{formError}</span>}
        </div>
        <button type="button" className="btn btn-primary" onClick={saveWaist}>
          Salva
        </button>
      </Modal>
    </div>
  )
}
