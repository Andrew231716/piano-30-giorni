import type { Exercise, WorkoutBlock } from './programTypes'

export type ExerciseDoseKind =
  | 'duration-minutes'
  | 'reps'
  | 'timed-seconds'
  | 'breaths'
  | 'bilateral-reps'

/** Classificazione del dosaggio atteso per esercizio attivo. */
export function doseKindForExercise(exerciseId: string): ExerciseDoseKind {
  switch (exerciseId) {
    case 'walk-easy':
      return 'duration-minutes'
    case 'diaphragm-breath':
      return 'breaths'
    case 'march-spot':
      return 'timed-seconds'
    case 'heel-slides':
      return 'bilateral-reps'
    case 'shoulder-rolls':
      return 'reps'
    case 'wall-push':
    case 'chair-sit':
    default:
      return 'reps'
  }
}

export function formatWorkoutBlockDose(
  block: WorkoutBlock,
  exercise?: Pick<Exercise, 'defaultSets' | 'defaultReps'>,
): string {
  if (block.durationMinutes != null && block.durationMinutes > 0) {
    return `${block.durationMinutes} min`
  }
  const sets = block.sets ?? exercise?.defaultSets ?? 1
  const reps = block.reps ?? exercise?.defaultReps ?? ''
  if (!reps) return sets > 1 ? `${sets} serie` : ''
  if (/respiri|secondi|avanti/i.test(reps) && sets <= 1) {
    return reps
  }
  return `${sets}× ${reps}`
}

/** Errori di coerenza dosaggio blocco ↔ esercizio. */
export function validateWorkoutBlockDose(block: WorkoutBlock): string[] {
  const errors: string[] = []
  const kind = doseKindForExercise(block.exerciseId)
  const reps = block.reps ?? ''

  if (kind === 'duration-minutes') {
    if (!(block.durationMinutes != null && block.durationMinutes > 0)) {
      errors.push(`${block.exerciseId}: manca durata in minuti`)
    }
    if (reps && /lato/i.test(reps)) {
      errors.push(`${block.exerciseId}: ripetizioni «per lato» non coerenti con la camminata`)
    }
  }

  if (kind === 'breaths') {
    if (!/respir/i.test(reps)) {
      errors.push(`${block.exerciseId}: indicare il numero di respiri/cicli`)
    }
    if (/lato/i.test(reps)) {
      errors.push(`${block.exerciseId}: «per lato» non coerente con la respirazione`)
    }
  }

  if (kind === 'timed-seconds') {
    if (!/secondi|min/i.test(reps) && block.durationMinutes == null) {
      errors.push(`${block.exerciseId}: indicare una durata in secondi`)
    }
    if (/lato/i.test(reps)) {
      errors.push(`${block.exerciseId}: «per lato» non coerente con la marcia sul posto`)
    }
  }

  if (kind === 'reps') {
    if (!reps.trim()) {
      errors.push(`${block.exerciseId}: mancano le ripetizioni`)
    }
    if (/secondi/i.test(reps)) {
      errors.push(
        `${block.exerciseId}: durata in secondi non coerente (attese ripetizioni)`,
      )
    }
    if (/lato/i.test(reps) && block.exerciseId !== 'heel-slides') {
      // wall-push / chair-sit non sono bilaterali alternati
      if (block.exerciseId === 'wall-push' || block.exerciseId === 'chair-sit') {
        errors.push(`${block.exerciseId}: «per lato» non coerente`)
      }
    }
  }

  if (kind === 'bilateral-reps') {
    if (!reps.trim()) {
      errors.push(`${block.exerciseId}: mancano le ripetizioni`)
    }
  }

  return errors
}
