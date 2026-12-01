import type { FoodCategory } from '../personalization/types'
import type { FoodSuggestion, StagedFoodDraft } from './types'

export function suggestionToStaged(
  s: FoodSuggestion,
  amount = '100 g',
): StagedFoodDraft {
  return {
    stagingKey: `stage:${s.key}:${Math.random().toString(36).slice(2, 9)}`,
    name: s.name,
    category: s.category,
    description: s.provenanceNote,
    caloriesPer100g: s.caloriesPer100g,
    proteinPer100g: s.proteinPer100g,
    carbsPer100g: s.carbsPer100g,
    fatPer100g: s.fatPer100g,
    amount,
    plateImageFile: s.plateImageFile,
  }
}

/** Dedup prudente: stesso nome (casefold) → tieni il primo / esistente. */
export function mergeStagedFoods(
  current: StagedFoodDraft[],
  incoming: StagedFoodDraft[],
): StagedFoodDraft[] {
  const out = [...current]
  const names = new Set(out.map((s) => s.name.trim().toLowerCase()))
  for (const item of incoming) {
    const n = item.name.trim().toLowerCase()
    if (!n || names.has(n)) continue
    names.add(n)
    out.push(item)
  }
  return out
}

export type PersistFoodInput = {
  name: string
  category: FoodCategory
  description?: string
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  mediaAssetId?: string
  id?: string
}

/**
 * Risolve staged → FoodItem id al salvataggio ricetta.
 * Non sovrascrive esistenti con dati meno completi: se match per nome, riusa id.
 */
export function resolveStagedAgainstLibrary(
  staged: StagedFoodDraft[],
  library: Array<{ id: string; name: string }>,
): Array<StagedFoodDraft & { existingFoodItemId?: string }> {
  const byName = new Map(
    library.map((f) => [f.name.trim().toLowerCase(), f.id]),
  )
  return staged.map((s) => {
    const existing = byName.get(s.name.trim().toLowerCase())
    return existing ? { ...s, existingFoodItemId: existing } : s
  })
}
