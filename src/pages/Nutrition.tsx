import { GymFoodDaily } from '../components/program/GymFoodNative'
import { GymFoodRecipes } from '../components/program/GymFood'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { DayMealsPanel } from '../components/program/DayMealsPanel'
import { FoodLibraryPanel } from '../components/program/FoodLibraryPanel'
import { RecipeLibraryPanel } from '../components/program/RecipeLibraryPanel'
import { CircularIndicator } from '../components/ui/CircularIndicator'
import { SectionHeader } from '../components/ui/SectionHeader'
import { useAppState } from '../context/AppStateContext'
import { createMealLookup, resolveMealById } from '../content/mealCatalog'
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

const TAB_DEFS = [
  {
    label: 'Programma 30 giorni',
    id: 'nutrition-tab-programma',
    panelId: 'nutrition-panel-programma',
  },
  {
    label: 'Alimenti',
    id: 'nutrition-tab-alimenti',
    panelId: 'nutrition-panel-alimenti',
  },
  {
    label: 'Ricette',
    id: 'nutrition-tab-ricette',
    panelId: 'nutrition-panel-ricette',
  },
  {
    label: 'Target',
    id: 'nutrition-tab-target',
    panelId: 'nutrition-panel-target',
  },
  {
    label: 'Weekend e dolci',
    id: 'nutrition-tab-weekend',
    panelId: 'nutrition-panel-weekend',
  },
  {
    label: 'Spesa',
    id: 'nutrition-tab-spesa',
    panelId: 'nutrition-panel-spesa',
  },
] as const

type NutritionTab = (typeof TAB_DEFS)[number]['label']

function tabDef(label: NutritionTab) {
  return TAB_DEFS.find((t) => t.label === label)!
}

export function Nutrition() {
  const { state, updateProfile } = useAppState()
  const [tab, setTab] = useState<NutritionTab>('Programma 30 giorni')
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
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
  const mealLookup = useMemo(
    () => createMealLookup(state.userRecipeLibrary),
    [state.userRecipeLibrary],
  )
  const totals = dayMacroTotals(
    browseDay,
    state.program?.mealOverridesByDate[browseDate],
    mealLookup,
  )
  const bmr = calcBmr(
    profile.startWeightKg,
    profile.heightCm,
    profile.age,
    profile.sexForFormula,
  )
  const tdee = calcSedentaryTdee(bmr)

  function selectTab(index: number, focus = false) {
    const next = TAB_DEFS[index]
    if (!next) return
    setTab(next.label)
    if (focus) {
      tabRefs.current[index]?.focus()
    }
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % TAB_DEFS.length
        break
      case 'ArrowLeft':
        nextIndex = (index - 1 + TAB_DEFS.length) % TAB_DEFS.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = TAB_DEFS.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    selectTab(nextIndex, true)
  }

  return (
    <div className="stack">
      <header className="pw-card pw-rise">
        <SectionHeader
          title="Alimentazione"
          eyebrow="PULZ"
          as="h1"
        />
        <p className="lede">
          30 giornate diverse, ricette semplici e sostituzioni salvate sul
          dispositivo. {COPY.calorieTarget}
        </p>
      </header>

      <section className="panel"><h2>Diario libero PULZ</h2><GymFoodDaily /></section>
      <div
        className="pw-section-tabs"
        role="tablist"
        aria-label="Sezioni alimentazione"
        aria-orientation="horizontal"
      >
        {TAB_DEFS.map((t, index) => {
          const selected = tab === t.label
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={t.id}
              aria-controls={t.panelId}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className={`pw-section-tab${selected ? ' is-active' : ''}`}
              ref={(el) => {
                tabRefs.current[index] = el
              }}
              onClick={() => selectTab(index)}
              onKeyDown={(e) => onTabKeyDown(e, index)}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      {tab === 'Programma 30 giorni' && (
        <div
          role="tabpanel"
          id={TAB_DEFS[0].panelId}
          aria-labelledby={TAB_DEFS[0].id}
          className="stack"
        >
          <section className="pw-card fade-in">
            <div className="pw-nutrition-hero">
              <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                <SectionHeader
                  title={`Giorno ${browseDay} di 30`}
                  eyebrow="Programma"
                  meta={plan?.title}
                />
                <p className="muted tiny">
                  Menu pianificato: {totals.kcal} kcal · P {totals.proteinG}g · C{' '}
                  {totals.carbsG}g · G {totals.fatG}g
                </p>
              </div>
              <CircularIndicator
                value={browseDay}
                max={30}
                label={`${browseDay}/30`}
                size={76}
              />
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
            <section className="pw-card fade-in">
              <SectionHeader title="Anteprima pasti" eyebrow="Menu base" />
              <ul className="list-plain">
                {MEAL_SLOTS.map((slot) => {
                  const id = plan.meals[slot]
                  if (!id) return null
                  const meal = resolveMealById(id, state.userRecipeLibrary)
                  if (!meal) return null
                  return (
                    <li key={slot}>
                      <strong>{MEAL_SLOT_LABELS[slot]}</strong>: {meal.name}
                    </li>
                  )
                })}
              </ul>
              <p className="muted tiny" style={{ marginTop: 8 }}>
                Anteprima del menu built-in. Le sostituzioni personali appaiono
                sopra nei pasti del giorno.
              </p>
            </section>
          )}
        </div>
      )}

      {tab === 'Alimenti' && (
        <div
          role="tabpanel"
          id={tabDef('Alimenti').panelId}
          aria-labelledby={tabDef('Alimenti').id}
        >
          <FoodLibraryPanel />
        </div>
      )}

      {tab === 'Ricette' && (
        <div
          role="tabpanel"
          id={tabDef('Ricette').panelId}
          aria-labelledby={tabDef('Ricette').id}
        >
          <GymFoodRecipes />
          <RecipeLibraryPanel />
        </div>
      )}

      {tab === 'Target' && (
        <section
          className="panel fade-in"
          role="tabpanel"
          id={tabDef('Target').panelId}
          aria-labelledby={tabDef('Target').id}
        >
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
        <section
          className="panel fade-in"
          role="tabpanel"
          id={tabDef('Weekend e dolci').panelId}
          aria-labelledby={tabDef('Weekend e dolci').id}
        >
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
        <section
          className="panel fade-in"
          role="tabpanel"
          id={tabDef('Spesa').panelId}
          aria-labelledby={tabDef('Spesa').id}
        >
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
