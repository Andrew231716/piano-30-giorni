import { useMemo, useState } from 'react'
import { BatteryCharging, BookOpen, Leaf, Moon, PenLine } from 'lucide-react'
import { useAppState } from '../../context/AppStateContext'
import { addDays, formatItalianDate } from '../../lib/dates'
import { WELLBEING_METRICS, journalInsight, nightDuration, SCORE_KEYS, type WellbeingMetric } from '../../lib/wellbeing'
import { Modal } from '../Modal'
import { WellbeingPanel } from './WellbeingPanel'

const highlights = [
  { key: 'sleep', icon: Moon, label: 'Sonno' },
  { key: 'recovery', icon: Leaf, label: 'Recupero' },
  { key: 'energy', icon: BatteryCharging, label: 'Energia' },
] as const

export function WellbeingOverview({ date }: { date: string }) {
  const { state, setTab } = useAppState()
  const [editing, setEditing] = useState(false)
  const entry = state.program?.wellbeingByDate[date]
  return (
    <section className="panel wellness-overview">
      <div className="wellness-title">
        <h2>Il tuo benessere</h2>
        <button type="button" className="journal-action" onClick={() => setEditing(true)}>
          <PenLine size={16} aria-hidden="true" /> Diario
        </button>
      </div>
      <div className="wellness-readings">
        {highlights.map(({ key, icon: Icon, label }) => (
          <button type="button" key={key} className={'reading reading-' + key}
            onClick={() => setEditing(true)} aria-label={'Registra ' + label.toLowerCase()}>
            <Icon size={20} aria-hidden="true" />
            <strong>{entry?.[key] ?? '—'} <small>/ 5</small></strong>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <p className="muted tiny">Valutazioni personali di oggi{nightDuration(entry) && ` · Tempo a letto: ${nightDuration(entry)}`}</p>
      <div className="journal-insight">
        <p>{journalInsight(date, state.program?.wellbeingByDate ?? {})}</p>
        <button type="button" className="journal-action" onClick={() => setTab('progressi')}>Vedi andamento</button>
      </div>
      <Modal open={editing} title="Diario del giorno" onClose={() => setEditing(false)}>
        <WellbeingPanel date={date} />
      </Modal>
    </section>
  )
}

export function WellbeingTrends({ date }: { date: string }) {
  const { state } = useAppState()
  const [metric, setMetric] = useState<WellbeingMetric>('energy')
  const [days, setDays] = useState(7)
  const entries = useMemo(() => Object.assign({}, ...state.cycleArchives.map(cycle => cycle.program?.wellbeingByDate ?? {}), state.program?.wellbeingByDate) as typeof state.program.wellbeingByDate, [state.cycleArchives, state.program])
  const points = Array.from({ length: days }, (_, i) => {
    const day = addDays(date, i + 1 - days)
    return { day, score: entries[day]?.[metric] }
  })
  const values = points.flatMap(point => point.score ?? [])
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
  return (
    <section className="panel wellness-trends">
      <div className="wellness-title">
        <h2>Andamento del benessere</h2>
        <BookOpen size={22} aria-hidden="true" />
      </div>
      <div className="trend-controls">
        <select aria-label="Indicatore di benessere" value={metric}
          onChange={event => setMetric(event.target.value as WellbeingMetric)}>
          {SCORE_KEYS.map(key => <option key={key} value={key}>{WELLBEING_METRICS[key]}</option>)}
        </select>
        <div role="group" aria-label="Periodo">
          {[7, 30].map(n => <button key={n} type="button" aria-pressed={days === n}
            onClick={() => setDays(n)}>{n} giorni</button>)}
        </div>
      </div>
      {mean === null ? (
        <p className="trend-empty">Nessun valore di {WELLBEING_METRICS[metric].toLowerCase()} negli ultimi {days} giorni. Puoi registrarlo nel diario.</p>
      ) : (
        <>
          <p><strong className="trend-average">{mean.toLocaleString('it-IT', { maximumFractionDigits: 1 })}/5</strong> di media su {values.length} {values.length === 1 ? 'giorno' : 'giorni'}</p>
          <div className="trend-bars" aria-hidden="true">
            {points.map(({ day, score }) => <div key={day}>
              {score !== undefined && <span style={{ height: score * 20 + '%' }} />}
            </div>)}
          </div>
          <p className="trend-axis"><span>{formatItalianDate(points[0].day)}</span><span>{formatItalianDate(date)}</span></p>
          <details className="trend-records">
            <summary>Valori registrati</summary>
            <ul>{points.filter(p => p.score !== undefined).reverse().map(({ day, score }) =>
              <li key={day}><span>{formatItalianDate(day)}</span><strong>{score}/5</strong></li>)}</ul>
          </details>
        </>
      )}
    </section>
  )
}
