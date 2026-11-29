import { useState } from 'react'
import { DayMealsPanel } from '../components/program/DayMealsPanel'
import { useAppState } from '../context/AppStateContext'
import { MEAL_BY_ID } from '../content/mealLibrary'
import { MEAL_PLAN_30, getMealPlanDay } from '../content/mealPlan30'
import { dayMacroTotals } from '../content/programNutrition'
import { MEAL_SLOTS, MEAL_SLOT_LABELS } from '../content/programTypes'
import {
  calcBmr,
  calcSedentaryTdee,
  getProgramDay,
} from '../lib/calculations'
import { COPY, SHOPPING_LIST } from '../lib/content'
import { addDays, todayIso } from '../lib/dates'

const TABS = ['Programma 30 giorni', 'Target', 'Weekend e dolci', 'Spesa'] as const

export function Nutrition() {
  const { state, updateProfile } = useAppState()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Programma 30 giorni')
  const { profile } = state
  const today = todayIso()
  const program = getProgramDay(profile.startDate, today)
  const currentDay =
    program.kind === 'active'
      ? program.dayNumber
      : program.kind === 'after'
        ? 30
        : 1
  const [browseDay, setBrowseDay] = useState(currentDay)
  const browseDate =
    program.kind === 'before'
      ? today
      : addDays(profile.startDate, browseDay - 1)
  const plan = getMealPlanDay(browseDay)
  const totals = dayMacroTotals(
    browseDay,
    state.program?.mealOverridesByDate[browseDate],
  )
  const bmr = calcBmr(
    profile.startWeightKg,
    profile.heightCm,
    profile.age,
    profile.sexForFormula,
  )
  const tdee = calcSedentaryTdee(bmr)

  return (
    <div className="stack">
      <header className="panel">
        <h1 style={{ fontSize: '1.7rem' }}>Alimentazione</h1>
        <p className="lede">
          30 giornate diverse, ricette semplici e sostituzioni salvate sul
          dispositivo. {COPY.calorieTarget}
        </p>
      </header>

      <div className="tabs-inline" role="tablist" aria-label="Sezioni alimentazione">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? 'active' : ''}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Programma 30 giorni' && (
        <>
          <section className="panel fade-in">
            <div className="section-title">
              <h2>Giorno {browseDay} di 30</h2>
              <span className="muted tiny">{plan?.title}</span>
            </div>
            <div className="nutrition-day-nav">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={browseDay <= 1}
                onClick={() => setBrowseDay((d) => Math.max(1, d - 1))}
              >
                Giorno precedente
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={browseDay >= 30}
                onClick={() => setBrowseDay((d) => Math.min(30, d + 1))}
              >
                Giorno successivo
              </button>
            </div>
            <label className="field" htmlFor="day-select">
              Vai al giorno
              <input
                id="day-select"
                type="number"
                min={1}
                max={30}
                value={browseDay}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isFinite(n)) {
                    setBrowseDay(Math.min(30, Math.max(1, Math.round(n))))
                  }
                }}
              />
            </label>
            <p className="muted tiny">
              Totale stimato: {totals.kcal} kcal · P {totals.proteinG}g · C{' '}
              {totals.carbsG}g · G {totals.fatG}g
            </p>
            <div
              className="day-picker-grid"
              role="group"
              aria-label="Seleziona il giorno del programma"
            >
              {MEAL_PLAN_30.map((d) => (
                <button
                  key={d.dayNumber}
                  type="button"
                  className={`day-picker-cell${browseDay === d.dayNumber ? ' active' : ''}`}
                  onClick={() => setBrowseDay(d.dayNumber)}
                  aria-label={`Giorno ${d.dayNumber}`}
                  aria-current={browseDay === d.dayNumber ? 'true' : undefined}
                >
                  {d.dayNumber}
                </button>
              ))}
            </div>
          </section>

          <DayMealsPanel date={browseDate} dayNumber={browseDay} />

          {plan && (
            <section className="panel fade-in">
              <h2>Anteprima pasti</h2>
              <ul className="list-plain">
                {MEAL_SLOTS.map((slot) => {
                  const id = plan.meals[slot]
                  if (!id) return null
                  const meal = MEAL_BY_ID[id]
                  if (!meal) return null
                  return (
                    <li key={slot}>
                      <strong>{MEAL_SLOT_LABELS[slot]}</strong>: {meal.name}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {tab === 'Target' && (
        <section className="panel fade-in">
          <h2>Target giornaliero stimato</h2>
          <div className="metric-row" style={{ marginBottom: 14 }}>
            <div className="metric">
              <div className="label">BMR indicativo</div>
              <div className="value">{bmr != null ? `${bmr}` : '—'}</div>
              <p className="tiny muted">kcal/die (Mifflin-St Jeor)</p>
            </div>
            <div className="metric">
              <div className="label">TDEE sedentario</div>
              <div className="value">{tdee != null ? `${tdee}` : '—'}</div>
              <p className="tiny muted">stima orientativa</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="kcal">Target calorico (kcal)</label>
            <input
              id="kcal"
              type="number"
              value={profile.calorieTargetKcal}
              onChange={(e) =>
                updateProfile({ calorieTargetKcal: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="p">Proteine (g)</label>
            <input
              id="p"
              type="number"
              value={profile.proteinTargetG}
              onChange={(e) =>
                updateProfile({ proteinTargetG: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="c">Carboidrati (g)</label>
            <input
              id="c"
              type="number"
              value={profile.carbsTargetG}
              onChange={(e) =>
                updateProfile({ carbsTargetG: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="f">Grassi (g)</label>
            <input
              id="f"
              type="number"
              value={profile.fatTargetG}
              onChange={(e) =>
                updateProfile({ fatTargetG: Number(e.target.value) })
              }
            />
          </div>
          <p className="muted tiny">
            Totale matematico circa{' '}
            {profile.proteinTargetG * 4 +
              profile.carbsTargetG * 4 +
              profile.fatTargetG * 9}{' '}
            kcal. Non sono obblighi medici.
          </p>
          <div className="banner" style={{ marginTop: 12 }}>
            In caso di fame intensa, debolezza, capogiri o malessere, interrompi la
            restrizione e rivolgiti a un professionista. Non saltare pasti per
            compensare.
          </div>
        </section>
      )}

      {tab === 'Weekend e dolci' && (
        <section className="panel fade-in">
          <h2>Weekend e dolci</h2>
          <p className="lede">{COPY.mealsOut}</p>
          <p style={{ marginBottom: 12 }}>{COPY.sweets}</p>
          <div className="field">
            <label htmlFor="weekend">Pasti fuori previsti nel weekend</label>
            <input
              id="weekend"
              type="number"
              min={0}
              max={10}
              value={profile.weekendMealsOut}
              onChange={(e) =>
                updateProfile({ weekendMealsOut: Number(e.target.value) })
              }
            />
          </div>
          <label className="check-item" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={profile.sweetsPreference}
              onChange={(e) =>
                updateProfile({ sweetsPreference: e.target.checked })
              }
              style={{ width: 18, height: 18, marginTop: 2 }}
            />
            <span>Mi piace includere dolci nel piano in modo consapevole</span>
          </label>
        </section>
      )}

      {tab === 'Spesa' && (
        <section className="panel fade-in">
          <h2>Lista della spesa</h2>
          <p className="lede">Suggerimenti facoltativi per la settimana.</p>
          <ul className="list-plain">
            {SHOPPING_LIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
