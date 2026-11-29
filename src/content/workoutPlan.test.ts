import { describe, expect, it } from 'vitest'
import {
  EXERCISE_CATALOG,
  EXERCISE_BY_ID,
  getActiveExercises,
  getPendingExercises,
} from './exerciseCatalog'
import {
  assertActiveProgramSafety,
  evaluateProgramSafety,
  validateExerciseMetadata,
} from './exerciseSafety'
import {
  formatWorkoutBlockDose,
  validateWorkoutBlockDose,
} from './workoutDose'
import { WORKOUT_PLAN_30 } from './workoutPlan30'
import type { DayWorkoutPlan, Exercise } from './programTypes'

const baseActive: Exercise = {
  id: 'safe-walk',
  name: 'Camminata di prova',
  description: 'Camminata senza corsa né salti.',
  instructions: ['Mantieni un ritmo confortevole.'],
  difficulty: 'facile',
  constraintsRespected: [
    'no-jump',
    'no-load',
    'no-twist',
    'no-crunch',
    'no-run',
    'bodyweight-only',
  ],
  safetyNotes: ['Interrompi se compaiono sintomi.'],
  status: 'active',
}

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
  })

  it('nessun pending_review compare nei 30 giorni', () => {
    const pending = new Set(getPendingExercises().map((e) => e.id))
    for (const day of WORKOUT_PLAN_30) {
      for (const block of day.blocks) {
        expect(pending.has(block.exerciseId)).toBe(false)
        expect(EXERCISE_BY_ID[block.exerciseId]?.status).toBe('active')
      }
    }
  })

  it('tutti i blocchi hanno dosaggi coerenti con l’esercizio', () => {
    const errors: string[] = []
    for (const day of WORKOUT_PLAN_30) {
      for (const block of day.blocks) {
        errors.push(
          ...validateWorkoutBlockDose(block).map(
            (e) => `Giorno ${day.dayNumber}: ${e}`,
          ),
        )
      }
    }
    expect(errors).toEqual([])
  })

  it('nessuna duplicazione non autorizzata dello stesso esercizio nel giorno', () => {
    // Duplicati involontari da remap (march-spot, chair-sit) non ammessi.
    for (const day of WORKOUT_PLAN_30) {
      const ids = day.blocks.map((b) => b.exerciseId)
      expect(new Set(ids).size, `Giorno ${day.dayNumber}: ${ids.join(',')}`).toBe(
        ids.length,
      )
    }
  })

  it('formatWorkoutBlockDose produce etichette leggibili', () => {
    expect(
      formatWorkoutBlockDose({
        exerciseId: 'walk-easy',
        durationMinutes: 20,
      }),
    ).toBe('20 min')
    expect(
      formatWorkoutBlockDose({
        exerciseId: 'diaphragm-breath',
        sets: 1,
        reps: '8 respiri',
      }),
    ).toBe('8 respiri')
    expect(
      formatWorkoutBlockDose({
        exerciseId: 'wall-push',
        sets: 2,
        reps: '8-10',
      }),
    ).toBe('2× 8-10')
  })

  it('id esercizi stabili e unici', () => {
    const ids = EXERCISE_CATALOG.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('evaluateProgramSafety — casi artificiali', () => {
  const fullPlan = (override?: Partial<DayWorkoutPlan>): DayWorkoutPlan[] =>
    Array.from({ length: 30 }, (_, i) => ({
      dayNumber: i + 1,
      kind: 'activity' as const,
      title: `G${i + 1}`,
      durationMinutes: 20,
      focus: 't',
      blocks: [{ exerciseId: 'safe-walk', durationMinutes: 15 }],
      cooldownNote: 'ok',
      ...override,
      ...(override?.dayNumber != null ? {} : { dayNumber: i + 1 }),
    }))

  it('rileva esercizio inesistente nel piano', () => {
    const errors = evaluateProgramSafety({
      catalog: [baseActive],
      plan: fullPlan({
        blocks: [{ exerciseId: 'ghost-ex', durationMinutes: 10 }],
      }),
    })
    expect(errors.some((e) => /inesistente/.test(e))).toBe(true)
  })

  it('rileva pending_review nel piano', () => {
    const pending: Exercise = {
      ...baseActive,
      id: 'pending-x',
      status: 'pending_review',
    }
    const errors = evaluateProgramSafety({
      catalog: [baseActive, pending],
      plan: fullPlan({
        blocks: [{ exerciseId: 'pending-x', durationMinutes: 10 }],
      }),
    })
    expect(errors.some((e) => /non attivo/.test(e))).toBe(true)
  })

  it('rileva esercizio senza metadati obbligatori', () => {
    const broken = {
      ...baseActive,
      id: 'broken',
      instructions: [],
      safetyNotes: [],
    }
    const errors = validateExerciseMetadata(broken)
    expect(errors.some((e) => /istruzioni mancanti/.test(e))).toBe(true)
    expect(errors.some((e) => /note di sicurezza/.test(e))).toBe(true)
  })

  it('rileva istruzioni con indicazioni vietate', () => {
    const bad: Exercise = {
      ...baseActive,
      id: 'jumping',
      name: 'Salto libero',
      instructions: ['Esegui salti sul posto.'],
    }
    const errors = validateExerciseMetadata(bad)
    expect(errors.length).toBeGreaterThan(0)
  })

  it('rileva contraddizione no-twist vs istruzioni', () => {
    const bad: Exercise = {
      ...baseActive,
      id: 'twist-bad',
      name: 'Controllo',
      instructions: ['Torci il busto a destra e sinistra.'],
    }
    expect(
      validateExerciseMetadata(bad).some((e) => /contraddizione no-twist/.test(e)),
    ).toBe(true)
  })

  it('rileva alternativeId inesistente', () => {
    const bad: Exercise = {
      ...baseActive,
      id: 'alt-miss',
      alternativeId: 'no-such',
    }
    expect(
      validateExerciseMetadata(bad, { 'alt-miss': bad }).some((e) =>
        /alternativeId sconosciuto/.test(e),
      ),
    ).toBe(true)
  })

  it('rileva giorno mancante o duplicato', () => {
    const plan = fullPlan()
    plan[0] = { ...plan[0], dayNumber: 2 }
    const errors = evaluateProgramSafety({
      catalog: [baseActive],
      plan,
    })
    expect(errors.some((e) => /duplicat|manca/i.test(e))).toBe(true)
  })

  it('esercizio attivo corretto → nessun errore sul metadato', () => {
    expect(validateExerciseMetadata(baseActive, { 'safe-walk': baseActive })).toEqual(
      [],
    )
  })

  it('dosaggio ambiguo segnalato', () => {
    expect(
      validateWorkoutBlockDose({
        exerciseId: 'diaphragm-breath',
        sets: 2,
        reps: '6 per lato',
      }).length,
    ).toBeGreaterThan(0)
    expect(
      validateWorkoutBlockDose({
        exerciseId: 'wall-push',
        sets: 2,
        reps: '20-30 secondi',
      }).length,
    ).toBeGreaterThan(0)
  })
})
