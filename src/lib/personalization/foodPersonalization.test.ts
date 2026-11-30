import { beforeEach, describe, expect, it } from 'vitest'
import { createMealLookup, resolveMealById } from '../../content/mealCatalog'
import {
  dayMacroTotals,
  resolveMealId,
} from '../../content/programNutrition'
import { SCHEMA_VERSION, STORAGE_KEY } from '../../types'
import { importBackupJson } from '../backupImport'
import {
  createDefaultState,
  exportStateJson,
  loadState,
  saveState,
} from '../storage'
import {
  amountToGrams,
  computeRecipeNutritionFromFoods,
  findRecipesReferencingFood,
} from './foodNutrition'
import { validateFoodItem } from './foodValidation'
import { validateUserRecipe } from './recipeValidation'
import {
  USER_FOOD_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  type FoodItem,
  type UserRecipe,
} from './types'

const TS = '2026-12-01T10:00:00.000Z'

function food(partial: Partial<FoodItem> = {}): FoodItem {
  return {
    id: `${USER_FOOD_ID_PREFIX}11111111-1111-1111-1111-111111111111`,
    name: 'Yogurt greco',
    category: 'dairy',
    caloriesPer100g: 97,
    proteinPer100g: 9,
    carbsPer100g: 3.6,
    fatPer100g: 5,
    createdAt: TS,
    updatedAt: TS,
    ...partial,
  }
}

function recipe(partial: Partial<UserRecipe> = {}): UserRecipe {
  const f = food()
  return {
    id: `${USER_RECIPE_ID_PREFIX}22222222-2222-2222-2222-222222222222`,
    name: 'Yogurt personale',
    description: 'Test',
    ingredients: [
      { name: f.name, amount: '150 g', foodItemId: f.id },
    ],
    servings: 1,
    steps: ['Mescola'],
    prepMinutes: 2,
    macros: { kcal: 145.5, proteinG: 13.5, carbsG: 5.4, fatG: 7.5 },
    category: 'colazione',
    status: 'active',
    createdAt: TS,
    updatedAt: TS,
    ...partial,
  }
}

describe('amountToGrams / food nutrition', () => {
  it('converte unità di massa e rifiuta qualitative', () => {
    expect(amountToGrams('150 g')).toBe(150)
    expect(amountToGrams('1 kg')).toBe(1000)
    expect(amountToGrams('q.b.')).toBeNull()
    expect(amountToGrams('2 uova')).toBeNull()
  })

  it('calcola macro da FoodItem collegati e segnala incompleti', () => {
    const f = food()
    const complete = computeRecipeNutritionFromFoods(
      [{ name: f.name, amount: '100 g', foodItemId: f.id }],
      new Map([[f.id, f]]),
      1,
    )
    expect(complete.completeness).toBe('complete')
    expect(complete.totals.kcal).toBe(97)
    expect(complete.totals.proteinG).toBe(9)

    const partial = computeRecipeNutritionFromFoods(
      [
        { name: f.name, amount: '100 g', foodItemId: f.id },
        { name: 'Sale', amount: 'q.b.' },
      ],
      new Map([[f.id, f]]),
      1,
    )
    expect(partial.completeness).toBe('partial')
    expect(partial.lines[1]?.status).toBe('unlinked')
  })

  it('trova ricette che referenziano un alimento', () => {
    const f = food()
    const r = recipe()
    expect(findRecipesReferencingFood(f.id, [r])).toEqual([
      { id: r.id, name: r.name },
    ])
    expect(findRecipesReferencingFood('user-food-other', [r])).toEqual([])
  })
})

describe('meal catalog resolution', () => {
  it('risolve built-in e user-recipe active', () => {
    const r = recipe()
    expect(resolveMealById('lu-riso-pollo', [])?.source).toBe('builtin')
    expect(resolveMealById(r.id, [r])?.name).toBe(r.name)
    expect(resolveMealById(r.id, [{ ...r, status: 'archived' }])).toBeUndefined()
  })

  it('dayMacroTotals include ricette utente via lookup', () => {
    const r = recipe({
      macros: { kcal: 500, proteinG: 40, carbsG: 30, fatG: 20 },
    })
    const lookup = createMealLookup([r])
    const overrides = { breakfast: r.id }
    // day 1 has breakfast bf-yogurt-avena by default; override replaces it
    const totals = dayMacroTotals(1, overrides, lookup)
    const without = dayMacroTotals(1, undefined, lookup)
    expect(totals.kcal).not.toBe(without.kcal)
    expect(resolveMealId(1, 'breakfast', overrides)).toBe(r.id)
  })
})

describe('persistenza librerie e override', () => {
  beforeEach(() => localStorage.clear())

  it('salva alimenti/ricette e override user-recipe dopo refresh', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    const f = food()
    const r = recipe()
    state.userFoodLibrary = [f]
    state.userRecipeLibrary = [r]
    state.program.mealOverridesByDate = {
      [state.profile.startDate]: { lunch: r.id },
    }
    saveState(state)
    const loaded = loadState()
    expect(loaded.profile.schemaVersion).toBe(SCHEMA_VERSION)
    expect(loaded.userFoodLibrary).toHaveLength(1)
    expect(loaded.userRecipeLibrary[0].id).toBe(r.id)
    expect(
      loaded.program.mealOverridesByDate[state.profile.startDate]?.lunch,
    ).toBe(r.id)
  })

  it('backup V4 round-trip con librerie e rifiuta food ref assente', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    state.userFoodLibrary = [food()]
    state.userRecipeLibrary = [recipe()]
    const ok = importBackupJson(exportStateJson(state))
    expect(ok.ok).toBe(true)

    const bad = createDefaultState()
    bad.profile.onboarded = true
    bad.profile.schemaVersion = 4
    bad.userFoodLibrary = []
    bad.userRecipeLibrary = [recipe()] // foodItemId punta a cibo assente
    const rejected = importBackupJson(exportStateJson(bad))
    expect(rejected.ok).toBe(false)
  })

  it('validateUserRecipe richiede foodId noti quando forniti', () => {
    const f = food()
    const r = recipe()
    expect(
      validateUserRecipe(r, { knownFoodIds: new Set([f.id]) }).ok,
    ).toBe(true)
    expect(
      validateUserRecipe(r, { knownFoodIds: new Set() }).ok,
    ).toBe(false)
  })

  it('validateFoodItem rifiuta valori non finiti', () => {
    expect(
      validateFoodItem(food({ caloriesPer100g: Number.POSITIVE_INFINITY })).ok,
    ).toBe(false)
  })
})

describe('localStorage key immutata', () => {
  it('usa piano30.state.v1', () => {
    expect(STORAGE_KEY).toBe('piano30.state.v1')
  })
})
