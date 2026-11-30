import { MEAL_BY_ID } from './mealLibrary'
import { getMealPlanDay } from './mealPlan30'
import type { MacroTotals, MealSlot } from './programTypes'
import { MEAL_SLOTS } from './programTypes'

export function emptyMacros(): MacroTotals {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
}

export function addMacros(a: MacroTotals, b: MacroTotals): MacroTotals {
  return {
    kcal: a.kcal + b.kcal,
    proteinG: a.proteinG + b.proteinG,
    carbsG: a.carbsG + b.carbsG,
    fatG: a.fatG + b.fatG,
  }
}

export function resolveMealId(
  dayNumber: number,
  slot: MealSlot,
  overrides?: Partial<Record<MealSlot, string>>,
): string | undefined {
  const plan = getMealPlanDay(dayNumber)
  if (!plan) return undefined
  return overrides?.[slot] ?? plan.meals[slot]
}

export function dayMacroTotals(
  dayNumber: number,
  overrides?: Partial<Record<MealSlot, string>>,
): MacroTotals {
  let total = emptyMacros()
  for (const slot of MEAL_SLOTS) {
    const id = resolveMealId(dayNumber, slot, overrides)
    if (!id) continue
    const meal = MEAL_BY_ID[id]
    if (!meal) continue
    total = addMacros(total, meal.macros)
  }
  return total
}

/** Totali solo dei pasti segnati come completati (dati reali, non stimati inventati). */
export function dayCompletedMacroTotals(
  dayNumber: number,
  overrides: Partial<Record<MealSlot, string>> | undefined,
  completed: Partial<Record<MealSlot, boolean>> | undefined,
): MacroTotals {
  let total = emptyMacros()
  for (const slot of MEAL_SLOTS) {
    if (completed?.[slot] !== true) continue
    const id = resolveMealId(dayNumber, slot, overrides)
    if (!id) continue
    const meal = MEAL_BY_ID[id]
    if (!meal) continue
    total = addMacros(total, meal.macros)
  }
  return total
}

export function dayMealProgress(
  dayNumber: number,
  overrides: Partial<Record<MealSlot, string>> | undefined,
  completed: Partial<Record<MealSlot, boolean>> | undefined,
): { done: number; total: number } {
  let total = 0
  let done = 0
  for (const slot of MEAL_SLOTS) {
    const id = resolveMealId(dayNumber, slot, overrides)
    if (!id || !MEAL_BY_ID[id]) continue
    total += 1
    if (completed?.[slot] === true) done += 1
  }
  return { done, total }
}
