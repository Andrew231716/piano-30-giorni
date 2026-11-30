import { useEffect, useState } from 'react'
import { MEAL_BY_ID } from '../../content/mealLibrary'
import { getMealPlanDay } from '../../content/mealPlan30'
import {
  dayCompletedMacroTotals,
  dayMacroTotals,
  dayMealProgress,
  resolveMealId,
} from '../../content/programNutrition'
import {
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  type MealSlot,
} from '../../content/programTypes'
import { useAppState } from '../../context/AppStateContext'
import { Modal } from '../Modal'
import { CompletionFeedback } from '../ui/CompletionFeedback'
import { Expandable } from '../ui/Expandable'
import { MediaImage } from '../ui/MediaImage'
import { SectionHeader } from '../ui/SectionHeader'
import { DailyNutritionSummary } from './DailyNutritionSummary'
import { MealCard } from './MealCard'

type Props = {
  date: string
  dayNumber: number
}

export function DayMealsPanel({ date, dayNumber }: Props) {
  const { state, setMealCompleted, setMealOverride } = useAppState()
  const plan = getMealPlanDay(dayNumber)
  const overrides = state.program?.mealOverridesByDate[date] ?? {}
  const completed = state.program?.mealsCompletedByDate[date] ?? {}
  const planned = dayMacroTotals(dayNumber, overrides)
  const completedTotals = dayCompletedMacroTotals(dayNumber, overrides, completed)
  const progress = dayMealProgress(dayNumber, overrides, completed)
  const [recipeSlot, setRecipeSlot] = useState<MealSlot | null>(null)
  const [swapSlot, setSwapSlot] = useState<MealSlot | null>(null)
  const [justCompleted, setJustCompleted] = useState<MealSlot | null>(null)

  useEffect(() => {
    if (!justCompleted) return
    const t = window.setTimeout(() => setJustCompleted(null), 1600)
    return () => window.clearTimeout(t)
  }, [justCompleted])

  if (!plan) {
    return (
      <section className="pw-card">
        <SectionHeader title="Alimentazione" />
        <p className="muted">Programma alimentare non disponibile per questo giorno.</p>
      </section>
    )
  }

  const recipeId = recipeSlot
    ? resolveMealId(dayNumber, recipeSlot, overrides)
    : undefined
  const recipe = recipeId ? MEAL_BY_ID[recipeId] : undefined

  return (
    <div className="stack">
      <DailyNutritionSummary
        planned={planned}
        completed={completedTotals}
        mealsDone={progress.done}
        mealsTotal={progress.total}
        dayTitle={plan.title}
      />

      <section className="pw-card fade-in">
        <SectionHeader
          title="Pasti del giorno"
          eyebrow="Menu"
          meta={plan.note ? undefined : `${progress.done}/${progress.total} fatti`}
        />
        {plan.note ? <p className="lede">{plan.note}</p> : null}
        <p className="muted tiny" style={{ marginBottom: 12 }}>
          Valori nutrizionali stimati dagli ingredienti, non una prescrizione.
        </p>

        <ul className="pw-meal-list">
          {MEAL_SLOTS.map((slot) => {
            const mealId = resolveMealId(dayNumber, slot, overrides)
            if (!mealId) return null
            const meal = MEAL_BY_ID[mealId]
            if (!meal) return null
            const isDone = completed[slot] === true
            const isOverride = Boolean(overrides[slot])
            return (
              <li key={slot}>
                <MealCard
                  slot={slot}
                  meal={meal}
                  done={isDone}
                  isOverride={isOverride}
                  onToggleDone={(next) => {
                    setMealCompleted(date, slot, next)
                    setJustCompleted(next ? slot : null)
                  }}
                  onOpenRecipe={() => setRecipeSlot(slot)}
                  onSwap={() => setSwapSlot(slot)}
                  onRestore={
                    isOverride
                      ? () => setMealOverride(date, slot, null)
                      : undefined
                  }
                />
                {justCompleted === slot ? (
                  <div className="pw-complete-slot">
                    <CompletionFeedback message={`${MEAL_SLOT_LABELS[slot]} completato`} />
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      </section>

      <Modal
        open={recipeSlot != null && Boolean(recipe)}
        title={recipe?.name ?? 'Ricetta'}
        onClose={() => setRecipeSlot(null)}
      >
        {recipe && (
          <div className="stack">
            <div className="pw-recipe-hero">
              <MediaImage kind="recipe" id={recipe.id} label={recipe.name} lazy={false} />
            </div>
            <p className="lede">{recipe.description}</p>
            <p className="muted tiny">Preparazione ~{recipe.prepMinutes} min</p>
            <p className="muted tiny">
              ~{recipe.macros.kcal} kcal · P {recipe.macros.proteinG}g · C{' '}
              {recipe.macros.carbsG}g · G {recipe.macros.fatG}g
            </p>

            <Expandable title="Ingredienti" defaultOpen>
              <ul className="list-plain">
                {recipe.ingredients.map((i) => (
                  <li key={i.name}>
                    {i.name}: {i.amount}
                  </li>
                ))}
              </ul>
            </Expandable>

            <Expandable title="Preparazione" defaultOpen>
              <ol style={{ paddingLeft: 18, margin: 0 }}>
                {recipe.steps.map((s) => (
                  <li key={s} style={{ marginBottom: 6 }}>
                    {s}
                  </li>
                ))}
              </ol>
            </Expandable>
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
              subito con i valori della ricetta scelta.
            </p>
            <ul className="pw-swap-list">
              {(plan.alternatives[swapSlot] ?? []).map((altId) => {
                const alt = MEAL_BY_ID[altId]
                if (!alt) return null
                return (
                  <li key={altId}>
                    <button
                      type="button"
                      className="pw-swap-option"
                      onClick={() => {
                        setMealOverride(date, swapSlot, altId)
                        setSwapSlot(null)
                      }}
                    >
                      <span className="pw-swap-option__thumb">
                        <MediaImage kind="recipe" id={alt.id} label={alt.name} />
                      </span>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', overflowWrap: 'break-word' }}>
                          {alt.name}
                        </strong>
                        <span className="muted tiny">
                          ~{alt.macros.kcal} kcal · P {alt.macros.proteinG}g · C{' '}
                          {alt.macros.carbsG}g · G {alt.macros.fatG}g
                        </span>
                      </span>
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
    </div>
  )
}
