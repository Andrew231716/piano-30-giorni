import { useEffect, useState, type FormEvent } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { todayIso, formatItalianDate } from '../../lib/dates'
import { validGymLog, type GymSet } from '../../lib/gymLog'
import { saveState } from '../../lib/storage'

import { plans, type GymDay } from '../../content/gymFoodTraining'

export function GymLog() {
  const { state, applyImportedState } = useAppState()
  const [plan, setPlan] = useState<GymDay>(() => state.gymFoodDiary?.find(d => d.date === todayIso())?.activity?.plan ?? 'A')
  const [restSeconds, setRestSeconds] = useState(0)
  const [restEnd, setRestEnd] = useState(0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!restEnd) return
    const id = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= restEnd) setRestEnd(0)
    }, 250)
    return () => clearInterval(id)
  }, [restEnd])
  const [machine, setMachine] = useState('')
  const [date, setDate] = useState(todayIso())
  const [kg, setKg] = useState('')
  const [reps, setReps] = useState('')
  const [message, setMessage] = useState('')
  const sets = state.gymLog ?? []
  const key = machine.trim().toLocaleLowerCase('it')
  const history = sets.filter(row => row.machine.toLocaleLowerCase('it') === key)
  const onDate = history.filter(row => row.date === date)
  const previous = history.filter(row => row.date < date).map(row => row.date).sort().at(-1)
  const names = Array.from(new Set(sets.map(row => row.machine)))
  const persist = (gymLog: GymSet[], feedback: string) => {
    const next = { ...state, gymLog }
    try {
      saveState(next)
      applyImportedState(next)
      setMessage(feedback)
      return true
    } catch { setMessage('Salvataggio non riuscito. Controlla lo spazio disponibile.'); return false }
  }

  function registerSet(event: FormEvent) {
      event.preventDefault()
      const row = { id: crypto.randomUUID(), date, machine: history[0]?.machine ?? machine.trim(), kg: Number(kg), reps: Number(reps) }
      if (!kg.trim() || !validGymLog([row]) || date > todayIso()) { setMessage('Verifica data, macchina, carico e ripetizioni.'); return }
      if (persist([...sets, row], 'Serie registrata.') && restSeconds && date === todayIso()) {
        const start = Date.now()
        setNow(start); setRestEnd(start + restSeconds * 1000)
      }
  }

  return <section className="panel">
    <h2>Registro macchine</h2>
    <p className="lede">Annota ogni serie eseguita e ritrova i carichi dell’ultima seduta.</p>
    {state.profile.health?.clinicianClearedActivity === true && <details><summary>Schede macchine Gym &amp; Food</summary>
      <div className="btn-row" aria-label="Scheda macchine">{(['A','B','C'] as const).map(letter =>
        <button key={letter} type="button" className="btn btn-ghost" aria-pressed={plan === letter} onClick={() => setPlan(letter)}>Scheda {letter}</button>
      )}</div>
      <ul>{plans[plan].map(ex => <li key={ex.machine}>
        <strong>{ex.machine}</strong> · {ex.reps} rip. · recupero {ex.rest} s
        <div className="btn-row">{[ex.machine, ex.alternative].map(name =>
          <button key={name} type="button" className="btn btn-ghost" onClick={() => {
            setMachine(name); setRestSeconds(ex.rest); setMessage('')
          }}>{name}</button>
        )}</div>
      </li>)}</ul>
    </details>}
    <form onSubmit={registerSet}>
      <div className="field"><label htmlFor="gym-machine">Macchina</label>
        <input id="gym-machine" list="gym-machines" required maxLength={100} value={machine}
          placeholder="Es. Pressa" onChange={event => { setMachine(event.target.value); setRestSeconds(0); setMessage('') }} />
        <datalist id="gym-machines">{names.map(name => <option key={name}>{name}</option>)}</datalist>
      </div>
      <div className="field"><label htmlFor="gym-date">Data della seduta</label>
        <input id="gym-date" type="date" required max={todayIso()} value={date} onChange={event => setDate(event.target.value)} />
      </div>
      {previous && <p>Ultima seduta · {formatItalianDate(previous)} · {history.filter(row => row.date === previous).map(row => row.kg + ' kg × ' + row.reps).join(' · ')}</p>}
      <div className="night-times">
        <label>Carico (kg)<input type="number" inputMode="decimal" min="0" step="any" required value={kg} onChange={e => setKg(e.target.value)} /></label>
        <label>Ripetizioni eseguite<input type="number" inputMode="numeric" min="1" step="1" required value={reps} onChange={e => setReps(e.target.value)} /></label>
      </div>
      <button type="submit" className="btn btn-primary" style={{marginTop:12}}>Registra serie</button>
    </form>
    {restEnd > 0 && <p><span role="timer">Recupero · {Math.max(0, Math.ceil((restEnd-now)/1000))} s</span>{' '}
      <button type="button" className="btn btn-ghost" onClick={() => setRestEnd(0)}>Salta recupero</button></p>}
    {message && <p role="status">{message}</p>}
    {!!onDate.length && <ol>{onDate.map(row => <li key={row.id}>{row.kg} kg × {row.reps}{' '}
      <button type="button" className="btn btn-ghost" onClick={() => persist(sets.filter(set => set.id !== row.id), 'Serie rimossa.')}>Rimuovi</button>
    </li>)}</ol>}
    {!!sets.length && <details><summary>Storico delle serie</summary><ul>
      {[...sets].reverse().sort((a,b) => b.date.localeCompare(a.date)).map(row => <li key={row.id}>
        {formatItalianDate(row.date)} · {row.machine} · {row.kg} kg × {row.reps}
      </li>)}
    </ul></details>}
  </section>
}
