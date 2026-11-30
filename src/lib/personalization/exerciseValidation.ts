import { EXERCISE_BY_ID } from '../../content/exerciseCatalog'
import {
  validateExerciseMetadata,
  type SafetyCatalogIndex,
} from '../../content/exerciseSafety'
import type { Exercise, ExerciseConstraint } from '../../content/programTypes'
import {
  USER_EXERCISE_ID_PREFIX,
  type UserExercise,
  type UserExerciseDifficulty,
  type UserExerciseStatus,
} from './types'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

const STATUSES: UserExerciseStatus[] = ['draft', 'pending_review', 'active']
const DIFFICULTIES: UserExerciseDifficulty[] = ['facile', 'moderato']

const REQUIRED_CONSTRAINTS: ExerciseConstraint[] = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
]

function isConstraint(value: unknown): value is ExerciseConstraint {
  return typeof value === 'string' && (REQUIRED_CONSTRAINTS as string[]).includes(value)
}

/** Mappa UserExercise → Exercise per riuso di validateExerciseMetadata. */
export function toSafetyExercise(ex: UserExercise): Exercise {
  const status: Exercise['status'] =
    ex.status === 'active' ? 'active' : 'pending_review'
  return {
    id: ex.id,
    name: ex.name,
    description: ex.description,
    instructions: ex.instructions,
    difficulty: ex.difficulty,
    constraintsRespected: ex.constraintsRespected,
    safetyNotes: ex.safetyNotes,
    status,
    alternativeId: ex.alternativeId,
    defaultSets: ex.sets,
    defaultReps: ex.reps,
  }
}

export function validateUserExercise(
  raw: unknown,
  opts?: {
    existingIds?: ReadonlySet<string>
    /** Se true, richiede metadati safety completi (pending_review/active). */
    requireSafety?: boolean
  },
): { ok: true; value: UserExercise } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!isObject(raw)) {
    return { ok: false, errors: ['Esercizio non valido: atteso un oggetto.'] }
  }

  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    errors.push('Esercizio: id obbligatorio.')
  } else {
    if (!raw.id.startsWith(USER_EXERCISE_ID_PREFIX)) {
      errors.push(`Esercizio: id deve iniziare con «${USER_EXERCISE_ID_PREFIX}».`)
    }
    if (EXERCISE_BY_ID[raw.id]) {
      errors.push('Esercizio: id in collisione con un esercizio built-in.')
    }
    if (opts?.existingIds?.has(raw.id)) {
      errors.push(`Esercizio: id duplicato «${raw.id}».`)
    }
  }

  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push('Esercizio: nome obbligatorio.')
  }
  if (typeof raw.description !== 'string' || raw.description.trim().length === 0) {
    errors.push('Esercizio: description obbligatoria.')
  }

  if (
    !Array.isArray(raw.instructions) ||
    !raw.instructions.every((s) => typeof s === 'string') ||
    raw.instructions.length === 0
  ) {
    errors.push('Esercizio: instructions deve essere un array non vuoto di stringhe.')
  }

  if (
    raw.durationMinutes !== undefined &&
    !(typeof raw.durationMinutes === 'number' && Number.isFinite(raw.durationMinutes) && raw.durationMinutes >= 0)
  ) {
    errors.push('Esercizio: durationMinutes non valido.')
  }
  if (
    raw.sets !== undefined &&
    !(typeof raw.sets === 'number' && Number.isInteger(raw.sets) && raw.sets >= 0)
  ) {
    errors.push('Esercizio: sets non valido.')
  }
  if (raw.reps !== undefined && typeof raw.reps !== 'string') {
    errors.push('Esercizio: reps deve essere stringa.')
  }
  if (typeof raw.equipment !== 'string') {
    errors.push('Esercizio: equipment obbligatorio (stringa, anche «nessuna»).')
  }
  if (!DIFFICULTIES.includes(raw.difficulty as UserExerciseDifficulty)) {
    errors.push('Esercizio: difficulty non valida (facile|moderato).')
  }
  if (!STATUSES.includes(raw.status as UserExerciseStatus)) {
    errors.push('Esercizio: status non valido (draft|pending_review|active).')
  }

  if (!Array.isArray(raw.constraintsRespected)) {
    errors.push('Esercizio: constraintsRespected obbligatorio.')
  } else if (!raw.constraintsRespected.every(isConstraint)) {
    errors.push('Esercizio: constraintsRespected contiene valori non ammessi.')
  }

  if (!Array.isArray(raw.safetyNotes) || !raw.safetyNotes.every((s) => typeof s === 'string')) {
    errors.push('Esercizio: safetyNotes deve essere un array di stringhe.')
  }

  if (raw.alternativeId !== undefined && typeof raw.alternativeId !== 'string') {
    errors.push('Esercizio: alternativeId non valido.')
  }

  if (!isIsoTimestamp(raw.createdAt)) errors.push('Esercizio: createdAt non valido.')
  if (!isIsoTimestamp(raw.updatedAt)) errors.push('Esercizio: updatedAt non valido.')

  if (errors.length > 0) return { ok: false, errors }

  const value: UserExercise = {
    id: raw.id as string,
    name: (raw.name as string).trim(),
    description: (raw.description as string).trim(),
    instructions: raw.instructions as string[],
    durationMinutes:
      typeof raw.durationMinutes === 'number' ? raw.durationMinutes : undefined,
    sets: typeof raw.sets === 'number' ? raw.sets : undefined,
    reps: typeof raw.reps === 'string' ? raw.reps : undefined,
    equipment: raw.equipment as string,
    difficulty: raw.difficulty as UserExerciseDifficulty,
    constraintsRespected: raw.constraintsRespected as ExerciseConstraint[],
    safetyNotes: raw.safetyNotes as string[],
    status: raw.status as UserExerciseStatus,
    alternativeId: typeof raw.alternativeId === 'string' ? raw.alternativeId : undefined,
    createdAt: raw.createdAt as string,
    updatedAt: raw.updatedAt as string,
  }

  const requireSafety =
    opts?.requireSafety === true ||
    value.status === 'pending_review' ||
    value.status === 'active'

  if (requireSafety) {
    const catalog: SafetyCatalogIndex = { ...EXERCISE_BY_ID }
    catalog[value.id] = toSafetyExercise(value)
    if (value.alternativeId && EXERCISE_BY_ID[value.alternativeId]) {
      // ok — builtin alternative
    }
    const safetyErrors = validateExerciseMetadata(toSafetyExercise(value), catalog)
    if (safetyErrors.length > 0) {
      return { ok: false, errors: safetyErrors }
    }
  }

  return { ok: true, value }
}

export function validateUserExerciseLibrary(
  raw: unknown,
): { ok: true; value: UserExercise[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(raw)) {
    return { ok: false, errors: ['userExerciseLibrary deve essere un array.'] }
  }
  const seen = new Set<string>()
  const out: UserExercise[] = []
  const errors: string[] = []
  for (const item of raw) {
    const result = validateUserExercise(item, { existingIds: seen })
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

export type ExerciseTransitionResult =
  | { ok: true; value: UserExercise }
  | { ok: false; errors: string[] }

/**
 * Nuovo esercizio: sempre draft. Non diventa mai active automaticamente.
 */
export function createDraftUserExercise(
  input: Omit<UserExercise, 'id' | 'status' | 'createdAt' | 'updatedAt'> & {
    id?: string
  },
  now: string = new Date().toISOString(),
): ExerciseTransitionResult {
  const candidate: UserExercise = {
    ...input,
    id: input.id ?? `${USER_EXERCISE_ID_PREFIX}${crypto.randomUUID()}`,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  }
  return validateUserExercise(candidate, { requireSafety: false })
}

/** draft → pending_review (richiede safety metadata). */
export function submitUserExerciseForReview(
  exercise: UserExercise,
  now: string = new Date().toISOString(),
): ExerciseTransitionResult {
  if (exercise.status !== 'draft') {
    return { ok: false, errors: ['Solo esercizi draft possono passare a pending_review.'] }
  }
  return validateUserExercise(
    { ...exercise, status: 'pending_review', updatedAt: now },
    { requireSafety: true },
  )
}

/**
 * pending_review → active.
 * Richiede exerciseSafety + clinicianClearedActivity === true.
 * Non aggirare le protezioni esistenti.
 */
export function activateUserExercise(
  exercise: UserExercise,
  health: { clinicianClearedActivity: boolean | null },
  now: string = new Date().toISOString(),
): ExerciseTransitionResult {
  if (exercise.status !== 'pending_review') {
    return {
      ok: false,
      errors: ['Solo esercizi pending_review possono diventare active.'],
    }
  }
  if (health.clinicianClearedActivity !== true) {
    return {
      ok: false,
      errors: [
        'Attivazione rifiutata: clinicianClearedActivity deve essere true (nessun bypass).',
      ],
    }
  }
  const validated = validateUserExercise(
    { ...exercise, status: 'active', updatedAt: now },
    { requireSafety: true },
  )
  return validated
}
