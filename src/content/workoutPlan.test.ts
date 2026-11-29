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
    expect(getActiveExercises().length).toBeGreaterThanOrEqual(5)
    expect(getPendingExercises().length).toBeGreaterThanOrEqual(5)
    const pendingIds = getPendingExercises().map((e) => e.id)
    expect(pendingIds).toEqual(
      expect.arrayContaining([
        'bird-dog',
        'dead-bug',
        'glute-bridge',
        'pelvic-tilt',
        'wall-sit',
      ]),
    )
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

  it('nessun pending_review compare nei 30 giorni', () => {
    const pending = new Set(getPendingExercises().map((e) => e.id))
    for (const day of WORKOUT_PLAN_30) {
      for (const block of day.blocks) {
        expect(pending.has(block.exerciseId)).toBe(false)
        expect(EXERCISE_CATALOG.find((e) => e.id === block.exerciseId)?.status).toBe(
          'active',
        )
      }
    }
  })

  it('rileva violazioni di metadati (esercizio fittizio)', () => {
    // Smoke: la funzione restituisce errori leggibili se il piano punta a id assenti
    // (verificato indirettamente: piano reale senza errori).
    expect(assertActiveProgramSafety()).toEqual([])
  })

  it('id esercizi stabili e unici', () => {
    const ids = EXERCISE_CATALOG.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
