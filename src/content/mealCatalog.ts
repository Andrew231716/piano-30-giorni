/**
 * Catalogo unificato: MEAL_LIBRARY ∪ userRecipeLibrary (active).
 * Distingue ID built-in da user-recipe-*.
 */

import { isUserRecipeId } from '../lib/personalization/types'
import type { UserRecipe } from '../lib/personalization/types'
import { MEAL_BY_ID, MEAL_LIBRARY } from './mealLibrary'
import type { MealRecipe, MacroTotals } from './programTypes'

export type ResolvedMealSource = 'builtin' | 'user'

export type ResolvedMeal = MealRecipe & {
  source: ResolvedMealSource
  servings?: number
  categoryLabel?: string
  recipeStatus?: UserRecipe['status']
}

export function userRecipeToResolvedMeal(recipe: UserRecipe): ResolvedMeal {
  return {
    id: recipe.id,
    name: recipe.name,
    description: recipe.description,
    ingredients: recipe.ingredients.map((i) => ({
      name: i.name,
      amount: i.amount,
    })),
    steps: recipe.steps,
    prepMinutes: recipe.prepMinutes,
    macros: { ...recipe.macros },
    tags: [recipe.category, 'personale'],
    source: 'user',
    servings: recipe.servings,
    categoryLabel: recipe.category,
    recipeStatus: recipe.status,
  }
}

export function builtinToResolvedMeal(meal: MealRecipe): ResolvedMeal {
  // Copia superficiale + array/macros clonati: evita mutazioni accidentali del built-in.
  return {
    ...meal,
    ingredients: meal.ingredients.map((i) => ({ ...i })),
    steps: [...meal.steps],
    macros: { ...meal.macros },
    tags: [...meal.tags],
    source: 'builtin',
  }
}

/** Lookup ricetta per ID (built-in o utente active/draft se includeDraft). */
export function resolveMealById(
  id: string,
  userRecipes: UserRecipe[] = [],
  opts?: { includeDraft?: boolean; includeArchived?: boolean },
): ResolvedMeal | undefined {
  const builtin = MEAL_BY_ID[id]
  if (builtin) return builtinToResolvedMeal(builtin)

  if (!isUserRecipeId(id)) return undefined
  const recipe = userRecipes.find((r) => r.id === id)
  if (!recipe) return undefined
  if (recipe.status === 'archived' && !opts?.includeArchived) return undefined
  if (recipe.status === 'draft' && !opts?.includeDraft) {
    // Per swap/selezione: solo active. Per display override già salvati
    // i caller passano includeDraft: true.
    return undefined
  }
  return userRecipeToResolvedMeal(recipe)
}

/** Libreria per selezione pasti: built-in + ricette utente active. */
export function listSelectableMeals(
  userRecipes: UserRecipe[],
): ResolvedMeal[] {
  const builtins = MEAL_LIBRARY.map(builtinToResolvedMeal)
  const personal = userRecipes
    .filter((r) => r.status === 'active')
    .map(userRecipeToResolvedMeal)
  return [...builtins, ...personal]
}

export function createMealLookup(
  userRecipes: UserRecipe[],
): (id: string) => { macros: MacroTotals; name: string } | undefined {
  return (id: string) => {
    // Per totali giornalieri: risolvi anche draft se già in override.
    const meal = resolveMealById(id, userRecipes, {
      includeDraft: true,
      includeArchived: false,
    })
    if (!meal) return undefined
    return { macros: meal.macros, name: meal.name }
  }
}
