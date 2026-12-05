import { useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { todayIso, formatItalianDate } from '../../lib/dates'
import { validGymLog, type GymSet } from '../../lib/gymLog'
import { saveState } from '../../lib/storage'

export function GymLog() {
  const { state, applyImportedState } = useAppState()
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
    } catch { setMessage('Salvataggio non riuscito. Controlla lo spazio disponibile.') }
  }

  return <section className="panel">
    <h2>Registro macchine</h2>
    <p className="lede">Annota ogni serie eseguita e ritrova i carichi dell’ultima seduta.</p>
    <form onSubmit={event => {
      event.preventDefault()
      const row = { id: crypto.randomUUID(), date, machine: history[0]?.machine ?? machine.trim(), kg: Number(kg), reps: Number(reps) }
      if (!kg.trim() || !validGymLog([row]) || date > todayIso()) { setMessage('Verifica data, macchina, carico e ripetizioni.'); return }
      persist([...sets, row], 'Serie registrata.')
    }}>
      <div className="field"><label htmlFor="gym-machine">Macchina</label>
        <input id="gym-machine" list="gym-machines" required maxLength={100} value={machine}
          placeholder="Es. Pressa" onChange={event => { setMachine(event.target.value); setMessage('') }} />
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
