import { useId } from 'react'
import { getProgramDay } from '../../lib/calculations'
import { useAppState } from '../../context/AppStateContext'
import { NOTE_MAX_LENGTH, SCORE_KEYS, WELLBEING_METRICS, nightDuration, wellbeingHistory } from '../../lib/wellbeing'

export function WellbeingPanel({ date }: { date: string }) {
  const { state, setWellbeing, getLogForDate, upsertLog } = useAppState()
  const entry = wellbeingHistory(state)[date]
  const notesId=useId()
  const duration = nightDuration(entry)
  const inCycle = getProgramDay(state.profile.startDate, date).kind === 'active'
  const note = inCycle ? getLogForDate(date).notes : entry?.notes

  return (
    <div className="journal-fields">
      <p className="muted">Come ti sei sentito? Scegli da 1 (minimo) a 5 (massimo). Tocca di nuovo un valore per cancellarlo.</p>
      {SCORE_KEYS.map(key => (
        <fieldset className="journal-scale" key={key}>
          <legend>{WELLBEING_METRICS[key]}</legend>
          <div>
            {[1, 2, 3, 4, 5].map(score => (
              <button type="button" key={score} aria-pressed={entry?.[key] === score}
                onClick={() => setWellbeing(date, { [key]: entry?.[key] === score ? undefined : score })}>
                {score}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className="journal-scale">
        <legend>Notte appena trascorsa</legend>
        <section className="night-times">
          {([['bedtime', 'A letto'], ['wakeTime', 'Risveglio']] as const).map(([key, label]) => (
            <label key={key}>{label}
              <input type="time" value={entry?.[key] ?? ''}
                onChange={event => setWellbeing(date, { [key]: event.target.value || undefined })} />
            </label>
          ))}
        </section>
        {duration && <p className="tiny muted">Tempo a letto · {duration}</p>}
      </fieldset>
      <div className="field">
        <label htmlFor={notesId}>Note del giorno</label>
        <textarea id={notesId} maxLength={NOTE_MAX_LENGTH} value={note ?? ''}
          onChange={event => {
            const notes = event.target.value
            if (inCycle) upsertLog(date, { notes })
            else setWellbeing(date, { notes })
          }}
          placeholder="Cosa ricordi di questa giornata?" />
      </div>
      <p className="muted tiny">Le modifiche si salvano sul dispositivo.</p>
    </div>
  )
}
