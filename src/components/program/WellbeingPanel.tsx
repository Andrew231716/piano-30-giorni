import { useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import {
  NOTE_MAX_LENGTH,
  parseWellbeingScoreInput,
  clampNote,
} from '../../lib/wellbeing'

type Props = {
  date: string
}

export function WellbeingPanel({ date }: Props) {
  const { state, setWellbeing, getLogForDate, upsertLog } = useAppState()
  const entry = state.program?.wellbeingByDate[date]
  const log = getLogForDate(date)
  const [energyError, setEnergyError] = useState<string | null>(null)
  const [sleepError, setSleepError] = useState<string | null>(null)

  return (
    <section className="panel fade-in">
      <h2>Benessere</h2>
      <p className="lede">Segna come ti senti, senza giudizi.</p>
      <div className="field">
        <label htmlFor="energy">Energia percepita (1–5)</label>
        <input
          id="energy"
          type="number"
          inputMode="numeric"
          min={1}
          max={5}
          step={1}
          value={entry?.energy ?? ''}
          onChange={(e) => {
            const parsed = parseWellbeingScoreInput(e.target.value)
            if (!parsed.ok) {
              setEnergyError(parsed.error)
              return
            }
            setEnergyError(null)
            setWellbeing(date, { energy: parsed.value })
          }}
        />
        {energyError && <span className="error">{energyError}</span>}
      </div>
      <div className="field">
        <label htmlFor="sleep">Qualità del sonno (1–5)</label>
        <input
          id="sleep"
          type="number"
          inputMode="numeric"
          min={1}
          max={5}
          step={1}
          value={entry?.sleep ?? ''}
          onChange={(e) => {
            const parsed = parseWellbeingScoreInput(e.target.value)
            if (!parsed.ok) {
              setSleepError(parsed.error)
              return
            }
            setSleepError(null)
            setWellbeing(date, { sleep: parsed.value })
          }}
        />
        {sleepError && <span className="error">{sleepError}</span>}
      </div>
      <div className="field">
        <label htmlFor="notes">Note del giorno</label>
        <textarea
          id="notes"
          maxLength={NOTE_MAX_LENGTH}
          value={log.notes ?? ''}
          onChange={(e) =>
            upsertLog(date, { notes: clampNote(e.target.value) })
          }
          placeholder="Cosa ha funzionato oggi?"
        />
        <p className="muted tiny">Massimo {NOTE_MAX_LENGTH} caratteri.</p>
      </div>
    </section>
  )
}
