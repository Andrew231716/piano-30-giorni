/**
 * Raccolta e audit dei riferimenti MediaAsset nelle entità Schema 4.
 * Rimozione riferimento ≠ cancellazione fisica dell’asset.
 */

import type { AppState } from '../../types'
import type { FoodItem, UserExercise, UserRecipe } from '../personalization/types'
import { isMediaAssetId } from './mediaTypes'

export type MediaRefOwnerKind = 'food' | 'recipe' | 'exercise'

export type MediaRefOwner = {
  kind: MediaRefOwnerKind
  id: string
  name: string
  mediaAssetId: string
}

export function collectMediaReferences(state: {
  userFoodLibrary: FoodItem[]
  userRecipeLibrary: UserRecipe[]
  userExerciseLibrary: UserExercise[]
}): MediaRefOwner[] {
  const out: MediaRefOwner[] = []
  for (const f of state.userFoodLibrary) {
    if (f.mediaAssetId) {
      out.push({
        kind: 'food',
        id: f.id,
        name: f.name,
        mediaAssetId: f.mediaAssetId,
      })
    }
  }
  for (const r of state.userRecipeLibrary) {
    if (r.mediaAssetId) {
      out.push({
        kind: 'recipe',
        id: r.id,
        name: r.name,
        mediaAssetId: r.mediaAssetId,
      })
    }
  }
  for (const e of state.userExerciseLibrary) {
    if (e.mediaAssetId) {
      out.push({
        kind: 'exercise',
        id: e.id,
        name: e.name,
        mediaAssetId: e.mediaAssetId,
      })
    }
  }
  return out
}

export function referencedMediaAssetIds(state: {
  userFoodLibrary: FoodItem[]
  userRecipeLibrary: UserRecipe[]
  userExerciseLibrary: UserExercise[]
}): Set<string> {
  return new Set(
    collectMediaReferences(state)
      .map((r) => r.mediaAssetId)
      .filter((id) => typeof id === 'string' && id.length > 0),
  )
}

export function isMediaAssetReferenced(
  assetId: string,
  state: {
    userFoodLibrary: FoodItem[]
    userRecipeLibrary: UserRecipe[]
    userExerciseLibrary: UserExercise[]
  },
): boolean {
  return referencedMediaAssetIds(state).has(assetId)
}

export function ownersOfMediaAsset(
  assetId: string,
  state: {
    userFoodLibrary: FoodItem[]
    userRecipeLibrary: UserRecipe[]
    userExerciseLibrary: UserExercise[]
  },
): MediaRefOwner[] {
  return collectMediaReferences(state).filter((r) => r.mediaAssetId === assetId)
}

/**
 * Rimuove riferimenti orfani (ID che non esistono più in IndexedDB)
 * senza cancellare asset. Usato in recovery post-import fallito / audit.
 */
export function stripMissingMediaRefs<T extends AppState>(
  state: T,
  existingAssetIds: ReadonlySet<string>,
): T {
  const patchFood = state.userFoodLibrary.map((f) => {
    if (!f.mediaAssetId) return f
    if (existingAssetIds.has(f.mediaAssetId)) return f
    const { mediaAssetId: _drop, ...rest } = f
    void _drop
    return rest as FoodItem
  })
  const patchRecipe = state.userRecipeLibrary.map((r) => {
    if (!r.mediaAssetId) return r
    if (existingAssetIds.has(r.mediaAssetId)) return r
    const { mediaAssetId: _drop, ...rest } = r
    void _drop
    return rest as UserRecipe
  })
  const patchEx = state.userExerciseLibrary.map((e) => {
    if (!e.mediaAssetId) return e
    if (existingAssetIds.has(e.mediaAssetId)) return e
    const { mediaAssetId: _drop, ...rest } = e
    void _drop
    return rest as UserExercise
  })
  return {
    ...state,
    userFoodLibrary: patchFood,
    userRecipeLibrary: patchRecipe,
    userExerciseLibrary: patchEx,
  }
}

export type OrphanAudit = {
  orphanAssetIds: string[]
  danglingRefs: MediaRefOwner[]
  referencedIds: string[]
}

/**
 * Audit: asset presenti ma non referenziati + riferimenti verso ID assenti.
 * Non cancella nulla.
 */
export function auditMediaOrphans(
  assetIds: readonly string[],
  state: {
    userFoodLibrary: FoodItem[]
    userRecipeLibrary: UserRecipe[]
    userExerciseLibrary: UserExercise[]
  },
): OrphanAudit {
  const assetSet = new Set(assetIds)
  const refs = collectMediaReferences(state)
  const referenced = new Set(refs.map((r) => r.mediaAssetId))
  const orphanAssetIds = assetIds.filter((id) => !referenced.has(id))
  const danglingRefs = refs.filter(
    (r) => !assetSet.has(r.mediaAssetId) || !isMediaAssetId(r.mediaAssetId),
  )
  return {
    orphanAssetIds,
    danglingRefs,
    referencedIds: [...referenced],
  }
}
