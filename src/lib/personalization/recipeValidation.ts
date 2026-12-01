import { isKnownMealId } from '../../content/mealIds'
import { atwaterEstimatedKcal, atwaterToleranceKcal, parseIngredientAmount } from '../../content/nutritionValidation'
import type { MacroTotals } from '../../content/programTypes'
import {
  USER_FOOD_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  type UserRecipe,
  type UserRecipeIngredient,
  type UserRecipeStatus,
} from './types'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

const STATUSES: UserRecipeStatus[] = ['draft', 'active', 'archived']

function parseMacros(raw: unknown): MacroTotals | string {
  if (!isObject(raw)) return 'Ricetta: macros obbligatori.'
  if (!isNonNegFinite(raw.kcal)) return 'Ricetta: macros.kcal non valido.'
  if (!isNonNegFinite(raw.proteinG)) return 'Ricetta: macros.proteinG non valido.'
  if (!isNonNegFinite(raw.carbsG)) return 'Ricetta: macros.carbsG non valido.'
  if (!isNonNegFinite(raw.fatG)) return 'Ricetta: macros.fatG non valido.'
  return {
    kcal: raw.kcal,
    proteinG: raw.proteinG,
    carbsG: raw.carbsG,
    fatG: raw.fatG,
  }
}

function parseIngredients(
  raw: unknown,
  knownFoodIds?: ReadonlySet<string>,
): UserRecipeIngredient[] | string {
  if (!Array.isArray(raw) || raw.length === 0) {
    return 'Ricetta: almeno un ingrediente obbligatorio.'
  }
  const out: UserRecipeIngredient[] = []
  for (const item of raw) {
    if (!isObject(item)) return 'Ricetta: ingrediente malformato.'
    if (typeof item.name !== 'string' || item.name.trim().length === 0) {
      return 'Ricetta: nome ingrediente obbligatorio.'
    }
    if (typeof item.amount !== 'string' || item.amount.trim().length === 0) {
      return 'Ricetta: quantità ingrediente obbligatoria.'
    }
    const amountCheck = parseIngredientAmount(item.amount)
    if (!amountCheck.ok) {
      return `Ricetta: quantità «${item.amount}» non valida (${amountCheck.reason}).`
    }
    let foodItemId: string | undefined
    if (item.foodItemId !== undefined) {
      if (typeof item.foodItemId !== 'string' || item.foodItemId.length === 0) {
        return 'Ricetta: foodItemId non valido.'
      }
      if (!item.foodItemId.startsWith(USER_FOOD_ID_PREFIX)) {
        return 'Ricetta: foodItemId deve riferire un alimento utente.'
      }
      if (knownFoodIds && !knownFoodIds.has(item.foodItemId)) {
        return `Ricetta: alimento collegato inesistente «${item.foodItemId}».`
      }
      foodItemId = item.foodItemId
    }
    out.push({
      name: item.name.trim(),
      amount: item.amount.trim(),
      foodItemId,
    })
  }
  return out
}

/**
 * Validazione UserRecipe compatibile con il modello nutrizionale esistente.
 * Distingue ricette utente (prefisso id) dalle 32 built-in.
 */
export function validateUserRecipe(
  raw: unknown,
  opts?: {
    existingIds?: ReadonlySet<string>
    checkAtwater?: boolean
    knownFoodIds?: ReadonlySet<string>
  },
): { ok: true; value: UserRecipe } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!isObject(raw)) {
    return { ok: false, errors: ['Ricetta non valida: atteso un oggetto.'] }
  }

  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    errors.push('Ricetta: id obbligatorio.')
  } else {
    if (!raw.id.startsWith(USER_RECIPE_ID_PREFIX)) {
      errors.push(`Ricetta: id deve iniziare con «${USER_RECIPE_ID_PREFIX}».`)
    }
    if (isKnownMealId(raw.id)) {
      errors.push('Ricetta: id in collisione con una ricetta built-in.')
    }
    if (opts?.existingIds?.has(raw.id)) {
      errors.push(`Ricetta: id duplicato «${raw.id}».`)
    }
  }

  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push('Ricetta: nome obbligatorio.')
  }
  if (typeof raw.description !== 'string') {
    errors.push('Ricetta: description obbligatoria (stringa, anche vuota).')
  }

  const ingredients = parseIngredients(raw.ingredients, opts?.knownFoodIds)
  if (typeof ingredients === 'string') errors.push(ingredients)

  if (!isPositiveFinite(raw.servings) || !Number.isInteger(raw.servings)) {
    errors.push('Ricetta: servings deve essere intero ≥ 1.')
  }

  if (!Array.isArray(raw.steps) || !raw.steps.every((s) => typeof s === 'string')) {
    errors.push('Ricetta: steps deve essere un array di stringhe.')
  } else if (raw.steps.length === 0) {
    errors.push('Ricetta: almeno uno step di preparazione.')
  }

  if (!isNonNegFinite(raw.prepMinutes) || !Number.isInteger(raw.prepMinutes)) {
    errors.push('Ricetta: prepMinutes deve essere intero ≥ 0.')
  }

  const macros = parseMacros(raw.macros)
  if (typeof macros === 'string') errors.push(macros)

  if (typeof raw.category !== 'string' || raw.category.trim().length === 0) {
    errors.push('Ricetta: category obbligatoria.')
  }

  if (!STATUSES.includes(raw.status as UserRecipeStatus)) {
    errors.push('Ricetta: status non valido (draft|active|archived).')
  }

  if (!isIsoTimestamp(raw.createdAt)) errors.push('Ricetta: createdAt non valido.')
  if (!isIsoTimestamp(raw.updatedAt)) errors.push('Ricetta: updatedAt non valido.')
  if (raw.mediaAssetId !== undefined && typeof raw.mediaAssetId !== 'string') {
    errors.push('Ricetta: mediaAssetId non valido.')
  }

  if (
    opts?.checkAtwater !== false &&
    typeof macros !== 'string' &&
    errors.length === 0
  ) {
    const estimated = atwaterEstimatedKcal({ macros })
    const tol = atwaterToleranceKcal(macros.kcal)
    if (Math.abs(estimated - macros.kcal) > tol) {
      errors.push(
        `Ricetta: macros incoerenti con Atwater (dichiarate ${macros.kcal} kcal, stimate ${Math.round(estimated)}, tolleranza ±${tol}).`,
      )
    }
  }

  if (errors.length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      id: raw.id as string,
      name: (raw.name as string).trim(),
      description: raw.description as string,
      ingredients: ingredients as UserRecipeIngredient[],
      servings: raw.servings as number,
      steps: raw.steps as string[],
      prepMinutes: raw.prepMinutes as number,
      macros: macros as MacroTotals,
      category: (raw.category as string).trim(),
      status: raw.status as UserRecipeStatus,
      mediaAssetId:
        typeof raw.mediaAssetId === 'string' && raw.mediaAssetId.length > 0
          ? raw.mediaAssetId
          : undefined,
      createdAt: raw.createdAt as string,
      updatedAt: raw.updatedAt as string,
    },
  }
}

export function validateUserRecipeLibrary(
  raw: unknown,
  opts?: { knownFoodIds?: ReadonlySet<string> },
): { ok: true; value: UserRecipe[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(raw)) {
    return { ok: false, errors: ['userRecipeLibrary deve essere un array.'] }
  }
  const seen = new Set<string>()
  const out: UserRecipe[] = []
  const errors: string[] = []
  for (const item of raw) {
    const result = validateUserRecipe(item, {
      existingIds: seen,
      knownFoodIds: opts?.knownFoodIds,
    })
    if (!result.ok) {
      errors.push(...result.errors)
      continue
    }
    seen.add(result.value.id)
    out.push(result.value)
  }
  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, value: out }
}
