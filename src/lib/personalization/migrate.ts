import type { AppState } from '../../types'
import { createEmptyPersonalizationLibraries, type PersonalizationLibraries } from './types'
import { parsePersonalizationLibrariesTolerant } from './parseLibraries'

type MigratableState = {
  profile: AppState['profile']
  weightEntries: AppState['weightEntries']
  waistEntries: AppState['waistEntries']
  dailyLogs: AppState['dailyLogs']
  cycleArchives: AppState['cycleArchives']
  program: AppState['program']
  userFoodLibrary?: unknown
  userRecipeLibrary?: unknown
  userExerciseLibrary?: unknown
  customPrograms?: unknown
}

/**
 * Migrazione deterministica schema ≤3 → schema 4.
 * - Preserva integralmente i dati precedenti
 * - Inizializza librerie e customPrograms vuoti se assenti
 * - Idempotente
 * - Non modifica progressi, peso, circonferenza, pasti o sessioni
 */
export function migrateStateToSchema4(state: MigratableState): AppState {
  const libs = parsePersonalizationLibrariesTolerant({
    userFoodLibrary: state.userFoodLibrary ?? [],
    userRecipeLibrary: state.userRecipeLibrary ?? [],
    userExerciseLibrary: state.userExerciseLibrary ?? [],
    customPrograms: state.customPrograms ?? [],
  })

  return {
    profile: {
      ...state.profile,
      schemaVersion: 4,
    },
    weightEntries: state.weightEntries,
    waistEntries: state.waistEntries,
    dailyLogs: state.dailyLogs,
    cycleArchives: state.cycleArchives,
    program: state.program,
    userFoodLibrary: libs.userFoodLibrary,
    userRecipeLibrary: libs.userRecipeLibrary,
    userExerciseLibrary: libs.userExerciseLibrary,
    customPrograms: libs.customPrograms,
  }
}

/** True se lo stato ha già le chiavi Schema 4 (anche vuote). */
export function hasSchema4Libraries(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false
  const o = raw as Record<string, unknown>
  return (
    Array.isArray(o.userFoodLibrary) &&
    Array.isArray(o.userRecipeLibrary) &&
    Array.isArray(o.userExerciseLibrary) &&
    Array.isArray(o.customPrograms)
  )
}

export function emptyLibrariesOrParse(
  raw: unknown,
): PersonalizationLibraries {
  if (!hasSchema4Libraries(raw)) {
    return createEmptyPersonalizationLibraries()
  }
  return parsePersonalizationLibrariesTolerant(raw)
}
