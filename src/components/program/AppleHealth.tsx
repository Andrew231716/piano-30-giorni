import { ShortcutHealth } from './ShortcutHealth'
import { useHealthDays, NativeHealthControl } from './NativeHealth'
import { isPulzIPhone } from '../../lib/appleHealth/native'
import { useEffect, useRef, useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import type { HealthDay } from '../../lib/appleHealth/history'
import { formatItalianDateLong, todayIso } from '../../lib/dates'
import { saveState } from '../../lib/storage'

function duration(minutes: number | undefined) {
  return minutes == null ? null : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min'
}

function Measurements({ day }: { day: HealthDay }) {
  const values = [
    ['Sonno notturno', duration(day.nightMinutes)],
    ['Sonno nel giorno', duration(day.sleepMinutes)],
    ['Battito a riposo', day.restingBpm == null ? null : Math.round(day.restingBpm) + ' bpm'],
    ['Variabilità cardiaca', day.hrvMs == null ? null : Math.round(day.hrvMs) + ' ms'],
    ['Allenamenti', day.workouts],
    ['Minuti di allenamento',day.workoutMinutes],
    ['Minuti di esercizio',day.exerciseMinutes],
    ['Passi da esportazione (stima singola fonte)',day.steps],
    ['Energia attiva da esportazione (stima kcal)',day.activeKcal?.toFixed(0)],
    ['VO₂ max',day.vo2Max===undefined?null:day.vo2Max.toFixed(1)+' ml/kg/min'],
    ['Temperatura polso',day.wristTemperatureC===undefined?null:day.wristTemperatureC.toFixed(2)+' °C'],
    ['Sonno REM', duration(day.remMinutes)],
    ['Sonno leggero', duration(day.coreMinutes)],
    ['Sonno profondo', duration(day.deepMinutes)],
    ['Frequenza respiratoria', day.respiratoryRate == null ? null : day.respiratoryRate.toFixed(1) + ' resp/min'],
    ['Saturazione ossigeno', day.oxygenPercent == null ? null : day.oxygenPercent.toFixed(1) + '%'],
  ]
  return <>
    <dl className="pulz-measures">{values.map(([label, value]) => value != null && (
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
    ))}</dl>
    <p className="tiny muted">Fonti del giorno · {day.sources.join(', ')}</p>
  </>
}

export function HealthSummary() {
  const { state, setTab } = useAppState()
  const day = useHealthDays(state.healthHistory).find(row => row.date <= todayIso())
  return <section className="panel">
    <div className="wellness-title"><h2>Misure da Apple Salute</h2>
      <button type="button" className="journal-action" onClick={() => setTab(day ? 'progressi' : 'profilo')}>{day ? 'Storico' : isPulzIPhone ? 'Collega' : 'Importa dati'}</button>
    </div>
    {day ? <><p className="muted">{formatItalianDateLong(day.date)}</p><Measurements day={day} /></>
      : <p className="muted">{isPulzIPhone ? 'Collega Apple Salute dal profilo.' : 'Importa l’esportazione del tuo iPhone per vedere sonno, battito e allenamenti.'}</p>}
  </section>
}

export function HealthHistory() {
  const { state } = useAppState()
  const days = useHealthDays(state.healthHistory)
  const [date, setDate] = useState('')
  const day = days.find(d => d.date === date) ?? days[0]
  if (!day) return null
  return <section className="panel">
    <h2>Storico Apple Salute</h2>
    <div className="field"><label htmlFor="pulz-history">Giorno importato</label>
      <select id="pulz-history" value={day.date} onChange={event => setDate(event.target.value)}>
        {days.map(row => <option key={row.date} value={row.date}>{formatItalianDateLong(row.date)}</option>)}
      </select>
    </div>
    <Measurements day={day} />
    <p className="tiny muted">Il sonno notturno raggruppa gli intervalli dalle 18 del giorno prima alle 12 della data scelta. Il sonno nel giorno somma gli intervalli registrati come sonno nel giorno di calendario. Per battito a riposo e variabilità cardiaca viene mostrata l’ultima misura disponibile del giorno.</p>
  </section>
}

export function HealthImport() {
  const { state, applyImportedState } = useAppState()
  const worker = useRef<Worker | null>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<HealthDay[]>([])
  const [message, setMessage] = useState('')
  useEffect(() => () => worker.current?.terminate(), [])

  function cancel() {
    worker.current?.terminate()
    worker.current = null
    setBusy(false)
    setPreview([])
  }

  function read(file: File) {
    cancel()
    setMessage('')
    try {
      const task = new Worker(new URL('../../lib/appleHealth/import.worker.ts', import.meta.url), { type: 'module' })
      worker.current = task
      setBusy(true)
      task.onmessage = ({ data }: MessageEvent<{ days?: HealthDay[]; error?: string }>) => {
        cancel()
        setPreview(data.days ?? [])
        setMessage(data.error ?? '')
      }
      task.onerror = () => { cancel(); setMessage('Lettura interrotta. Riprova con il file XML estratto.') }
      task.postMessage(file)
    } catch { cancel(); setMessage('Impossibile avviare la lettura del file su questo dispositivo.') }
  }

  function confirm() {
    const byDate = new Map((state.healthHistory ?? []).map(day => [day.date, day]))
    for (const day of preview) {
      const existing = byDate.get(day.date)
      const defined = Object.fromEntries(Object.entries(day).filter(([,value])=>value!==undefined))
      byDate.set(day.date, { ...existing, ...defined, date:day.date, sources:[...new Set([...(existing?.sources??[]),...day.sources])] })
    }
    const next = { ...state, healthHistory: [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date)) }
    try {
      saveState(next)
      applyImportedState(next)
      setMessage('Importazione completata. Giorni disponibili nello storico: ' + byDate.size + '.')
      setPreview([])
    } catch { setMessage('Spazio insufficiente per salvare lo storico su questo dispositivo.') }
  }

  return <>{isPulzIPhone ? <NativeHealthControl /> : <ShortcutHealth />}<section className="panel">
    <h2>Importa da Apple Salute</h2>
    <p className="lede">Su iPhone apri Salute, tocca la foto del profilo e scegli «Esporta tutti i dati sanitari». Salva lo ZIP in File, poi selezionalo qui. Puoi scegliere anche il file XML estratto. La lettura avviene sul dispositivo.</p>
    {!isPulzIPhone && <p className="muted">Per aggiornare lo storico, importa una nuova esportazione. In alternativa puoi collegare Comandi Rapidi.</p>}
    <div className="field"><label htmlFor="apple-export">Esportazione Apple Salute</label>
      <input id="apple-export" type="file" accept=".zip,.xml" disabled={busy}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) read(file) }} />
    </div>
    {busy && <p role="status">Lettura in corso…</p>}
    {!!preview.length && <><p>{preview.length} giorni con misure, dal {formatItalianDateLong(preview[preview.length - 1].date)} al {formatItalianDateLong(preview[0].date)}.</p>
      <p className="tiny muted">Le date già importate vengono aggiornate con il riepilogo del nuovo file. Le altre date restano nello storico.</p>
      <button type="button" className="btn btn-primary" onClick={confirm}>Conferma importazione</button></>}
    {(busy || !!preview.length) && <button type="button" className="btn btn-ghost" onClick={cancel}>Annulla</button>}
    {message && <p role="status">{message}</p>}
  </section></>
}
