import { PulzLogo, PULZ_TAGLINE } from '../components/PulzBrand'
import { PulzDashboard } from '../components/program/PulzDashboard'
import { GymFoodHub } from '../components/program/GymFood'
import { HealthSummary } from '../components/program/AppleHealth'
import { useState } from 'react'
import { Ruler, Scale, Dumbbell, Utensils, ArrowUpRight } from 'lucide-react'
import { Checklist } from '../components/Checklist'
import { Modal } from '../components/Modal'
import { NewCycleConfirmButton } from '../components/NewCycleConfirmButton'
import { DayMealsPanel } from '../components/program/DayMealsPanel'
import { DayWorkoutPanel } from '../components/program/DayWorkoutPanel'
import { WellbeingOverview } from '../components/program/WellbeingOverview'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useAppState } from '../context/AppStateContext'
import { createMealLookup } from '../content/mealCatalog'
import { dayCompletedMacroTotals, dayMealProgress } from '../content/programNutrition'
import { resolveWorkoutDayPlan } from '../content/exerciseResolve'
import {
  canShowPrescribedActivity,
  getProgramDay,
  habitCompletionCount,
  latestWaist,
  latestWeight,
  weightDelta,
} from '../lib/calculations'
import { COPY } from '../lib/content'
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
  const lookup = createMealLookup(state.userRecipeLibrary)
  const overrides = state.program?.mealOverridesByDate[today]
  const completed = state.program?.mealsCompletedByDate[today]
  const mealProgress = dayMealProgress(dayNumber ?? 0, overrides, completed, lookup)
  const macros = dayCompletedMacroTotals(dayNumber ?? 0, overrides, completed, lookup)
  const workout = dayNumber ? resolveWorkoutDayPlan(dayNumber, state.customPrograms).plan : null
  const cleared = canShowPrescribedActivity(state.profile.health.clinicianClearedActivity)
  const session = state.program?.workoutSessions.find(item => item.date === today)
  const sessionLabels = { completed: 'Completata', skipped: 'Saltata', interrupted: 'Interrotta' }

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
      <header className="daily-cover">
        <PulzLogo className="pulz-today-logo" />
        <p className="pulz-hero-tagline">{PULZ_TAGLINE}</p>
        <p>{formatItalianDateLong(today)}</p>
        <h1>{program.kind === 'active' ? `Giorno ${program.dayNumber} di 30`
          : program.kind === 'before' ? 'Ancora non iniziato' : 'Ciclo completato'}</h1>
        {program.kind === 'active' && <p>{program.phase.label} · {dayStatusLabel}</p>}
        <ProgressBar value={progress} label="Avanzamento ciclo" valueLabel={`${progress}%`} />
      </header>

      <PulzDashboard />
      <WellbeingOverview date={today} />
      <HealthSummary />
      <GymFoodHub />
      {dayNumber !== null && (
        <div className="daily-links">
          <button type="button" onClick={() => setTab('alimentazione')}>
            <span><Utensils size={18} /> Alimentazione <ArrowUpRight size={16} /></span>
            <strong>{macros.kcal} kcal</strong>
            <small>{mealProgress.done}/{mealProgress.total} pasti segnati</small>
          </button>
          <button type="button" onClick={() => setTab('allenamento')}>
            <span><Dumbbell size={18} /> Allenamento <ArrowUpRight size={16} /></span>
            <strong>{session ? sessionLabels[session.status] : cleared ? workout?.title ?? 'Programma' : 'Attività'}</strong>
            <small>{cleared && workout ? `${workout.durationMinutes} min previsti` : 'Consulta il programma'}</small>
          </button>
        </div>
      )}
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
