import { useState } from 'react'
import { MEAL_BY_ID } from '../../content/mealLibrary'
import { getMealPlanDay } from '../../content/mealPlan30'
import { dayMacroTotals, resolveMealId } from '../../content/programNutrition'
import {
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  type MealSlot,
} from '../../content/programTypes'
import { useAppState } from '../../context/AppStateContext'
import { Modal } from '../Modal'

type Props = {
  date: string
  dayNumber: number
}

export function DayMealsPanel({ date, dayNumber }: Props) {
  const { state, setMealCompleted, setMealOverride } = useAppState()
  const plan = getMealPlanDay(dayNumber)
  const overrides = state.program?.mealOverridesByDate[date] ?? {}
  const completed = state.program?.mealsCompletedByDate[date] ?? {}
  const totals = dayMacroTotals(dayNumber, overrides)
  const [recipeSlot, setRecipeSlot] = useState<MealSlot | null>(null)
  const [swapSlot, setSwapSlot] = useState<MealSlot | null>(null)

  if (!plan) {
    return (
      <section className="panel">
        <h2>Alimentazione</h2>
        <p className="muted">Programma alimentare non disponibile per questo giorno.</p>
      </section>
    )
  }

  const recipeId = recipeSlot ? resolveMealId(dayNumber, recipeSlot, overrides) : undefined
  const recipe = recipeId ? MEAL_BY_ID[recipeId] : undefined

  return (
    <section className="panel fade-in">
      <div className="section-title">
        <h2>Alimentazione del giorno</h2>
        <span className="muted tiny">{plan.title}</span>
      </div>
      {plan.note && <p className="lede">{plan.note}</p>}
      <p className="muted tiny" style={{ marginBottom: 12 }}>
        Valori nutrizionali stimati dagli ingredienti, non una prescrizione.
      </p>

      <ul className="list-plain stack" style={{ gap: 10 }}>
        {MEAL_SLOTS.map((slot) => {
          const mealId = resolveMealId(dayNumber, slot, overrides)
          if (!mealId) return null
          const meal = MEAL_BY_ID[mealId]
          if (!meal) return null
          const isDone = completed[slot] === true
          const isOverride = Boolean(overrides[slot])
          return (
            <li key={slot} className="metric" style={{ textAlign: 'left' }}>
              <div className="section-title" style={{ marginBottom: 6 }}>
                <strong>{MEAL_SLOT_LABELS[slot]}</strong>
                <label className="tiny" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={(e) => setMealCompleted(date, slot, e.target.checked)}
                  />
                  Fatto
                </label>
              </div>
              <div>{meal.name}</div>
              <p className="muted tiny" style={{ marginTop: 4 }}>
                ~{meal.macros.kcal} kcal · P {meal.macros.proteinG}g · C{' '}
                {meal.macros.carbsG}g · G {meal.macros.fatG}g
                {isOverride ? ' · sostituito' : ''}
              </p>
              <div className="btn-row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setRecipeSlot(slot)}
                >
                  Ricetta
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSwapSlot(slot)}
                >
                  Sostituisci
                </button>
                {isOverride && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setMealOverride(date, slot, null)}
                  >
                    Ripristina
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="metric-row" style={{ marginTop: 14 }}>
        <div className="metric">
          <div className="label">Totale stimato</div>
          <div className="value" style={{ fontSize: '1.1rem' }}>
            {totals.kcal} kcal
          </div>
          <p className="tiny muted">
            P {totals.proteinG}g · C {totals.carbsG}g · G {totals.fatG}g
          </p>
        </div>
      </div>

      <Modal
        open={recipeSlot != null && Boolean(recipe)}
        title={recipe?.name ?? 'Ricetta'}
        onClose={() => setRecipeSlot(null)}
      >
        {recipe && (
          <div className="stack">
            <p className="lede">{recipe.description}</p>
            <p className="muted tiny">Preparazione ~{recipe.prepMinutes} min</p>
            <h3 style={{ fontSize: '1rem' }}>Ingredienti</h3>
            <ul className="list-plain">
              {recipe.ingredients.map((i) => (
                <li key={i.name}>
                  {i.name}: {i.amount}
                </li>
              ))}
            </ul>
            <h3 style={{ fontSize: '1rem' }}>Procedimento</h3>
            <ol style={{ paddingLeft: 18, margin: 0 }}>
              {recipe.steps.map((s) => (
                <li key={s} style={{ marginBottom: 6 }}>
                  {s}
                </li>
              ))}
            </ol>
            <p className="muted tiny">
              ~{recipe.macros.kcal} kcal · P {recipe.macros.proteinG}g · C{' '}
              {recipe.macros.carbsG}g · G {recipe.macros.fatG}g
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={swapSlot != null}
        title="Sostituisci pasto"
        onClose={() => setSwapSlot(null)}
      >
        {swapSlot && (
          <div className="stack">
            <p className="lede">
              Alternative per {MEAL_SLOT_LABELS[swapSlot]}. I totali si aggiornano
              subito.
            </p>
            <ul className="list-plain">
              {(plan.alternatives[swapSlot] ?? []).map((altId) => {
                const alt = MEAL_BY_ID[altId]
                if (!alt) return null
                return (
                  <li key={altId}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ width: '100%', justifyContent: 'flex-start' }}
                      onClick={() => {
                        setMealOverride(date, swapSlot, altId)
                        setSwapSlot(null)
                      }}
                    >
                      {alt.name} (~{alt.macros.kcal} kcal)
                    </button>
                  </li>
                )
              })}
            </ul>
            {(plan.alternatives[swapSlot] ?? []).length === 0 && (
              <p className="muted">Nessuna alternativa disponibile per questo pasto.</p>
            )}
          </div>
        )}
      </Modal>
    </section>
  )
}
