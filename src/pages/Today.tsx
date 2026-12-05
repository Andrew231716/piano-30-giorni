import { PulzLogo, PULZ_TAGLINE } from '../components/PulzBrand'
import { PulzDashboard } from '../components/program/PulzDashboard'
import { GymFoodHub } from '../components/program/GymFood'
import { HealthSummary } from '../components/program/AppleHealth'
import { useState } from 'react'
import { Ruler, Scale, Dumbbell, Utensils, ArrowUpRight, HeartPulse } from 'lucide-react'
import { Checklist } from '../components/Checklist'
import { Modal } from '../components/Modal'
import { WellbeingOverview } from '../components/program/WellbeingOverview'
import { useAppState } from '../context/AppStateContext'
import {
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
  const dayStatusLabel =
    log.dayStatus === 'completed'
      ? 'Completata'
      : log.dayStatus === 'partial'
        ? 'Parziale'
        : 'Da fare'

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
        <h1>Il tuo benessere, ogni giorno</h1>
        <p>Ascolta il tuo ritmo. Registra, confronta e conosci le tue abitudini.</p>
      </header>

      <PulzDashboard />
      <WellbeingOverview date={today} />
      <HealthSummary />
      <GymFoodHub />
      <div className="daily-links">
        <button type="button" onClick={()=>setTab('alimentazione')}><span><Utensils size={18}/> Alimentazione <ArrowUpRight size={16}/></span><strong>Diario alimentare</strong><small>Registra pasti e obiettivi</small></button>
        <button type="button" onClick={()=>setTab('allenamento')}><span><Dumbbell size={18}/> Allenamento <ArrowUpRight size={16}/></span><strong>Le tue sedute</strong><small>Macchine e progressione</small></button>
        <button type="button" onClick={()=>setTab('piano')}><span><HeartPulse size={18}/> Benessere <ArrowUpRight size={16}/></span><strong>Diario personale</strong><small>Abitudini e planner</small></button>
      </div>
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
