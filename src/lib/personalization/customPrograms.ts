import { isKnownMealId } from '../../content/mealIds'
import { EXERCISE_BY_ID, getActiveExercises } from '../../content/exerciseCatalog'
import { MEAL_PLAN_30 } from '../../content/mealPlan30'
import { WORKOUT_PLAN_30 } from '../../content/workoutPlan30'
import { evaluateProgramSafety } from '../../content/exerciseSafety'
import type { DayMealPlan, DayWorkoutPlan, Exercise, MealSlot } from '../../content/programTypes'
import { MEAL_SLOTS } from '../../content/programTypes'
import { validateWorkoutBlockDose } from '../../content/workoutDose'
import { toSafetyExercise } from './exerciseValidation'
import {
  USER_PROGRAM_ID_PREFIX,
  type CustomProgram,
  type CustomProgramMealDay,
  type CustomProgramStatus,
  type CustomProgramType,
  type CustomProgramWorkoutDay,
  type CustomWorkoutBlock,
  type ExerciseRef,
  type RecipeRef,
  type UserExercise,
  type UserRecipe,
  newUserProgramId,
} from './types'

function cloneJson<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

function nowIso(): string {
  return new Date().toISOString()
}

function mealIdToRef(id: string): RecipeRef {
  return { source: 'builtin', id }
}

function exerciseIdToRef(id: string): ExerciseRef {
  return { source: 'builtin', id }
}

function dayMealPlanToCustom(day: DayMealPlan): CustomProgramMealDay {
  const meals: CustomProgramMealDay['meals'] = {}
  const alternatives: CustomProgramMealDay['alternatives'] = {}
  for (const slot of MEAL_SLOTS) {
    const mealId = day.meals[slot]
    if (mealId) meals[slot] = mealIdToRef(mealId)
    const alts = day.alternatives[slot]
    if (alts?.length) alternatives[slot] = alts.map(mealIdToRef)
  }
  return {
    dayNumber: day.dayNumber,
    title: day.title,
    note: day.note,
    meals,
    alternatives,
  }
}

function dayWorkoutToCustom(day: DayWorkoutPlan): CustomProgramWorkoutDay {
  return {
    dayNumber: day.dayNumber,
    kind: day.kind,
    title: day.title,
    durationMinutes: day.durationMinutes,
    focus: day.focus,
    blocks: day.blocks.map(
      (b): CustomWorkoutBlock => ({
        exercise: exerciseIdToRef(b.exerciseId),
        sets: b.sets,
        reps: b.reps,
        restSeconds: b.restSeconds,
        durationMinutes: b.durationMinutes,
      }),
    ),
    cooldownNote: day.cooldownNote,
  }
}

export function createEmptyCustomProgram(
  input: {
    name: string
    description?: string
    type: CustomProgramType
    durationDays?: number
  },
  now: string = nowIso(),
): CustomProgram {
  return {
    id: newUserProgramId(),
    name: input.name.trim() || 'Programma senza nome',
    description: input.description?.trim() ?? '',
    type: input.type,
    status: 'draft',
    durationDays: input.durationDays ?? 30,
    nutritionDays: [],
    trainingDays: [],
    source: { kind: 'blank' },
    createdAt: now,
    updatedAt: now,
  }
}

/** Duplica MEAL_PLAN_30 in una copia utente. Il built-in resta immutato. */
export function duplicateBuiltinMealPlan(
  name = 'Il mio piano alimentare (copia)',
  now: string = nowIso(),
): CustomProgram {
  const nutritionDays = MEAL_PLAN_30.map(dayMealPlanToCustom)
  return {
    id: newUserProgramId(),
    name,
    description: 'Copia utente di MEAL_PLAN_30. Il piano originale non è modificato.',
    type: 'nutrition',
    status: 'draft',
    durationDays: 30,
    nutritionDays,
    trainingDays: [],
    source: { kind: 'builtin-meal-plan', id: 'MEAL_PLAN_30' },
    createdAt: now,
    updatedAt: now,
  }
}

/** Duplica WORKOUT_PLAN_30 in una copia utente. Il built-in resta immutato. */
export function duplicateBuiltinWorkoutPlan(
  name = 'Il mio piano allenamento (copia)',
  now: string = nowIso(),
): CustomProgram {
  const trainingDays = WORKOUT_PLAN_30.map(dayWorkoutToCustom)
  return {
    id: newUserProgramId(),
    name,
    description: 'Copia utente di WORKOUT_PLAN_30. Il piano originale non è modificato.',
    type: 'training',
    status: 'draft',
    durationDays: 30,
    nutritionDays: [],
    trainingDays,
    source: { kind: 'builtin-workout-plan', id: 'WORKOUT_PLAN_30' },
    createdAt: now,
    updatedAt: now,
  }
}

/** Duplica un programma utente. La sorgente non viene mutata. */
export function duplicateCustomProgram(
  source: CustomProgram,
  name?: string,
  now: string = nowIso(),
): CustomProgram {
  const copy = cloneJson(source)
  return {
    ...copy,
    id: newUserProgramId(),
    name: name?.trim() || `${source.name} (copia)`,
    status: 'draft',
    source: { kind: 'custom', id: source.id },
    createdAt: now,
    updatedAt: now,
  }
}

export function archiveCustomProgram(
  program: CustomProgram,
  now: string = nowIso(),
): CustomProgram {
  return { ...program, status: 'archived', updatedAt: now }
}

export type ProgramActivationContext = {
  userRecipes: UserRecipe[]
  userExercises: UserExercise[]
  clinicianClearedActivity: boolean | null
}

export type ProgramActivationResult =
  | { ok: true; value: CustomProgram }
  | { ok: false; errors: string[] }

function resolveRecipeRef(
  ref: RecipeRef,
  userRecipes: UserRecipe[],
): string | null {
  if (ref.source === 'builtin') {
    return isKnownMealId(ref.id) ? null : `Ricetta built-in sconosciuta «${ref.id}».`
  }
  if (!userRecipes.some((r) => r.id === ref.id && r.status === 'active')) {
    return `Ricetta utente assente o non active «${ref.id}».`
  }
  return null
}

function resolveExerciseRef(
  ref: ExerciseRef,
  userExercises: UserExercise[],
): string | null {
  if (ref.source === 'builtin') {
    const ex = EXERCISE_BY_ID[ref.id]
    if (!ex) return `Esercizio built-in sconosciuto «${ref.id}».`
    if (ex.status !== 'active') {
      return `Esercizio built-in non active «${ref.id}».`
    }
    return null
  }
  const ue = userExercises.find((e) => e.id === ref.id)
  if (!ue) return `Esercizio utente assente «${ref.id}».`
  if (ue.status !== 'active') {
    return `Esercizio utente non active «${ref.id}» (status=${ue.status}).`
  }
  return null
}

/**
 * Attiva un CustomProgram solo se supera le validazioni richieste.
 * Non modifica MEAL_PLAN_30 / WORKOUT_PLAN_30.
 */
export function activateCustomProgram(
  program: CustomProgram,
  ctx: ProgramActivationContext,
  now: string = nowIso(),
): ProgramActivationResult {
  const errors: string[] = []

  if (program.status === 'archived') {
    return { ok: false, errors: ['Un programma archiviato non può essere attivato.'] }
  }
  if (!program.name.trim()) errors.push('Nome programma obbligatorio.')
  if (!Number.isInteger(program.durationDays) || program.durationDays < 1) {
    errors.push('durationDays non valido.')
  }
  if (!program.id.startsWith(USER_PROGRAM_ID_PREFIX)) {
    errors.push('id programma non valido.')
  }

  const needsNutrition =
    program.type === 'nutrition' || program.type === 'combined'
  const needsTraining =
    program.type === 'training' || program.type === 'combined'

  if (needsNutrition) {
    if (program.nutritionDays.length === 0) {
      errors.push('Programma nutrizione: nessun giorno definito.')
    }
    for (const day of program.nutritionDays) {
      for (const slot of Object.keys(day.meals) as MealSlot[]) {
        const ref = day.meals[slot]
        if (!ref) continue
        const err = resolveRecipeRef(ref, ctx.userRecipes)
        if (err) errors.push(`Giorno ${day.dayNumber}/${slot}: ${err}`)
      }
      for (const slot of Object.keys(day.alternatives) as MealSlot[]) {
        for (const ref of day.alternatives[slot] ?? []) {
          const err = resolveRecipeRef(ref, ctx.userRecipes)
          if (err) errors.push(`Giorno ${day.dayNumber}/alt/${slot}: ${err}`)
        }
      }
    }
  }

  if (needsTraining) {
    if (ctx.clinicianClearedActivity !== true) {
      errors.push(
        'Attivazione training rifiutata: clinicianClearedActivity deve essere true.',
      )
    }
    if (program.trainingDays.length === 0) {
      errors.push('Programma training: nessun giorno definito.')
    }

    const catalog: Exercise[] = [
      ...getActiveExercises(),
      ...ctx.userExercises
        .filter((e) => e.status === 'active')
        .map(toSafetyExercise),
    ]
    const plan: DayWorkoutPlan[] = program.trainingDays.map((day) => ({
      dayNumber: day.dayNumber,
      kind: day.kind,
      title: day.title,
      durationMinutes: day.durationMinutes,
      focus: day.focus,
      cooldownNote: day.cooldownNote,
      blocks: day.blocks.map((b) => {
        const err = resolveExerciseRef(b.exercise, ctx.userExercises)
        if (err) errors.push(`Giorno ${day.dayNumber}: ${err}`)
        return {
          exerciseId: b.exercise.id,
          sets: b.sets,
          reps: b.reps,
          restSeconds: b.restSeconds,
          durationMinutes: b.durationMinutes,
        }
      }),
    }))

    for (const day of plan) {
      for (const block of day.blocks) {
        for (const doseErr of validateWorkoutBlockDose(block)) {
          errors.push(`Giorno ${day.dayNumber}: ${doseErr}`)
        }
      }
    }

    // Struttura giorni/blocchi sempre verificata; il check calendari 30 giorni
    // di evaluateProgramSafety resta solo per piani lunghi come il built-in.
    const byId = Object.fromEntries(catalog.map((e) => [e.id, e]))
    for (const day of plan) {
      if (!day.title?.trim()) {
        errors.push(`Giorno ${day.dayNumber}: titolo mancante`)
      }
      if (!(day.durationMinutes > 0)) {
        errors.push(`Giorno ${day.dayNumber}: durata non valida`)
      }
      if (!Array.isArray(day.blocks) || day.blocks.length === 0) {
        errors.push(`Giorno ${day.dayNumber}: nessun blocco esercizio`)
        continue
      }
      for (const block of day.blocks) {
        const ex = byId[block.exerciseId]
        if (!ex) {
          errors.push(
            `Giorno ${day.dayNumber}: esercizio inesistente «${block.exerciseId}»`,
          )
        } else if (ex.status !== 'active') {
          errors.push(
            `Giorno ${day.dayNumber}: esercizio non active «${block.exerciseId}»`,
          )
        }
      }
    }
    if (program.durationDays === 30 && plan.length === 30) {
      errors.push(...evaluateProgramSafety({ catalog, plan }))
    }
  }

  const unique = [...new Set(errors)]
  if (unique.length > 0) return { ok: false, errors: unique }

  return {
    ok: true,
    value: { ...program, status: 'active' satisfies CustomProgramStatus, updatedAt: now },
  }
}

/** Verifica che i piani built-in non siano mutati (deep freeze check via snapshot). */
export function assertBuiltinPlansUntouched(
  mealSnapshot: string,
  workoutSnapshot: string,
): void {
  if (JSON.stringify(MEAL_PLAN_30) !== mealSnapshot) {
    throw new Error('MEAL_PLAN_30 è stato mutato — vietato.')
  }
  if (JSON.stringify(WORKOUT_PLAN_30) !== workoutSnapshot) {
    throw new Error('WORKOUT_PLAN_30 è stato mutato — vietato.')
  }
}

export function snapshotBuiltinPlans(): {
  meal: string
  workout: string
} {
  return {
    meal: JSON.stringify(MEAL_PLAN_30),
    workout: JSON.stringify(WORKOUT_PLAN_30),
  }
}
