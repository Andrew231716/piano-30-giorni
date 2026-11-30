import { describe, expect, it } from 'vitest'
import {
  dayCompletedMacroTotals,
  dayMacroTotals,
  dayMealProgress,
} from './programNutrition'

describe('dayCompletedMacroTotals / dayMealProgress', () => {
  it('distingue totali pianificati e completati', () => {
    const planned = dayMacroTotals(1)
    const none = dayCompletedMacroTotals(1, undefined, {})
    expect(none.kcal).toBe(0)
    expect(planned.kcal).toBeGreaterThan(0)

    const progressEmpty = dayMealProgress(1, undefined, {})
    expect(progressEmpty.done).toBe(0)
    expect(progressEmpty.total).toBe(5)

    const one = dayCompletedMacroTotals(1, undefined, { breakfast: true })
    expect(one.kcal).toBeGreaterThan(0)
    expect(one.kcal).toBeLessThan(planned.kcal)

    const progressOne = dayMealProgress(1, undefined, { breakfast: true })
    expect(progressOne.done).toBe(1)
  })
})
