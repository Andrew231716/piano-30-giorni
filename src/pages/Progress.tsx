import {PulzPeriodReview} from '../components/program/PulzReview'
import {useHealthDays} from '../components/program/NativeHealth'
import {PressureLog} from '../components/program/PulzTracking'
import { PulzHealthTrends } from '../components/program/PulzDashboard'
import { GymFoodHistory } from '../components/program/GymFood'
import { HealthHistory } from '../components/program/AppleHealth'
import { WellbeingTrends } from '../components/program/WellbeingOverview'
import { Suspense, lazy, useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { PageLoading } from '../components/PageLoading'
import { useAppState } from '../context/AppStateContext'
import {
  waistVariation,
  weeklyWeightAverages,
} from '../lib/calculations'
import { COPY } from '../lib/content'
import { formatItalianDate, todayIso } from '../lib/dates'
import { validateWaistCm, validateWeightKg } from '../lib/validation'

const ProgressCharts = lazy(() =>
  import('./ProgressCharts').then((m) => ({ default: m.ProgressCharts })),
)

export function Progress() {
  const {
    state,
    addWeight,
    addWaist,
    deleteWeight,
    deleteWaist,
  } = useAppState()
  const days=useHealthDays(state.healthHistory)
  const [tab, setTab] = useState<'grafici' | 'tabella'>('grafici')
  const [weightOpen, setWeightOpen] = useState(false)
  const [waistOpen, setWaistOpen] = useState(false)
  const [weightValue, setWeightValue] = useState('')
  const [waistValue, setWaistValue] = useState('')
  const [dateValue, setDateValue] = useState(todayIso())
  const [error, setError] = useState<string | null>(null)

  const sortedWeights = useMemo(
    () => [...state.weightEntries].sort((a, b) => a.date.localeCompare(b.date)),
    [state.weightEntries],
  )
  const sortedWaists = useMemo(
    () => [...state.waistEntries].sort((a, b) => a.date.localeCompare(b.date)),
    [state.waistEntries],
  )
  const averages = weeklyWeightAverages(state.weightEntries)
  const waistDelta = waistVariation(state.waistEntries)

  const saveWeight = () => {
    const value = Number(weightValue)
    const err = validateWeightKg(value)
    if (err) {
      setError(err)
      return
    }
    addWeight({ date: dateValue, weightKg: value })
    setWeightOpen(false)
    setError(null)
    setWeightValue('')
  }

  const saveWaist = () => {
    const value = Number(waistValue)
    const err = validateWaistCm(value)
    if (err) {
      setError(err)
      return
    }
    addWaist({ date: dateValue, waistCm: value })
    setWaistOpen(false)
    setError(null)
    setWaistValue('')
  }

  return (
    <div className="stack">
      <header className="panel">
        <h1 style={{ fontSize: '1.7rem' }}>Progressi</h1>
        <p className="lede">{COPY.weightNote}</p>
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={() => setWeightOpen(true)}>
            Aggiungi peso
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setWaistOpen(true)}>
            Aggiungi girovita
          </button>
        </div>
      </header>

      <div className="tabs-inline">
        {(
          [
            ['grafici', 'Grafici'],
            ['tabella', 'Misurazioni'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'grafici' && <PulzPeriodReview state={state} days={days} date={todayIso()}/>}
      {tab === 'grafici' && <PulzHealthTrends />}
      {tab === 'tabella' && <PressureLog/>}
      {tab === 'grafici' && <WellbeingTrends date={todayIso()} />}
      {tab === 'grafici' && <><HealthHistory /><GymFoodHistory /></>}
      {tab === 'grafici' && (
        <Suspense fallback={<PageLoading label="Caricamento grafici…" />}>
          <ProgressCharts
            sortedWeights={sortedWeights}
            sortedWaists={sortedWaists}
            averages={averages}
            waistDelta={waistDelta}
          />
        </Suspense>
      )}

      {tab === 'tabella' && (
        <section className="panel fade-in">
          <h2>Peso</h2>
          {sortedWeights.length === 0 ? (
            <p className="muted">Nessuna misura.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>kg</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedWeights.map((w) => (
                  <tr key={w.id}>
                    <td>{formatItalianDate(w.date)}</td>
                    <td>{w.weightKg}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => deleteWeight(w.id)}
                      >
                        Elimina
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h2 style={{ marginTop: 20 }}>Girovita</h2>
          {sortedWaists.length === 0 ? (
            <p className="muted">Nessuna misura.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>cm</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedWaists.map((w) => (
                  <tr key={w.id}>
                    <td>{formatItalianDate(w.date)}</td>
                    <td>{w.waistCm}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => deleteWaist(w.id)}
                      >
                        Elimina
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      <details className="panel">
        <summary>Archivio precedente · sola lettura</summary>
        <p className="lede">I dati del percorso precedente sono conservati nei backup. Non è più necessario avviare o completare cicli.</p>
        <p>{state.cycleArchives.length} archivi · {state.program.workoutSessions.length} sedute storiche · {state.dailyLogs.length} giornate registrate.</p>
        {state.program.workoutSessions.length>0&&<details><summary>Storico sedute</summary>{[...state.program.workoutSessions].sort((a,b)=>b.date.localeCompare(a.date)).map(s=><div key={s.id} className="panel"><b>{formatItalianDate(s.date)} · {s.status==='completed'?'Completata':s.status==='interrupted'?'Interrotta':'Saltata'}</b><p>{s.notes}</p>{s.discomfort&&<p>Fastidio registrato: {s.discomfort}</p>}</div>)}</details>}
        {state.cycleArchives.map(c=><details key={c.id}><summary>{formatItalianDate(c.archivedAt)}</summary><p>{c.weightEntries.length} pesate · {c.waistEntries.length} misure · {c.dailyLogs.length} giornate</p></details>)}
      </details>

      <Modal
        open={weightOpen}
        title="Nuova misura peso"
        onClose={() => {
          setWeightOpen(false)
          setError(null)
        }}
      >
        <div className="field">
          <label htmlFor="pd">Data</label>
          <input
            id="pd"
            type="date"
            value={dateValue}
            onChange={(e) => setDateValue(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="pw">Peso (kg)</label>
          <input
            id="pw"
            type="number"
            step="0.1"
            value={weightValue}
            onChange={(e) => setWeightValue(e.target.value)}
          />
          {error && <span className="error">{error}</span>}
        </div>
        <button type="button" className="btn btn-primary" onClick={saveWeight}>
          Salva
        </button>
      </Modal>

      <Modal
        open={waistOpen}
        title="Nuova misura girovita"
        onClose={() => {
          setWaistOpen(false)
          setError(null)
        }}
      >
        <p className="lede">{COPY.waistNote}</p>
        <div className="field">
          <label htmlFor="wd">Data</label>
          <input
            id="wd"
            type="date"
            value={dateValue}
            onChange={(e) => setDateValue(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="ww">Circonferenza (cm)</label>
          <input
            id="ww"
            type="number"
            step="0.1"
            value={waistValue}
            onChange={(e) => setWaistValue(e.target.value)}
          />
          {error && <span className="error">{error}</span>}
        </div>
        <button type="button" className="btn btn-primary" onClick={saveWaist}>
          Salva
        </button>
      </Modal>
    </div>
  )
}
