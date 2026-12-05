import { gymFoodMeals } from '../content/gymFoodMeals'
import { describe, expect, it } from 'vitest'
import { KNOWN_MEAL_IDS } from '../content/mealIds'
import { MEDIA_REGISTRY, registeredRecipeIds, resolveMediaSrc } from './media'

/** Ricette senza fotografia affidabile dopo audit Sprint 2.1 → MediaImage fallback. */
const FALLBACK_RECIPE_IDS = [
  ...gymFoodMeals.map(meal => meal.id),
  'lu-farro-pollo',
  'dn-tacchino-quinoa',
  'as-cioccolato-yogurt',
] as const

describe('recipe media registry Sprint 2.1', () => {
  it('registra solo ID ricetta noti e li risolve a path locali', () => {
    const ids = registeredRecipeIds()
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.length).toBe(KNOWN_MEAL_IDS.size - FALLBACK_RECIPE_IDS.length)
    for (const id of ids) {
      expect(KNOWN_MEAL_IDS.has(id)).toBe(true)
      expect(resolveMediaSrc({ kind: 'recipe', id })).toBe(
        `/media/recipes/${id}.webp`,
      )
      expect(MEDIA_REGISTRY[`recipe:${id}`]).toBe(`/media/recipes/${id}.webp`)
    }
  })

  it('usa fallback (null) per ricette senza fotografia affidabile', () => {
    const ids = registeredRecipeIds()
    for (const id of FALLBACK_RECIPE_IDS) {
      expect(KNOWN_MEAL_IDS.has(id)).toBe(true)
      expect(resolveMediaSrc({ kind: 'recipe', id })).toBeNull()
      expect(ids.includes(id)).toBe(false)
    }
  })
})
