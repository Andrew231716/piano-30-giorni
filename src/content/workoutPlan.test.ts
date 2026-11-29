import { describe, expect, it } from 'vitest'
import {
  EXERCISE_CATALOG,
  getActiveExercises,
  getPendingExercises,
} from './exerciseCatalog'
import { assertActiveProgramSafety } from './exerciseSafety'
import { WORKOUT_PLAN_30 } from './workoutPlan30'

describe('programma attività 30 giorni', () => {
  it('ha calendario di 30 giorni con attività e recupero', () => {
    expect(WORKOUT_PLAN_30).toHaveLength(30)
    expect(WORKOUT_PLAN_30.some((d) => d.kind === 'activity')).toBe(true)
    expect(WORKOUT_PLAN_30.some((d) => d.kind === 'recovery')).toBe(true)
    expect(WORKOUT_PLAN_30.every((d) => d.durationMinutes > 0)).toBe(true)
    expect(WORKOUT_PLAN_30.every((d) => d.blocks.length > 0)).toBe(true)
  })

  it('nessun esercizio vietato nel programma attivo', () => {
    expect(assertActiveProgramSafety()).toEqual([])
  })

  it('catalogo: esercizi attivi e in attesa di verifica', () => {
    expect(getActiveExercises().length).toBeGreaterThanOrEqual(10)
    expect(getPendingExercises().length).toBeGreaterThanOrEqual(1)
    for (const ex of getActiveExercises()) {
      expect(ex.constraintsRespected).toEqual(
        expect.arrayContaining([
          'no-jump',
          'no-load',
          'no-twist',
          'no-crunch',
          'no-run',
          'bodyweight-only',
        ]),
      )
      expect(ex.safetyNotes.length).toBeGreaterThan(0)
      expect(ex.instructions.length).toBeGreaterThan(0)
    }
  })

  it('id esercizi stabili e unici', () => {
    const ids = EXERCISE_CATALOG.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
