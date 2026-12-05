import { GymFoodDaily } from '../components/program/GymFoodNative'
import { GymFoodRecipes } from '../components/program/GymFood'
import { useRef, useState, type KeyboardEvent } from 'react'
import { FoodLibraryPanel } from '../components/program/FoodLibraryPanel'
import { RecipeLibraryPanel } from '../components/program/RecipeLibraryPanel'
import { SectionHeader } from '../components/ui/SectionHeader'
import { useAppState } from '../context/AppStateContext'
import {
  calcBmr,
  calcSedentaryTdee,
} from '../lib/calculations'
import { COPY, SHOPPING_LIST } from '../lib/content'

const TAB_DEFS = [
  {
    label: 'Diario',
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
  const [tab, setTab] = useState<NutritionTab>('Diario')
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const { profile } = state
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
          Registra liberamente pasti, ricette e nutrienti. {COPY.calorieTarget}
        </p>
      </header>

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

      {tab === 'Diario' && (
        <section className="panel" role="tabpanel" id={tabDef('Diario').panelId} aria-labelledby={tabDef('Diario').id}>
          <h2>Diario alimentare</h2><GymFoodDaily defaultOpen />
        </section>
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
