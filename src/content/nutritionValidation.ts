import { MEAL_BY_ID, MEAL_LIBRARY } from './mealLibrary'
import { MEAL_PLAN_30 } from './mealPlan30'
import { dayMacroTotals } from './programNutrition'
import { MEAL_SLOTS, type MealRecipe } from './programTypes'

/**
 * Tolleranza Atwater: arrotondamenti, fibre e database diversi.
 * Scostamento ammesso: max(60 kcal, 12% delle kcal dichiarate).
 */
export function atwaterToleranceKcal(declaredKcal: number): number {
  return Math.max(60, Math.round(declaredKcal * 0.12))
}

export function atwaterEstimatedKcal(meal: Pick<MealRecipe, 'macros'>): number {
  const { proteinG, carbsG, fatG } = meal.macros
  return proteinG * 4 + carbsG * 4 + fatG * 9
}

export function validateMealRecipe(meal: MealRecipe): string[] {
  const errors: string[] = []
  if (!meal.id?.trim()) errors.push('id mancante')
  if (!meal.name?.trim()) errors.push(`${meal.id}: nome mancante`)
  if (!meal.description?.trim()) errors.push(`${meal.id}: descrizione mancante`)
  if (!Array.isArray(meal.ingredients) || meal.ingredients.length === 0) {
    errors.push(`${meal.id}: ingredienti mancanti`)
  } else {
    for (const ing of meal.ingredients) {
      if (!ing.name?.trim()) errors.push(`${meal.id}: ingrediente senza nome`)
      if (!ing.amount?.trim()) errors.push(`${meal.id}: quantità mancante (${ing.name})`)
      else if (!hasPlausibleAmount(ing.amount)) {
        errors.push(`${meal.id}: quantità non plausibile (${ing.name}: ${ing.amount})`)
      }
    }
  }
  if (!Array.isArray(meal.steps) || meal.steps.length === 0) {
    errors.push(`${meal.id}: procedimento mancante`)
  }
  if (!(meal.prepMinutes > 0) || !Number.isFinite(meal.prepMinutes)) {
    errors.push(`${meal.id}: tempo preparazione non valido`)
  }
  const { kcal, proteinG, carbsG, fatG } = meal.macros
  for (const [label, v] of [
    ['kcal', kcal],
    ['proteinG', proteinG],
    ['carbsG', carbsG],
    ['fatG', fatG],
  ] as const) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      errors.push(`${meal.id}: ${label} non valido`)
    }
  }
  if (kcal <= 0) errors.push(`${meal.id}: calorie non positive`)
  const estimated = atwaterEstimatedKcal(meal)
  const diff = Math.abs(estimated - kcal)
  const tol = atwaterToleranceKcal(kcal)
  if (diff > tol) {
    errors.push(
      `${meal.id}: calorie non plausibili (dichiarate ${kcal}, Atwater ~${Math.round(estimated)}, Δ ${Math.round(diff)} > tolleranza ${tol})`,
    )
  }
  return errors
}

function hasPlausibleAmount(amount: string): boolean {
  // Accetta "200 g", "2", "1 cucchiaio", "30-45 secondi" non serve qui; per ingredienti:
  return /\d/.test(amount) && amount.trim().length > 0 && amount.length <= 80
}

export function validateMealLibrary(): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const meal of MEAL_LIBRARY) {
    if (ids.has(meal.id)) errors.push(`id duplicato: ${meal.id}`)
    ids.add(meal.id)
    errors.push(...validateMealRecipe(meal))
  }
  return errors
}

export function validateMealPlan30(): string[] {
  const errors: string[] = []
  if (MEAL_PLAN_30.length !== 30) {
    errors.push(`attesi 30 giorni, trovati ${MEAL_PLAN_30.length}`)
  }
  const signatures = new Set<string>()
  for (const day of MEAL_PLAN_30) {
    if (day.dayNumber < 1 || day.dayNumber > 30) {
      errors.push(`dayNumber fuori range: ${day.dayNumber}`)
    }
    for (const slot of MEAL_SLOTS) {
      const id = day.meals[slot]
      if (!id) continue
      if (!MEAL_BY_ID[id]) errors.push(`Giorno ${day.dayNumber}: pasto sconosciuto ${id}`)
      for (const alt of day.alternatives[slot] ?? []) {
        if (!MEAL_BY_ID[alt]) {
          errors.push(`Giorno ${day.dayNumber}: alternativa sconosciuta ${alt}`)
        }
      }
    }
    const sig = MEAL_SLOTS.map((s) => day.meals[s] ?? '').join('|')
    signatures.add(sig)
    const totals = dayMacroTotals(day.dayNumber)
    if (totals.kcal < 800 || totals.kcal > 3500) {
      errors.push(`Giorno ${day.dayNumber}: totale calorico anomalo ${totals.kcal}`)
    }
  }
  if (signatures.size !== MEAL_PLAN_30.length) {
    errors.push('giornate alimentari non tutte distinte')
  }
  return errors
}
