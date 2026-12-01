/**
 * Calcolo nutrizionale da FoodItem + quantità.
 * Non inventa valori: senza massa convertibile o FoodItem → incomplete.
 */

import {
  parseIngredientAmount,
  type AmountParseResult,
} from '../../content/nutritionValidation'
import type { MacroTotals } from '../../content/programTypes'
import type { FoodItem, UserRecipeIngredient } from './types'

function emptyMacros(): MacroTotals {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
}

function addMacros(a: MacroTotals, b: MacroTotals): MacroTotals {
  return {
    kcal: a.kcal + b.kcal,
    proteinG: a.proteinG + b.proteinG,
    carbsG: a.carbsG + b.carbsG,
    fatG: a.fatG + b.fatG,
  }
}

export type IngredientNutritionStatus =
  | 'linked'
  | 'unlinked'
  | 'unconvertible'
  | 'missing-food'

export type IngredientNutritionLine = {
  ingredient: UserRecipeIngredient
  status: IngredientNutritionStatus
  grams: number | null
  macros: MacroTotals | null
  note: string
}

export type RecipeNutritionBreakdown = {
  lines: IngredientNutritionLine[]
  totals: MacroTotals
  perServing: MacroTotals
  completeness: 'complete' | 'partial' | 'none'
  linkedCount: number
  totalCount: number
}

/** Converte quantità supportate in grammi. null = non convertibile in massa. */
export function amountToGrams(amount: string): number | null {
  const parsed: AmountParseResult = parseIngredientAmount(amount)
  if (!parsed.ok) return null
  if (parsed.kind === 'qualitative') return null
  if (parsed.kind === 'compound') return null
  const unit = (parsed.unit ?? '').toLowerCase()
  const { value } = parsed
  if (!Number.isFinite(value) || value <= 0) return null
  switch (unit) {
    case 'g':
      return value
    case 'kg':
      return value * 1000
    case 'mg':
      return value / 1000
    case 'ml':
      // Assunzione densità ~1 g/ml solo per liquidi collegati esplicitamente a FoodItem.
      return value
    case 'cl':
      return value * 10
    case 'l':
      return value * 1000
    default:
      return null
  }
}

export function macrosFromFoodItem(
  food: FoodItem,
  grams: number,
): MacroTotals {
  const factor = grams / 100
  return {
    kcal: round1(food.caloriesPer100g * factor),
    proteinG: round1(food.proteinPer100g * factor),
    carbsG: round1(food.carbsPer100g * factor),
    fatG: round1(food.fatPer100g * factor),
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export function scaleMacros(m: MacroTotals, factor: number): MacroTotals {
  return {
    kcal: round1(m.kcal * factor),
    proteinG: round1(m.proteinG * factor),
    carbsG: round1(m.carbsG * factor),
    fatG: round1(m.fatG * factor),
  }
}

/**
 * Breakdown nutrizionale da ingredienti + libreria alimenti.
 * Non inventa: ingredienti senza FoodItem o senza grammi restano incompleti.
 */
export function computeRecipeNutritionFromFoods(
  ingredients: UserRecipeIngredient[],
  foodsById: ReadonlyMap<string, FoodItem> | Record<string, FoodItem>,
  servings: number,
): RecipeNutritionBreakdown {
  const map =
    foodsById instanceof Map
      ? foodsById
      : new Map(Object.entries(foodsById))

  const lines: IngredientNutritionLine[] = []
  let totals = emptyMacros()
  let linkedCount = 0

  for (const ingredient of ingredients) {
    if (!ingredient.foodItemId) {
      lines.push({
        ingredient,
        status: 'unlinked',
        grams: null,
        macros: null,
        note: 'Nessun alimento collegato: valori non verificati.',
      })
      continue
    }
    const food = map.get(ingredient.foodItemId)
    if (!food) {
      lines.push({
        ingredient,
        status: 'missing-food',
        grams: null,
        macros: null,
        note: 'FoodItem assente dalla libreria.',
      })
      continue
    }
    const grams = amountToGrams(ingredient.amount)
    if (grams == null) {
      lines.push({
        ingredient,
        status: 'unconvertible',
        grams: null,
        macros: null,
        note: `Quantità «${ingredient.amount}» non convertibile in grammi.`,
      })
      continue
    }
    const macros = macrosFromFoodItem(food, grams)
    linkedCount += 1
    totals = addMacros(totals, macros)
    lines.push({
      ingredient,
      status: 'linked',
      grams,
      macros,
      note: `Da ${food.name} (${grams} g).`,
    })
  }

  const totalCount = ingredients.length
  const completeness =
    totalCount === 0
      ? 'none'
      : linkedCount === totalCount
        ? 'complete'
        : linkedCount === 0
          ? 'none'
          : 'partial'

  const safeServings = servings > 0 ? servings : 1
  return {
    lines,
    totals,
    perServing: scaleMacros(totals, 1 / safeServings),
    completeness,
    linkedCount,
    totalCount,
  }
}

/** Elenco ricette che referenziano un FoodItem (per blocco delete). */
export function findRecipesReferencingFood(
  foodId: string,
  recipes: { id: string; name: string; ingredients: UserRecipeIngredient[] }[],
): { id: string; name: string }[] {
  return recipes
    .filter((r) => r.ingredients.some((i) => i.foodItemId === foodId))
    .map((r) => ({ id: r.id, name: r.name }))
}
