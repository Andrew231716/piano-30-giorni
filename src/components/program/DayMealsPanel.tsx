import { useEffect, useMemo, useState } from 'react'
import { getMealPlanDay } from '../../content/mealPlan30'
import {
  createMealLookup,
  listSelectableMeals,
  resolveMealById,
} from '../../content/mealCatalog'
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
import { Badge } from '../ui/Badge'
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
  const userRecipes = state.userRecipeLibrary
  const lookup = useMemo(
    () => createMealLookup(userRecipes),
    [userRecipes],
  )
  const planned = dayMacroTotals(dayNumber, overrides, lookup)
  const completedTotals = dayCompletedMacroTotals(
    dayNumber,
    overrides,
    completed,
    lookup,
  )
  const progress = dayMealProgress(dayNumber, overrides, completed, lookup)
  const [recipeSlot, setRecipeSlot] = useState<MealSlot | null>(null)
  const [swapSlot, setSwapSlot] = useState<MealSlot | null>(null)
  const [swapQuery, setSwapQuery] = useState('')
  const [justCompleted, setJustCompleted] = useState<MealSlot | null>(null)

  useEffect(() => {
    if (!justCompleted) return
    const t = window.setTimeout(() => setJustCompleted(null), 1600)
    return () => window.clearTimeout(t)
  }, [justCompleted])

  const selectable = useMemo(
    () => listSelectableMeals(userRecipes),
    [userRecipes],
  )

  const recipeId = recipeSlot
    ? resolveMealId(dayNumber, recipeSlot, overrides)
    : undefined
  const recipe = recipeId
    ? resolveMealById(recipeId, userRecipes, { includeDraft: true })
    : undefined

  const swapOptions = useMemo(() => {
    if (!swapSlot || !plan) return []
    const q = swapQuery.trim().toLowerCase()
    const planAlts = plan.alternatives[swapSlot] ?? []
    const fromPlan = planAlts
      .map((id) => resolveMealById(id, userRecipes))
      .filter(Boolean)
    const personal = selectable.filter((m) => m.source === 'user')
    const merged = [...fromPlan, ...personal].filter(
      (m, i, arr) => m && arr.findIndex((x) => x!.id === m.id) === i,
    ) as NonNullable<(typeof fromPlan)[number]>[]
    return merged.filter((m) =>
      q ? m.name.toLowerCase().includes(q) : true,
    )
  }, [swapSlot, swapQuery, plan, selectable, userRecipes])

  if (!plan) {
    return (
      <section className="pw-card">
        <SectionHeader title="Alimentazione" />
        <p className="muted">Programma alimentare non disponibile per questo giorno.</p>
      </section>
    )
  }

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
            const meal = resolveMealById(mealId, userRecipes, {
              includeDraft: true,
            })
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
                  onSwap={() => {
                    setSwapQuery('')
                    setSwapSlot(slot)
                  }}
                  onRestore={
                    isOverride
                      ? () => setMealOverride(date, slot, null)
                      : undefined
                  }
                />
                {meal.source === 'user' ? (
                  <p className="muted tiny" style={{ marginTop: 4 }}>
                    <Badge tone="partial">Ricetta personale</Badge>
                  </p>
                ) : null}
                {justCompleted === slot ? (
                  <div className="pw-complete-slot">
                    <CompletionFeedback
                      message={`${MEAL_SLOT_LABELS[slot]} completato`}
                    />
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
              <MediaImage
                kind="recipe"
                id={recipe.id}
                label={recipe.name}
                lazy={false}
              />
            </div>
            {recipe.source === 'user' ? (
              <Badge tone="partial">Ricetta personale</Badge>
            ) : null}
            <p className="lede">{recipe.description}</p>
            <p className="muted tiny">Preparazione ~{recipe.prepMinutes} min</p>
            <p className="muted tiny">
              ~{recipe.macros.kcal} kcal · P {recipe.macros.proteinG}g · C{' '}
              {recipe.macros.carbsG}g · G {recipe.macros.fatG}g
            </p>

            <Expandable title="Ingredienti" defaultOpen>
              <ul className="list-plain">
                {recipe.ingredients.map((i) => (
                  <li key={`${i.name}-${i.amount}`}>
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
              Alternative del piano e ricette personali pubblicate per{' '}
              {MEAL_SLOT_LABELS[swapSlot]}. Il piano originale non viene
              modificato.
            </p>
            <label className="field">
              Cerca
              <input
                type="search"
                value={swapQuery}
                onChange={(e) => setSwapQuery(e.target.value)}
                placeholder="Nome ricetta"
              />
            </label>
            <ul className="pw-swap-list">
              {swapOptions.map((alt) => (
                <li key={alt.id}>
                  <button
                    type="button"
                    className="pw-swap-option"
                    onClick={() => {
                      setMealOverride(date, swapSlot, alt.id)
                      setSwapSlot(null)
                    }}
                  >
                    <span className="pw-swap-option__thumb">
                      <MediaImage
                        kind="recipe"
                        id={alt.id}
                        label={alt.name}
                      />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <strong
                        style={{
                          display: 'block',
                          overflowWrap: 'break-word',
                        }}
                      >
                        {alt.name}
                        {alt.source === 'user' ? ' · personale' : ''}
                      </strong>
                      <span className="muted tiny">
                        ~{alt.macros.kcal} kcal · P {alt.macros.proteinG}g · C{' '}
                        {alt.macros.carbsG}g · G {alt.macros.fatG}g
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {swapOptions.length === 0 && (
              <p className="muted">
                Nessuna alternativa disponibile. Pubblica una ricetta personale
                o scegli tra le alternative del piano.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
