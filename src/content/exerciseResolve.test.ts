import { describe, expect, it } from 'vitest'
import { WORKOUT_PLAN_30 } from './workoutPlan30'
import {
  getActiveTrainingProgram,
  resolveExerciseById,
  resolveWorkoutDayPlan,
} from './exerciseResolve'
import {
  createEmptyCustomProgram,
  duplicateBuiltinWorkoutPlan,
} from '../lib/personalization/customPrograms'
import {
  activateUserExercise,
  createDraftUserExercise,
  submitUserExerciseForReview,
} from '../lib/personalization/exerciseValidation'
import type { CustomProgram, UserExercise } from '../lib/personalization/types'

const ALL_CONSTRAINTS = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
] as const

function activeUserExercise(): UserExercise {
  const draft = createDraftUserExercise({
    name: 'Respiro muro',
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: [
      'Siediti con la schiena al muro senza torcere.',
      'Respira lentamente senza salti né corsa.',
    ],
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL_CONSTRAINTS],
    safetyNotes: [
      'Niente salti, carichi, torsioni, crunch o corsa.',
      'Solo corpo libero; fermati al minimo fastidio.',
    ],
  })
  if (!draft.ok) throw new Error(draft.errors.join('; '))
  const reviewed = submitUserExerciseForReview(draft.value)
  if (!reviewed.ok) throw new Error(reviewed.errors.join('; '))
  const active = activateUserExercise(reviewed.value, {
    clinicianClearedActivity: true,
  })
  if (!active.ok) throw new Error(active.errors.join('; '))
  return active.value
}

describe('exerciseResolve', () => {
  it('risolve built-in active e ignora pending', () => {
    const walk = resolveExerciseById('walk-easy')
    expect(walk?.status).toBe('active')
    const pending = resolveExerciseById('bird-dog')
    expect(pending).toBeUndefined()
    expect(
      resolveExerciseById('bird-dog', [], { includeNonActive: true })?.status,
    ).toBe('pending_review')
  })

  it('non espone user exercise draft nella sessione', () => {
    const draft = createDraftUserExercise({
      name: 'Bozza',
      description: 'desc',
      instructions: ['passo'],
      equipment: 'nessuna',
      difficulty: 'facile',
      constraintsRespected: [...ALL_CONSTRAINTS],
      safetyNotes: ['ok'],
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(resolveExerciseById(draft.value.id, [draft.value])).toBeUndefined()
    // Exercise.status built-in type mappa non-active → pending_review
    expect(
      resolveExerciseById(draft.value.id, [draft.value], {
        includeNonActive: true,
      })?.status,
    ).toBe('pending_review')
  })

  it('usa CustomProgram active al posto del built-in', () => {
    const builtin = resolveWorkoutDayPlan(1, [])
    expect(builtin.source).toBe('builtin')
    expect(builtin.plan?.dayNumber).toBe(1)

    const copy = duplicateBuiltinWorkoutPlan()
    const activated: CustomProgram = { ...copy, status: 'active' }
    const custom = resolveWorkoutDayPlan(1, [activated])
    expect(custom.source).toBe('custom')
    expect(custom.programId).toBe(activated.id)
    expect(custom.plan?.blocks.length).toBe(
      WORKOUT_PLAN_30[0]!.blocks.length,
    )

    // Mutare il custom non muta il built-in
    activated.trainingDays[0]!.title = 'MUTATED-CUSTOM'
    expect(WORKOUT_PLAN_30[0]!.title).not.toBe('MUTATED-CUSTOM')
  })

  it('getActiveTrainingProgram ignora programmi vuoti o nutrizione', () => {
    const empty = createEmptyCustomProgram({
      name: 'x',
      type: 'training',
    })
    empty.status = 'active'
    expect(getActiveTrainingProgram([empty])).toBeUndefined()

    const userEx = activeUserExercise()
    const withDay: CustomProgram = {
      ...empty,
      trainingDays: [
        {
          dayNumber: 1,
          kind: 'activity',
          title: 'G1',
          durationMinutes: 10,
          focus: 'test',
          cooldownNote: 'ok',
          blocks: [
            {
              exercise: { source: 'user', id: userEx.id },
              sets: 2,
              reps: '8',
            },
          ],
        },
      ],
    }
    expect(getActiveTrainingProgram([withDay])?.id).toBe(withDay.id)
  })
})
