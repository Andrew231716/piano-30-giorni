import { useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { formatItalianDate } from '../../lib/dates'
import { mergeGymFood, readGymFoodBackup } from '../../lib/gymFoodImport'
import { saveState } from '../../lib/storage'
import { gymFoodMeals } from '../../content/gymFoodMeals'
import { GymFoodPlanner, GymFoodCoach, GymFoodDaily } from './GymFoodNative'

const legacy = 'https://addome-piatto.vercel.app'
export function GymFoodHub() {
  const { setTab } = useAppState()
  return <section className="panel">
    <h2>Gym &amp; Food · PULZ</h2>
    <p className="muted">Planner, diario e allenamento sono ora disponibili direttamente in PULZ.</p>
    <div className="btn-row">
      <button type="button" className="btn btn-ghost" onClick={() => setTab('allenamento')}>Allenamento e registro</button>
      <button type="button" className="btn btn-ghost" onClick={() => setTab('alimentazione')}>Alimentazione</button>
    </div>
    <GymFoodDaily />
    <GymFoodPlanner />
    <GymFoodCoach />
  </section>
}

export function GymFoodRecipes() {
  return <section className="panel"><h2>Ricette Gym &amp; Food</h2>
    {gymFoodMeals.map(m => <details key={m.id}><summary>{m.name} · {m.prepMinutes} min</summary>
      <p>{m.macros.kcal} kcal · proteine {m.macros.proteinG} g · carboidrati {m.macros.carbsG} g · grassi {m.macros.fatG} g</p>
      <ul>{m.ingredients.map(i => <li key={i.name}>{i.name} · {i.amount}</li>)}</ul><p>{m.steps.join(' ')}</p>
    </details>)}</section>
}

export function GymFoodImport() {
  const { state, applyImportedState } = useAppState()
  const [preview, setPreview] = useState<ReturnType<typeof readGymFoodBackup>>()
  const [message, setMessage] = useState('')
  const [reading, setReading] = useState(false)
  const next = preview ? mergeGymFood(state, preview) : null
  return <section className="panel"><h2>Importa da Gym &amp; Food</h2>
    <p>Nel <a href={legacy + '/profilo'} target="_blank" rel="noreferrer">Profilo di Gym &amp; Food</a> scegli «Esporta backup». Qui puoi aggiungere misure, serie e diario giornaliero. Le voci già presenti in PULZ hanno la precedenza.</p>
    <label className="field">Backup Gym &amp; Food (.json)<input type="file" aria-label="Backup Gym & Food JSON" accept=".json,application/json" disabled={reading} onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (!file) return
      setReading(true); setPreview(undefined); setMessage('')
      try { setPreview(readGymFoodBackup(await file.text())) }
      catch { setMessage('File non riconosciuto. Scegli il JSON esportato dal Profilo di Gym & Food.') }
      finally { setReading(false) }
    }} /></label>
    {preview && next && <><p>Da aggiungere: {next.weightEntries.length - state.weightEntries.length} pesate, {next.waistEntries.length - state.waistEntries.length} misure girovita, {next.gymLog.length - (state.gymLog?.length ?? 0)} serie, {next.gymFoodDiary.length - (state.gymFoodDiary?.length ?? 0)} giorni di diario. Righe non valide: {preview.skipped}.</p>
      <div className="btn-row"><button type="button" className="btn btn-primary" onClick={() => {
        try { saveState(next); applyImportedState(next); setPreview(undefined); setMessage('Importazione completata.') }
        catch { setMessage('Salvataggio non riuscito. Verifica lo spazio disponibile.') }
      }}>Conferma importazione Gym &amp; Food</button>
      <button type="button" className="btn btn-ghost" onClick={() => setPreview(undefined)}>Annulla</button></div></>}
    {message && <p role="status">{message}</p>}
  </section>
}

export function GymFoodHistory() {
  const { state } = useAppState()
  const [date, setDate] = useState('')
  const days = state.gymFoodDiary ?? []
  const day = days.find(d => d.date === date) ?? days[0]
  if (!day) return null
  return <section className="panel"><h2>Diario Gym &amp; Food</h2>
    <label className="field">Giorno del diario<select value={day.date} onChange={e => setDate(e.target.value)}>
      {days.map(d => <option key={d.date} value={d.date}>{formatItalianDate(d.date)}</option>)}</select></label>
    <p>{day.steps} passi · {day.water} bicchieri d’acqua · {day.workoutDone ? 'Allenamento completato' : 'Allenamento non registrato'}</p>
    <ul>{day.meals.map((m,i) => <li key={i}>{m.slot} · {m.name} · {m.calories} kcal · {m.checked ? 'consumato' : 'previsto'}</li>)}</ul>
  </section>
}
