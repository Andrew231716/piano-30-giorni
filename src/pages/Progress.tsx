import { PulzHealthTrends } from '../components/program/PulzDashboard'
import { GymFoodHistory } from '../components/program/GymFood'
import { HealthHistory } from '../components/program/AppleHealth'
import { WellbeingTrends } from '../components/program/WellbeingOverview'
import { Suspense, lazy, useMemo, useState } from 'react'
import { Modal } from '../components/Modal'
import { NewCycleConfirmButton } from '../components/NewCycleConfirmButton'
import { PageLoading } from '../components/PageLoading'
import { useAppState } from '../context/AppStateContext'
import { WORKOUT_PLAN_30 } from '../content/workoutPlan30'
import {
  adherenceSummary,
  getProgramDay,
  latestWaist,
  latestWeight,
  waistVariation,
  weeklyWeightAverages,
  weightDelta,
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
  const [tab, setTab] = useState<'grafici' | 'tabella' | 'report'>('grafici')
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
  const program = getProgramDay(state.profile.startDate, todayIso())
  const weight = latestWeight(state.weightEntries)
  const waist = latestWaist(state.waistEntries)
  const delta = weightDelta(state.profile.startWeightKg, weight?.weightKg ?? null)
  const waistDelta = waistVariation(state.waistEntries)
  const adherence = adherenceSummary(state.dailyLogs)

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
            ['report', 'Report'],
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

      {tab === 'grafici' && <PulzHealthTrends />}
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

      {tab === 'report' && (
        <section className="panel fade-in">
          <h2>Report del ciclo</h2>
          {program.kind !== 'after' && (
            <p className="lede">
              Il report completo ha più senso al giorno 30. Ecco comunque lo stato
              attuale.
            </p>
          )}
          <p style={{ marginBottom: 12 }}>{COPY.endOfPlan}</p>
          <div className="metric-row">
            <div className="metric">
              <div className="label">Avanzamento 30 giorni</div>
              <div className="value" style={{ fontSize: '1.1rem' }}>
                {program.kind === 'active'
                  ? `Giorno ${program.dayNumber}`
                  : program.kind === 'after'
                    ? 'Completato'
                    : 'Non iniziato'}
              </div>
            </div>
            <div className="metric">
              <div className="label">Peso inizio → recente</div>
              <div className="value" style={{ fontSize: '1.1rem' }}>
                {state.profile.startWeightKg} → {weight ? weight.weightKg : '—'} kg
              </div>
              <p className="tiny muted">
                {delta == null
                  ? 'Variazione: da inserire'
                  : `Δ ${delta > 0 ? '+' : ''}${delta} kg (non tutto è grasso)`}
              </p>
            </div>
            <div className="metric">
              <div className="label">Girovita</div>
              <div className="value" style={{ fontSize: '1.1rem' }}>
                {waist ? `${waist.waistCm} cm` : 'Da misurare'}
              </div>
              <p className="tiny muted">
                {waistDelta == null
                  ? 'Serve una seconda misura'
                  : `Δ ${waistDelta > 0 ? '+' : ''}${waistDelta} cm`}
              </p>
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: '1rem' }}>Programma e costanza</h3>
            <p className="muted tiny" style={{ marginBottom: 8 }}>
              Nessuna classifica: solo ciò che hai registrato.
            </p>
            <ul className="list-plain">
              <li>
                Giorni con almeno un pasto segnato:{' '}
                {
                  Object.values(state.program?.mealsCompletedByDate ?? {}).filter(
                    (day) => Object.values(day).some(Boolean),
                  ).length
                }
              </li>
              <li>
                Sessioni attività completate:{' '}
                {
                  (state.program?.workoutSessions ?? []).filter(
                    (s) => s.status === 'completed',
                  ).length
                }
              </li>
              <li>
                Sessioni interrotte o saltate:{' '}
                {
                  (state.program?.workoutSessions ?? []).filter(
                    (s) => s.status === 'interrupted' || s.status === 'skipped',
                  ).length
                }
              </li>
              <li className="muted tiny">
                Lo storico conta le registrazioni salvate; non viene riscritto
                quando cambi programma attivo.
              </li>
              <li>
                Giorni di recupero nel piano:{' '}
                {WORKOUT_PLAN_30.filter((d) => d.kind === 'recovery').length}{' '}
                (integrati nel calendario di 30 giorni)
              </li>
              <li>
                Note di benessere:{' '}
                {Object.keys(state.program?.wellbeingByDate ?? {}).length}
              </li>
            </ul>
          </div>
          <div style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: '1rem' }}>Aderenza alle abitudini</h3>
            <p className="muted tiny" style={{ marginBottom: 8 }}>
              Senza punteggio punitivo: solo conteggio.
            </p>
            <ul className="list-plain">
              <li>Giornate completate: {adherence.completed}</li>
              <li>Giornate parziali: {adherence.partial}</li>
              <li>Non iniziate (tra quelle toccate): {adherence.notStarted}</li>
            </ul>
          </div>
          {program.kind === 'after' && (
            <div style={{ marginTop: 16 }}>
              <NewCycleConfirmButton className="btn btn-primary">
                Inizia un nuovo ciclo
              </NewCycleConfirmButton>
            </div>
          )}
        </section>
      )}

      <section className="panel fade-in" aria-labelledby="cicli-precedenti-title">
        <h2 id="cicli-precedenti-title">Cicli precedenti</h2>
        <p className="lede">
          Quando avvii un nuovo ciclo, il percorso attuale viene conservato qui in
          sola lettura.
        </p>
        {(state.cycleArchives ?? []).length === 0 ? (
          <p className="muted">
            Nessun ciclo archiviato. Avviare un nuovo ciclo conserverà
            automaticamente i dati del percorso attuale.
          </p>
        ) : (
          <div className="stack">
            {[...(state.cycleArchives ?? [])].reverse().map((cycle) => {
              const weights = [...cycle.weightEntries].sort((a, b) =>
                a.date.localeCompare(b.date),
              )
              const firstWeight = weights[0]
              const lastWeight = weights.at(-1)
              return (
                <details key={cycle.id} className="archive-item">
                  <summary>
                    <span className="archive-summary-main">
                      Inizio {formatItalianDate(cycle.profile.startDate)}
                    </span>
                    <span className="archive-summary-meta muted tiny">
                      Archiviato il {formatItalianDate(cycle.archivedAt)}
                    </span>
                  </summary>
                  <div className="archive-details">
                    <p>
                      <strong>Data di inizio:</strong>{' '}
                      {formatItalianDate(cycle.profile.startDate)}
                    </p>
                    <p>
                      <strong>Data di archiviazione:</strong>{' '}
                      {formatItalianDate(cycle.archivedAt)}
                    </p>
                    <p>
                      <strong>Peso iniziale:</strong> {cycle.profile.startWeightKg}{' '}
                      kg
                    </p>
                    <p>
                      <strong>Misurazioni peso:</strong> {weights.length}
                      {firstWeight && lastWeight
                        ? ` · prima ${firstWeight.weightKg} kg → ultima ${lastWeight.weightKg} kg`
                        : ' · nessuna misura'}
                    </p>
                    <p>
                      <strong>Misurazioni girovita:</strong>{' '}
                      {cycle.waistEntries.length}
                    </p>
                    <p>
                      <strong>Giornate registrate:</strong>{' '}
                      {cycle.dailyLogs.length}
                    </p>
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </section>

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
