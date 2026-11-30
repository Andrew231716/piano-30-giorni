import type { MacroTotals } from '../../content/programTypes'
import { ProgressBar } from '../ui/ProgressBar'
import { SectionHeader } from '../ui/SectionHeader'

type Props = {
  planned: MacroTotals
  completed: MacroTotals
  mealsDone: number
  mealsTotal: number
  dayTitle?: string
}

function MacroStat({ label, planned, done }: { label: string; planned: number; done: number }) {
  return (
    <div className="pw-macro-stat">
      <span className="pw-macro-stat__label">{label}</span>
      <strong className="pw-macro-stat__planned">{planned}</strong>
      <span className="pw-macro-stat__done muted tiny">
        da pasti fatti: {done}
      </span>
    </div>
  )
}

/** Riepilogo nutrizionale: distingue piano del giorno vs pasti già completati. */
export function DailyNutritionSummary({
  planned,
  completed,
  mealsDone,
  mealsTotal,
  dayTitle,
}: Props) {
  return (
    <section className="pw-card pw-nutrition-summary" aria-labelledby="nutrition-day-summary">
      <SectionHeader
        title="Riepilogo del giorno"
        eyebrow="Alimentazione"
        meta={dayTitle}
        as="h2"
      />
      <p id="nutrition-day-summary" className="muted tiny" style={{ marginBottom: 12 }}>
        Valori pianificati dal menu del giorno. I totali “da pasti fatti” includono
        solo i pasti segnati come completati.
      </p>

      <div className="pw-macro-grid">
        <MacroStat label="kcal pianificate" planned={planned.kcal} done={completed.kcal} />
        <MacroStat label="Proteine (g)" planned={planned.proteinG} done={completed.proteinG} />
        <MacroStat label="Carboidrati (g)" planned={planned.carbsG} done={completed.carbsG} />
        <MacroStat label="Grassi (g)" planned={planned.fatG} done={completed.fatG} />
      </div>

      {mealsTotal > 0 ? (
        <div style={{ marginTop: 14 }}>
          <ProgressBar
            value={mealsDone}
            max={mealsTotal}
            label="Pasti completati"
            valueLabel={`${mealsDone}/${mealsTotal}`}
          />
        </div>
      ) : null}
    </section>
  )
}
