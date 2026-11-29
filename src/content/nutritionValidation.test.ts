import { describe, expect, it } from 'vitest'
import { KNOWN_MEAL_IDS } from './mealIds'
import { MEAL_LIBRARY } from './mealLibrary'
import {
  atwaterEstimatedKcal,
  atwaterToleranceKcal,
  parseIngredientAmount,
  validateMealLibrary,
  validateMealPlan30,
  validateMealRecipe,
} from './nutritionValidation'
import { dayMacroTotals } from './programNutrition'
import { MEAL_PLAN_30 } from './mealPlan30'

describe('validazione nutrizionale', () => {
  it('valida tutte le 32 ricette', () => {
    expect(MEAL_LIBRARY).toHaveLength(32)
    expect(validateMealLibrary()).toEqual([])
    expect([...KNOWN_MEAL_IDS].sort()).toEqual(
      MEAL_LIBRARY.map((m) => m.id).sort(),
    )
  })

  it('valida tutti i 30 giorni e i totali', () => {
    expect(validateMealPlan30()).toEqual([])
  })

  it('calorie coerenti con Atwater entro tolleranza', () => {
    for (const meal of MEAL_LIBRARY) {
      const est = atwaterEstimatedKcal(meal)
      const diff = Math.abs(est - meal.macros.kcal)
      expect(diff).toBeLessThanOrEqual(atwaterToleranceKcal(meal.macros.kcal))
    }
  })

  it('quantità: casi validi e non validi (stringa intera)', () => {
    expect(parseIngredientAmount('100 g').ok).toBe(true)
    expect(parseIngredientAmount('200 ml').ok).toBe(true)
    expect(parseIngredientAmount('2').ok).toBe(true)
    expect(parseIngredientAmount('q.b.').ok).toBe(true)
    expect(parseIngredientAmount('a piacere').ok).toBe(true)
    expect(parseIngredientAmount('150 g pollo + 200 g verdure (orientativo)').ok).toBe(
      true,
    )
    expect(parseIngredientAmount('2 palline (circa 100 g)').ok).toBe(true)

    expect(parseIngredientAmount('').ok).toBe(false)
    expect(parseIngredientAmount('0 g').ok).toBe(false)
    expect(parseIngredientAmount('-10 g').ok).toBe(false)
    expect(parseIngredientAmount('99999 kg').ok).toBe(false)
    expect(parseIngredientAmount('100 g + 99999 kg').ok).toBe(false)
    expect(parseIngredientAmount('100 g testo non riconosciuto').ok).toBe(false)
    expect(parseIngredientAmount('100 xyz').ok).toBe(false)
    expect(parseIngredientAmount('50 bogon').ok).toBe(false)
  })

  it('ogni quantità reale del catalogo è accettata', () => {
    const amounts = new Set(MEAL_LIBRARY.flatMap((m) => m.ingredients.map((i) => i.amount)))
    for (const amount of amounts) {
      expect(parseIngredientAmount(amount).ok, amount).toBe(true)
    }
  })

  it('rileva ricetta incompleta e macro negativi', () => {
    const bad = {
      ...MEAL_LIBRARY[0],
      id: 'bad-meal',
      ingredients: [],
      macros: { kcal: 100, proteinG: -1, carbsG: 10, fatG: 5 },
    }
    const errors = validateMealRecipe(bad)
    expect(errors.some((e) => e.includes('ingredienti'))).toBe(true)
    expect(errors.some((e) => e.includes('proteinG'))).toBe(true)
  })

  it('rileva calorie non plausibili', () => {
    const bad = {
      ...MEAL_LIBRARY[0],
      id: 'bad-kcal',
      macros: { kcal: 900, proteinG: 10, carbsG: 10, fatG: 5 },
    }
    expect(validateMealRecipe(bad).some((e) => e.includes('plausibili'))).toBe(
      true,
    )
  })

  it('totali giornalieri = somma pasti anche dopo sostituzione', () => {
    const day = MEAL_PLAN_30[0]
    const alt = day.alternatives.lunch?.[0]
    expect(alt).toBeTruthy()
    const base = dayMacroTotals(1)
    const swapped = dayMacroTotals(1, { lunch: alt! })
    expect(swapped.kcal).not.toBe(base.kcal)
    expect(dayMacroTotals(1).kcal).toBe(base.kcal)
  })
})
