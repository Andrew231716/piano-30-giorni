/**
 * Sprint 3.1 — test mirati su rischi di integrazione dimostrati.
 */
import { describe, expect, it, beforeEach } from 'vitest'
import { resolveMealById } from '../../content/mealCatalog'
import { resolveExerciseById } from '../../content/exerciseResolve'
import { WORKOUT_PLAN_30 } from '../../content/workoutPlan30'
import { importBackupJson } from '../backupImport'
import {
  createDefaultState,
  exportStateJson,
  loadState,
  saveState,
} from '../storage'
import { STORAGE_KEY, SCHEMA_VERSION } from '../../types'
import {
  activateCustomProgram,
  duplicateBuiltinWorkoutPlan,
} from './customPrograms'
import {
  activateUserExercise,
  createDraftUserExercise,
  submitUserExerciseForReview,
} from './exerciseValidation'
import { parsePersonalizationLibrariesTolerant } from './parseLibraries'
import {
  USER_FOOD_ID_PREFIX,
  USER_PROGRAM_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  type FoodItem,
  type UserExercise,
  type UserRecipe,
} from './types'

const TS = '2026-12-01T10:00:00.000Z'
const ALL_CONSTRAINTS = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
] as const

function food(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: `${USER_FOOD_ID_PREFIX}aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`,
    name: 'Petto',
    category: 'protein',
    caloriesPer100g: 110,
    proteinPer100g: 23,
    carbsPer100g: 0,
    fatPer100g: 1.2,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  }
}

function recipe(
  status: UserRecipe['status'],
  overrides: Partial<UserRecipe> = {},
): UserRecipe {
  const f = food()
  return {
    id: `${USER_RECIPE_ID_PREFIX}aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`,
    name: 'Bowl',
    description: 'test',
    ingredients: [
      { name: 'Petto', amount: '100 g', foodItemId: f.id },
    ],
    servings: 1,
    steps: ['Cuoci'],
    prepMinutes: 10,
    macros: { kcal: 110, proteinG: 23, carbsG: 0, fatG: 1.2 },
    category: 'pranzo',
    status,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  }
}

function makeActiveExercise(): UserExercise {
  const created = createDraftUserExercise({
    name: 'Respiro muro audit',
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
  if (!created.ok) throw new Error(created.errors.join(';'))
  const reviewed = submitUserExerciseForReview(created.value)
  if (!reviewed.ok) throw new Error(reviewed.errors.join(';'))
  const active = activateUserExercise(reviewed.value, {
    clinicianClearedActivity: true,
  })
  if (!active.ok) throw new Error(active.errors.join(';'))
  return active.value
}

describe('Sprint 3.1 integration audit', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('resolveMealById esclude draft salvo includeDraft', () => {
    const draft = recipe('draft')
    expect(resolveMealById(draft.id, [draft])).toBeUndefined()
    expect(
      resolveMealById(draft.id, [draft], { includeDraft: true })?.id,
    ).toBe(draft.id)
    expect(resolveMealById(recipe('archived').id, [recipe('archived')])).toBeUndefined()
    expect(resolveMealById(recipe('active').id, [recipe('active')])?.id).toBe(
      recipe('active').id,
    )
  })

  it('tolerant load conserva alimenti validi se uno è corrotto', () => {
    const good = food()
    const bad = { ...food({ id: `${USER_FOOD_ID_PREFIX}bad-bad-bad-bad-badbadbadbad` }), caloriesPer100g: Number.NaN }
    const libs = parsePersonalizationLibrariesTolerant({
      userFoodLibrary: [good, bad],
      userRecipeLibrary: [],
      userExerciseLibrary: [],
      customPrograms: [],
    })
    expect(libs.userFoodLibrary).toHaveLength(1)
    expect(libs.userFoodLibrary[0]?.id).toBe(good.id)
  })

  it('import rifiuta programma active con esercizio non active', () => {
    const draftEx = createDraftUserExercise({
      name: 'Bozza soft',
      description: 'Esercizio blando a corpo libero senza carichi.',
      instructions: ['Respira senza salti.'],
      equipment: 'nessuna',
      difficulty: 'facile',
      constraintsRespected: [...ALL_CONSTRAINTS],
      safetyNotes: ['Niente salti né carichi.'],
    })
    expect(draftEx.ok).toBe(true)
    if (!draftEx.ok) return

    const base = createDefaultState()
    base.profile.schemaVersion = SCHEMA_VERSION
    base.profile.onboarded = true
    base.profile.health.clinicianClearedActivity = true
    base.userExerciseLibrary = [draftEx.value]
    base.customPrograms = [
      {
        id: `${USER_PROGRAM_ID_PREFIX}aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`,
        name: 'Piano sporco',
        description: '',
        type: 'training',
        status: 'active',
        durationDays: 1,
        nutritionDays: [],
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
                exercise: { source: 'user', id: draftEx.value.id },
                sets: 2,
                reps: '8',
              },
            ],
          },
        ],
        source: { kind: 'blank' },
        createdAt: TS,
        updatedAt: TS,
      },
    ]

    const result = importBackupJson(JSON.stringify(base))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/non active|non importabile/i)
    }
  })

  it('import demota esercizi active se clinicianClearedActivity non true', () => {
    const active = makeActiveExercise()
    const base = createDefaultState()
    base.profile.schemaVersion = SCHEMA_VERSION
    base.profile.onboarded = true
    base.profile.health.clinicianClearedActivity = false
    base.userExerciseLibrary = [active]
    base.customPrograms = []

    const result = importBackupJson(JSON.stringify(base))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.userExerciseLibrary[0]?.status).toBe('pending_review')
  })

  it('import rifiuta training active senza clinician clear', () => {
    const copy = duplicateBuiltinWorkoutPlan()
    copy.status = 'active'
    const base = createDefaultState()
    base.profile.schemaVersion = SCHEMA_VERSION
    base.profile.onboarded = true
    base.profile.health.clinicianClearedActivity = false
    base.customPrograms = [copy]

    const result = importBackupJson(JSON.stringify(base))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/clinicianClearedActivity|non importabile/i)
    }
  })

  it('round-trip V4 preserva alimenti, ricette, esercizi, programmi draft', () => {
    const f = food()
    const r = recipe('active')
    const ex = makeActiveExercise()
    const prog = duplicateBuiltinWorkoutPlan('Copia audit')
    expect(prog.status).toBe('draft')

    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    state.profile.health.clinicianClearedActivity = true
    state.userFoodLibrary = [f]
    state.userRecipeLibrary = [r]
    state.userExerciseLibrary = [ex]
    state.customPrograms = [prog]
    state.program = {
      mealOverridesByDate: {
        [state.profile.startDate]: { lunch: r.id },
      },
      mealsCompletedByDate: {},
      workoutSessions: [
        {
          id: 'ws-1',
          date: state.profile.startDate,
          dayNumber: 1,
          status: 'completed',
          completedAt: TS,
          discomfort: 'nessuno',
        },
      ],
      wellbeingByDate: {},
    }

    const exported = exportStateJson(state)
    const imported = importBackupJson(exported)
    if (!imported.ok) {
      expect.fail(`round-trip failed: ${imported.error}`)
    }
    expect(imported.state.userFoodLibrary).toHaveLength(1)
    expect(imported.state.userRecipeLibrary[0]?.status).toBe('active')
    expect(imported.state.userExerciseLibrary[0]?.status).toBe('active')
    expect(imported.state.customPrograms[0]?.status).toBe('draft')
    expect(imported.state.customPrograms[0]?.trainingDays).toHaveLength(30)
    expect(
      imported.state.program.mealOverridesByDate[state.profile.startDate]?.lunch,
    ).toBe(r.id)
    expect(imported.state.program.workoutSessions[0]?.status).toBe('completed')
    expect(imported.state.profile.schemaVersion).toBe(4)
  })

  it('attivazione custom non-30 giorni richiede almeno un blocco e esercizi active', () => {
    const ex = makeActiveExercise()
    const denied = activateCustomProgram(
      {
        id: `${USER_PROGRAM_ID_PREFIX}bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee`,
        name: 'Corto',
        description: '',
        type: 'training',
        status: 'draft',
        durationDays: 1,
        nutritionDays: [],
        trainingDays: [
          {
            dayNumber: 1,
            kind: 'activity',
            title: '',
            durationMinutes: 0,
            focus: 'x',
            cooldownNote: 'ok',
            blocks: [],
          },
        ],
        source: { kind: 'blank' },
        createdAt: TS,
        updatedAt: TS,
      },
      {
        userRecipes: [],
        userExercises: [ex],
        clinicianClearedActivity: true,
      },
    )
    expect(denied.ok).toBe(false)
    if (!denied.ok) {
      expect(denied.errors.some((e) => /titolo|durata|blocco/i.test(e))).toBe(
        true,
      )
    }
  })

  it('sessione storica resta dopo cambio programma; built-in immutato', () => {
    const snap = JSON.stringify(WORKOUT_PLAN_30)
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    state.profile.health.clinicianClearedActivity = true
    state.program.workoutSessions = [
      {
        id: 'ws-hist',
        date: state.profile.startDate,
        dayNumber: 1,
        status: 'interrupted',
        completedAt: TS,
        notes: 'prima del cambio',
      },
    ]
    const copy = duplicateBuiltinWorkoutPlan()
    const activated = activateCustomProgram(copy, {
      userRecipes: [],
      userExercises: [],
      clinicianClearedActivity: true,
    })
    expect(activated.ok).toBe(true)
    if (!activated.ok) return
    state.customPrograms = [activated.value]
    saveState(state)
    const loaded = loadState()
    expect(loaded.program.workoutSessions[0]?.status).toBe('interrupted')
    expect(loaded.program.workoutSessions[0]?.notes).toBe('prima del cambio')
    expect(JSON.stringify(WORKOUT_PLAN_30)).toBe(snap)
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy()
  })

  it('esercizi draft non entrano nella risoluzione sessione', () => {
    const draft = createDraftUserExercise({
      name: 'Draft only',
      description: 'x',
      instructions: ['passo'],
      equipment: 'nessuna',
      difficulty: 'facile',
      constraintsRespected: [...ALL_CONSTRAINTS],
      safetyNotes: ['ok'],
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(resolveExerciseById(draft.value.id, [draft.value])).toBeUndefined()
  })

  it('import V3 migra a Schema 4 con librerie vuote senza perdere sessioni', () => {
    const v3 = {
      profile: {
        ...createDefaultState().profile,
        schemaVersion: 3,
        onboarded: true,
      },
      weightEntries: [],
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
      program: {
        mealOverridesByDate: {},
        mealsCompletedByDate: {},
        workoutSessions: [
          {
            id: 'ws-v3',
            date: '2026-11-01',
            dayNumber: 1,
            status: 'skipped',
            completedAt: TS,
          },
        ],
        wellbeingByDate: {},
      },
    }
    const result = importBackupJson(JSON.stringify(v3))
    if (!result.ok) {
      expect.fail(`v3 import failed: ${result.error}`)
    }
    expect(result.state.profile.schemaVersion).toBe(4)
    expect(result.state.userFoodLibrary).toEqual([])
    expect(result.state.userRecipeLibrary).toEqual([])
    expect(result.state.userExerciseLibrary).toEqual([])
    expect(result.state.customPrograms).toEqual([])
    expect(result.state.program.workoutSessions[0]?.status).toBe('skipped')
  })

  it('import atomico: JSON invalido non altera storage corrente', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    state.userFoodLibrary = [food()]
    saveState(state)
    const before = localStorage.getItem(STORAGE_KEY)
    const failed = importBackupJson('{not-json')
    expect(failed.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})
