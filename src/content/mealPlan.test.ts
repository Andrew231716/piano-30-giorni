import { describe, expect, it } from 'vitest'
import { MEAL_BY_ID, MEAL_LIBRARY } from './mealLibrary'
import { MEAL_PLAN_30 } from './mealPlan30'
import { dayMacroTotals, resolveMealId } from './programNutrition'
import { MEAL_SLOTS } from './programTypes'

describe('programma alimentare 30 giorni', () => {
  it('ha esattamente 30 giornate', () => {
    expect(MEAL_PLAN_30).toHaveLength(30)
    expect(MEAL_PLAN_30.map((d) => d.dayNumber)).toEqual(
      Array.from({ length: 30 }, (_, i) => i + 1),
    )
  })

  it('ha giornate con combinazioni pasti differenti', () => {
    const signatures = MEAL_PLAN_30.map((d) =>
      MEAL_SLOTS.map((s) => d.meals[s] ?? '').join('|'),
    )
    expect(new Set(signatures).size).toBe(30)
  })

  it('ogni giorno ha pasti completi con ricette valide', () => {
    for (const day of MEAL_PLAN_30) {
      expect(day.meals.breakfast).toBeTruthy()
      expect(day.meals.lunch).toBeTruthy()
      expect(day.meals.afternoonSnack).toBeTruthy()
      expect(day.meals.dinner).toBeTruthy()
      for (const slot of MEAL_SLOTS) {
        const id = day.meals[slot]
        if (!id) continue
        const meal = MEAL_BY_ID[id]
        expect(meal, `manca ricetta ${id} giorno ${day.dayNumber}`).toBeTruthy()
        expect(meal.ingredients.length).toBeGreaterThan(0)
        expect(meal.steps.length).toBeGreaterThan(0)
        expect(meal.prepMinutes).toBeGreaterThan(0)
        expect(meal.macros.kcal).toBeGreaterThan(0)
        expect(meal.macros.proteinG).toBeGreaterThanOrEqual(0)
        expect(meal.macros.carbsG).toBeGreaterThanOrEqual(0)
        expect(meal.macros.fatG).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('i totali giornalieri sommano i pasti', () => {
    for (const day of MEAL_PLAN_30) {
      const totals = dayMacroTotals(day.dayNumber)
      let kcal = 0
      for (const slot of MEAL_SLOTS) {
        const id = day.meals[slot]
        if (!id) continue
        kcal += MEAL_BY_ID[id].macros.kcal
      }
      expect(totals.kcal).toBe(kcal)
      expect(totals.kcal).toBeGreaterThan(800)
      expect(totals.kcal).toBeLessThan(3500)
    }
  })

  it('sostituzione cambia i totali e ripristino li riporta', () => {
    const day = 1
    const original = dayMacroTotals(day)
    const alt = MEAL_PLAN_30[0].alternatives.lunch?.[0]
    expect(alt).toBeTruthy()
    const swapped = dayMacroTotals(day, { lunch: alt! })
    expect(resolveMealId(day, 'lunch', { lunch: alt! })).toBe(alt)
    expect(swapped.kcal).not.toBe(original.kcal)
    expect(dayMacroTotals(day).kcal).toBe(original.kcal)
  })

  it('libreria pasti senza id duplicati', () => {
    const ids = MEAL_LIBRARY.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
