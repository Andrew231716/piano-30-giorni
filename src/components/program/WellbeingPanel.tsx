import { useAppState } from '../../context/AppStateContext'

type Props = {
  date: string
}

export function WellbeingPanel({ date }: Props) {
  const { state, setWellbeing, getLogForDate, upsertLog } = useAppState()
  const entry = state.program?.wellbeingByDate[date]
  const log = getLogForDate(date)

  return (
    <section className="panel fade-in">
      <h2>Benessere</h2>
      <p className="lede">Segna come ti senti, senza giudizi.</p>
      <div className="field">
        <label htmlFor="energy">Energia percepita (1–5)</label>
        <input
          id="energy"
          type="number"
          min={1}
          max={5}
          value={entry?.energy ?? ''}
          onChange={(e) => {
            const v = e.target.value ? Number(e.target.value) : undefined
            setWellbeing(date, { energy: v })
          }}
        />
      </div>
      <div className="field">
        <label htmlFor="sleep">Qualità del sonno (1–5)</label>
        <input
          id="sleep"
          type="number"
          min={1}
          max={5}
          value={entry?.sleep ?? ''}
          onChange={(e) => {
            const v = e.target.value ? Number(e.target.value) : undefined
            setWellbeing(date, { sleep: v })
          }}
        />
      </div>
      <div className="field">
        <label htmlFor="notes">Note del giorno</label>
        <textarea
          id="notes"
          value={log.notes ?? ''}
          onChange={(e) => upsertLog(date, { notes: e.target.value })}
          placeholder="Cosa ha funzionato oggi?"
        />
      </div>
    </section>
  )
}