import { isKnownMealId } from '../../content/mealIds'
import {
  FOOD_CATEGORIES,
  USER_FOOD_ID_PREFIX,
  type FoodCategory,
  type FoodItem,
} from './types'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

export function isFoodCategory(value: unknown): value is FoodCategory {
  return typeof value === 'string' && (FOOD_CATEGORIES as readonly string[]).includes(value)
}

/**
 * Validazione strutturale FoodItem.
 * Non inventa valori nutrizionali: rifiuta campi assenti/non finiti.
 */
export function validateFoodItem(
  raw: unknown,
  opts?: { existingIds?: ReadonlySet<string> },
): { ok: true; value: FoodItem } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!isObject(raw)) {
    return { ok: false, errors: ['Alimento non valido: atteso un oggetto.'] }
  }

  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    errors.push('Alimento: id obbligatorio.')
  } else {
    if (!raw.id.startsWith(USER_FOOD_ID_PREFIX)) {
      errors.push(`Alimento: id deve iniziare con «${USER_FOOD_ID_PREFIX}».`)
    }
    if (isKnownMealId(raw.id)) {
      errors.push('Alimento: id in collisione con una ricetta built-in.')
    }
    if (opts?.existingIds?.has(raw.id)) {
      errors.push(`Alimento: id duplicato «${raw.id}».`)
    }
  }

  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push('Alimento: nome obbligatorio.')
  }

  if (!isFoodCategory(raw.category)) {
    errors.push('Alimento: categoria non valida.')
  }

  if (raw.description !== undefined && typeof raw.description !== 'string') {
    errors.push('Alimento: description deve essere stringa.')
  }

  for (const key of [
    'caloriesPer100g',
    'proteinPer100g',
    'carbsPer100g',
    'fatPer100g',
  ] as const) {
    if (!isNonNegFinite(raw[key])) {
      errors.push(`Alimento: ${key} deve essere numerico, finito e ≥ 0.`)
    }
  }

  if (!isIsoTimestamp(raw.createdAt)) {
    errors.push('Alimento: createdAt non valido.')
  }
  if (!isIsoTimestamp(raw.updatedAt)) {
    errors.push('Alimento: updatedAt non valido.')
  }
  if (raw.mediaAssetId !== undefined && typeof raw.mediaAssetId !== 'string') {
    errors.push('Alimento: mediaAssetId non valido.')
  }

  if (errors.length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      id: raw.id as string,
      name: (raw.name as string).trim(),
      category: raw.category as FoodCategory,
      description:
        typeof raw.description === 'string' ? raw.description : undefined,
      caloriesPer100g: raw.caloriesPer100g as number,
      proteinPer100g: raw.proteinPer100g as number,
      carbsPer100g: raw.carbsPer100g as number,
      fatPer100g: raw.fatPer100g as number,
      mediaAssetId:
        typeof raw.mediaAssetId === 'string' && raw.mediaAssetId.length > 0
          ? raw.mediaAssetId
          : undefined,
      createdAt: raw.createdAt as string,
      updatedAt: raw.updatedAt as string,
    },
  }
}

export function validateFoodLibrary(
  raw: unknown,
): { ok: true; value: FoodItem[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(raw)) {
    return { ok: false, errors: ['userFoodLibrary deve essere un array.'] }
  }
  const seen = new Set<string>()
  const out: FoodItem[] = []
  const errors: string[] = []
  for (const item of raw) {
    const result = validateFoodItem(item, { existingIds: seen })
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
