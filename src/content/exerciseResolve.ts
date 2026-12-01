/**
 * Risoluzione esercizi: catalogo built-in ∪ userExerciseLibrary.
 * Piano giornaliero: CustomProgram training active, altrimenti WORKOUT_PLAN_30.
 */

import { EXERCISE_BY_ID, getActiveExercises } from './exerciseCatalog'
import { getWorkoutDay } from './workoutPlan30'
import type { DayWorkoutPlan, Exercise, WorkoutBlock } from './programTypes'
import type {
  CustomProgram,
  CustomProgramWorkoutDay,
  UserExercise,
} from '../lib/personalization/types'
import { isUserExerciseId } from '../lib/personalization/types'
import { toSafetyExercise } from '../lib/personalization/exerciseValidation'

export function resolveExerciseById(
  id: string,
  userExercises: UserExercise[] = [],
  opts?: { includeNonActive?: boolean },
): Exercise | undefined {
  const builtin = EXERCISE_BY_ID[id]
  if (builtin) {
    if (!opts?.includeNonActive && builtin.status !== 'active') return undefined
    return builtin
  }
  if (!isUserExerciseId(id)) return undefined
  const ue = userExercises.find((e) => e.id === id)
  if (!ue) return undefined
  if (!opts?.includeNonActive && ue.status !== 'active') return undefined
  return toSafetyExercise(ue)
}

export function listAllActiveExercises(
  userExercises: UserExercise[],
): Exercise[] {
  const personal = userExercises
    .filter((e) => e.status === 'active')
    .map(toSafetyExercise)
  return [...getActiveExercises(), ...personal]
}

/** Programma training utente attivo (al più uno “in uso”). */
export function getActiveTrainingProgram(
  programs: CustomProgram[],
): CustomProgram | undefined {
  return programs.find(
    (p) =>
      p.status === 'active' &&
      (p.type === 'training' || p.type === 'combined') &&
      p.trainingDays.length > 0,
  )
}

function customDayToPlan(day: CustomProgramWorkoutDay): DayWorkoutPlan {
  return {
    dayNumber: day.dayNumber,
    kind: day.kind,
    title: day.title,
    durationMinutes: day.durationMinutes,
    focus: day.focus,
    cooldownNote: day.cooldownNote,
    blocks: day.blocks.map(
      (b): WorkoutBlock => ({
        exerciseId: b.exercise.id,
        sets: b.sets,
        reps: b.reps,
        restSeconds: b.restSeconds,
        durationMinutes: b.durationMinutes,
      }),
    ),
  }
}

/**
 * Piano del giorno: se esiste un CustomProgram training active usa quello,
 * altrimenti il built-in immutabile.
 */
export function resolveWorkoutDayPlan(
  dayNumber: number,
  customPrograms: CustomProgram[],
): { plan: DayWorkoutPlan | undefined; source: 'builtin' | 'custom'; programId?: string } {
  const active = getActiveTrainingProgram(customPrograms)
  if (active) {
    const day = active.trainingDays.find((d) => d.dayNumber === dayNumber)
    return {
      plan: day ? customDayToPlan(day) : undefined,
      source: 'custom',
      programId: active.id,
    }
  }
  return { plan: getWorkoutDay(dayNumber), source: 'builtin' }
}

/** Esercizi referenziati da programmi custom (per blocco delete/archivio). */
export function findProgramsReferencingExercise(
  exerciseId: string,
  programs: CustomProgram[],
): { id: string; name: string }[] {
  return programs
    .filter((p) =>
      p.trainingDays.some((d) =>
        d.blocks.some((b) => b.exercise.id === exerciseId),
      ),
    )
    .map((p) => ({ id: p.id, name: p.name }))
}

/** Ricette referenziate da programmi custom nutrizione. */
export function findProgramsReferencingRecipe(
  recipeId: string,
  programs: CustomProgram[],
): { id: string; name: string }[] {
  return programs
    .filter((p) =>
      p.nutritionDays.some((d) => {
        const inMeals = Object.values(d.meals).some((ref) => ref?.id === recipeId)
        const inAlts = Object.values(d.alternatives).some((list) =>
          (list ?? []).some((ref) => ref.id === recipeId),
        )
        return inMeals || inAlts
      }),
    )
    .map((p) => ({ id: p.id, name: p.name }))
}

/** Override pasti che puntano a una ricetta. */
export function findMealOverridesReferencingRecipe(
  recipeId: string,
  overrides: Record<string, Partial<Record<string, string>>>,
): string[] {
  const dates: string[] = []
  for (const [date, slots] of Object.entries(overrides)) {
    if (Object.values(slots).some((id) => id === recipeId)) {
      dates.push(date)
    }
  }
  return dates
}
