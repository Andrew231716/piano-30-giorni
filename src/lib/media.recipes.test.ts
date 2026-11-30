import { describe, expect, it } from 'vitest'
import { KNOWN_MEAL_IDS } from '../content/mealIds'
import { registeredRecipeIds, resolveMediaSrc } from './media'

describe('recipe media registry Sprint 2', () => {
  it('registra tutte e 32 le ricette note', () => {
    const ids = registeredRecipeIds()
    expect(ids).toHaveLength(32)
    for (const id of KNOWN_MEAL_IDS) {
      expect(ids).toContain(id)
      expect(resolveMediaSrc({ kind: 'recipe', id })).toBe(
        `/media/recipes/${id}.webp`,
      )
    }
  })
})
