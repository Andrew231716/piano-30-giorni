import { beforeEach, describe, expect, it } from 'vitest'
import { MEAL_PLAN_30 } from '../../content/mealPlan30'
import { WORKOUT_PLAN_30 } from '../../content/workoutPlan30'
import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  createEmptyPersonalizationLibraries,
  createEmptyProgramState,
} from '../../types'
import { importBackupJson } from '../backupImport'
import {
  createDefaultState,
  exportStateJson,
  loadState,
  saveState,
} from '../storage'
import { parseAppState } from '../validation'
import {
  activateCustomProgram,
  archiveCustomProgram,
  assertBuiltinPlansUntouched,
  createEmptyCustomProgram,
  duplicateBuiltinMealPlan,
  duplicateBuiltinWorkoutPlan,
  duplicateCustomProgram,
  snapshotBuiltinPlans,
} from './customPrograms'
import {
  activateUserExercise,
  archiveUserExercise,
  createDraftUserExercise,
  duplicateUserExercise,
  explainExerciseNotExecutable,
  reopenUserExerciseAsDraft,
  submitUserExerciseForReview,
  validateUserExercise,
} from './exerciseValidation'
import { validateFoodItem, validateFoodLibrary } from './foodValidation'
import { migrateStateToSchema4 } from './migrate'
import { validateUserRecipe } from './recipeValidation'
import {
  USER_EXERCISE_ID_PREFIX,
  USER_FOOD_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  type FoodItem,
  type UserExercise,
  type UserRecipe,
} from './types'

const TS = '2026-11-30T12:00:00.000Z'

const ALL_CONSTRAINTS = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
] as const

function validFood(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: `${USER_FOOD_ID_PREFIX}aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`,
    name: 'Petto di pollo',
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

function validRecipe(overrides: Partial<UserRecipe> = {}): UserRecipe {
  return {
    id: `${USER_RECIPE_ID_PREFIX}aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`,
    name: 'Bowl utente',
    description: 'Ricetta personale di test',
    ingredients: [{ name: 'Yogurt', amount: '150 g' }],
    servings: 1,
    steps: ['Mescola'],
    prepMinutes: 5,
    macros: { kcal: 150, proteinG: 15, carbsG: 10, fatG: 5 },
    category: 'colazione',
    status: 'active',
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  }
}

function safeExerciseDraft(
  overrides: Partial<UserExercise> = {},
): Omit<UserExercise, 'id' | 'status' | 'createdAt' | 'updatedAt'> {
  return {
    name: 'Respirazione lenta al muro',
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: [
      'Siediti con la schiena al muro senza torcere.',
      'Respira lentamente senza salti né corsa.',
    ],
    durationMinutes: 5,
    sets: 2,
    reps: '8',
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL_CONSTRAINTS],
    safetyNotes: [
      'Niente salti, carichi, torsioni, crunch o corsa.',
      'Solo corpo libero; fermati al minimo fastidio.',
    ],
    ...overrides,
  }
}

describe('Schema 4 — migrazione 3→4', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('migra stato schema 3 preservando dati e librerie vuote', () => {
    const base = createDefaultState()
    const v3 = {
      profile: { ...base.profile, schemaVersion: 3, onboarded: true },
      weightEntries: [
        { id: 'w1', date: '2026-11-01', weightKg: 88, note: 'start' },
      ],
      waistEntries: [{ id: 'a1', date: '2026-11-01', waistCm: 95 }],
      dailyLogs: [],
      cycleArchives: [],
      program: {
        mealOverridesByDate: {
          '2026-11-01': { lunch: 'lu-riso-pollo' },
        },
        mealsCompletedByDate: { '2026-11-01': { breakfast: true } },
        workoutSessions: [
          {
            id: 'ws1',
            date: '2026-11-01',
            dayNumber: 1,
            status: 'completed',
            completedAt: TS,
          },
        ],
        wellbeingByDate: {
          '2026-11-01': { date: '2026-11-01', energy: 4 },
        },
      },
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v3))
    const loaded = loadState()
    expect(loaded.profile.schemaVersion).toBe(4)
    expect(SCHEMA_VERSION).toBe(4)
    expect(loaded.weightEntries).toHaveLength(1)
    expect(loaded.weightEntries[0].weightKg).toBe(88)
    expect(loaded.waistEntries[0].waistCm).toBe(95)
    expect(loaded.program.mealOverridesByDate['2026-11-01']?.lunch).toBe(
      'lu-riso-pollo',
    )
    expect(loaded.program.workoutSessions[0]?.id).toBe('ws1')
    expect(loaded.program.wellbeingByDate['2026-11-01']?.energy).toBe(4)
    expect(loaded.userFoodLibrary).toEqual([])
    expect(loaded.userRecipeLibrary).toEqual([])
    expect(loaded.userExerciseLibrary).toEqual([])
    expect(loaded.customPrograms).toEqual([])
  })

  it('migrazione ripetuta è idempotente', () => {
    const base = createDefaultState()
    const once = migrateStateToSchema4(base)
    const twice = migrateStateToSchema4(once)
    expect(twice).toEqual(once)
    expect(twice.profile.schemaVersion).toBe(4)
  })

  it('parseAppState su payload senza librerie non perde program', () => {
    const fallback = createDefaultState()
    const raw = {
      profile: { ...fallback.profile, schemaVersion: 3 },
      weightEntries: fallback.weightEntries,
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
      program: createEmptyProgramState(),
    }
    const parsed = parseAppState(raw, fallback)
    expect(parsed?.userFoodLibrary).toEqual([])
    expect(parsed?.program).toEqual(createEmptyProgramState())
  })
})

describe('FoodItem validation', () => {
  it('accetta alimento valido', () => {
    const r = validateFoodItem(validFood())
    expect(r.ok).toBe(true)
  })

  it('rifiuta NaN, negativi e id senza prefisso', () => {
    expect(validateFoodItem(validFood({ caloriesPer100g: NaN })).ok).toBe(false)
    expect(validateFoodItem(validFood({ proteinPer100g: -1 })).ok).toBe(false)
    expect(validateFoodItem(validFood({ id: 'pollo' })).ok).toBe(false)
  })

  it('rifiuta id duplicati in libreria', () => {
    const a = validFood()
    const r = validateFoodLibrary([a, { ...a, name: 'altro' }])
    expect(r.ok).toBe(false)
  })
})

describe('UserRecipe validation', () => {
  it('accetta ricetta con macros Atwater coerenti', () => {
    expect(validateUserRecipe(validRecipe()).ok).toBe(true)
  })

  it('rifiuta collisione con id built-in', () => {
    const r = validateUserRecipe(validRecipe({ id: 'lu-riso-pollo' }))
    expect(r.ok).toBe(false)
  })

  it('rifiuta id senza prefisso user-recipe-', () => {
    expect(
      validateUserRecipe(validRecipe({ id: 'my-recipe-1' })).ok,
    ).toBe(false)
  })

  it('rifiuta quantità ingrediente non valida', () => {
    const r = validateUserRecipe(
      validRecipe({
        ingredients: [{ name: 'X', amount: '99999 kg' }],
      }),
    )
    expect(r.ok).toBe(false)
  })
})

describe('UserExercise status transitions', () => {
  it('nuovo esercizio nasce draft', () => {
    const created = createDraftUserExercise(safeExerciseDraft())
    expect(created.ok).toBe(true)
    if (created.ok) {
      expect(created.value.status).toBe('draft')
      expect(created.value.id.startsWith(USER_EXERCISE_ID_PREFIX)).toBe(true)
    }
  })

  it('non diventa active automaticamente', () => {
    const created = createDraftUserExercise(safeExerciseDraft())
    expect(created.ok && created.value.status === 'draft').toBe(true)
  })

  it('draft → pending_review richiede safety', () => {
    const created = createDraftUserExercise(safeExerciseDraft())
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const reviewed = submitUserExerciseForReview(created.value)
    expect(reviewed.ok).toBe(true)
    if (reviewed.ok) expect(reviewed.value.status).toBe('pending_review')
  })

  it('pending_review → active richiede clinicianClearedActivity', () => {
    const created = createDraftUserExercise(safeExerciseDraft())
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const reviewed = submitUserExerciseForReview(created.value)
    expect(reviewed.ok).toBe(true)
    if (!reviewed.ok) return

    const denied = activateUserExercise(reviewed.value, {
      clinicianClearedActivity: null,
    })
    expect(denied.ok).toBe(false)

    const allowed = activateUserExercise(reviewed.value, {
      clinicianClearedActivity: true,
    })
    expect(allowed.ok).toBe(true)
    if (allowed.ok) expect(allowed.value.status).toBe('active')
  })

  it('rifiuta esercizio con nome vietato dalla safety', () => {
    const bad = createDraftUserExercise(
      safeExerciseDraft({ name: 'Jumping burpee twist' }),
    )
    // draft può passare validate strutturale soft; submit/review deve fallire
    expect(bad.ok).toBe(true)
    if (!bad.ok) return
    const reviewed = submitUserExerciseForReview(bad.value)
    expect(reviewed.ok).toBe(false)
  })

  it('validateUserExercise rifiuta status active senza safety completa', () => {
    const r = validateUserExercise({
      ...safeExerciseDraft(),
      id: `${USER_EXERCISE_ID_PREFIX}11111111-1111-1111-1111-111111111111`,
      status: 'active',
      constraintsRespected: ['no-jump'],
      safetyNotes: [],
      createdAt: TS,
      updatedAt: TS,
    })
    expect(r.ok).toBe(false)
  })

  it('archivia e riapre come draft; duplica resta draft', () => {
    const created = createDraftUserExercise(safeExerciseDraft())
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const archived = archiveUserExercise(created.value)
    expect(archived.ok).toBe(true)
    if (!archived.ok) return
    expect(archived.value.status).toBe('archived')
    expect(explainExerciseNotExecutable(archived.value)).toMatch(/Archiviato/)
    const reopened = reopenUserExerciseAsDraft(archived.value)
    expect(reopened.ok).toBe(true)
    if (reopened.ok) expect(reopened.value.status).toBe('draft')
    const dup = duplicateUserExercise(created.value)
    expect(dup.ok).toBe(true)
    if (dup.ok) {
      expect(dup.value.status).toBe('draft')
      expect(dup.value.id).not.toBe(created.value.id)
    }
  })
})

describe('CustomProgram foundations', () => {
  it('crea programma vuoto in draft', () => {
    const p = createEmptyCustomProgram({ name: 'Test', type: 'combined' })
    expect(p.status).toBe('draft')
    expect(p.nutritionDays).toEqual([])
    expect(p.trainingDays).toEqual([])
  })

  it('duplica MEAL_PLAN_30 senza mutare il built-in', () => {
    const snap = snapshotBuiltinPlans()
    const copy = duplicateBuiltinMealPlan()
    expect(copy.type).toBe('nutrition')
    expect(copy.nutritionDays).toHaveLength(30)
    expect(copy.status).toBe('draft')
    expect(copy.source).toEqual({ kind: 'builtin-meal-plan', id: 'MEAL_PLAN_30' })
    copy.nutritionDays[0].title = 'MUTATED'
    assertBuiltinPlansUntouched(snap.meal, snap.workout)
    expect(MEAL_PLAN_30[0].title).not.toBe('MUTATED')
  })

  it('duplica WORKOUT_PLAN_30 senza mutare il built-in', () => {
    const snap = snapshotBuiltinPlans()
    const copy = duplicateBuiltinWorkoutPlan()
    expect(copy.trainingDays).toHaveLength(30)
    copy.trainingDays[0].blocks[0].durationMinutes = 999
    assertBuiltinPlansUntouched(snap.meal, snap.workout)
    expect(WORKOUT_PLAN_30[0].blocks[0].durationMinutes).not.toBe(999)
  })

  it('duplica programma utente senza mutare la sorgente', () => {
    const original = createEmptyCustomProgram({ name: 'A', type: 'nutrition' })
    const copy = duplicateCustomProgram(original, 'B')
    expect(copy.id).not.toBe(original.id)
    expect(copy.source).toEqual({ kind: 'custom', id: original.id })
    expect(original.name).toBe('A')
    expect(copy.status).toBe('draft')
  })

  it('archivia un programma', () => {
    const p = createEmptyCustomProgram({ name: 'X', type: 'nutrition' })
    const archived = archiveCustomProgram(p)
    expect(archived.status).toBe('archived')
  })

  it('attiva training solo con clinicianClearedActivity e esercizi active', () => {
    const training = duplicateBuiltinWorkoutPlan()
    const denied = activateCustomProgram(training, {
      userRecipes: [],
      userExercises: [],
      clinicianClearedActivity: false,
    })
    expect(denied.ok).toBe(false)

    const ok = activateCustomProgram(training, {
      userRecipes: [],
      userExercises: [],
      clinicianClearedActivity: true,
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.value.status).toBe('active')
  })

  it('rifiuta riferimenti a ricette utente inesistenti', () => {
    const p = createEmptyCustomProgram({ name: 'N', type: 'nutrition' })
    p.nutritionDays = [
      {
        dayNumber: 1,
        title: 'G1',
        meals: {
          breakfast: {
            source: 'user',
            id: `${USER_RECIPE_ID_PREFIX}missing`,
          },
        },
        alternatives: {},
      },
    ]
    const r = activateCustomProgram(p, {
      userRecipes: [],
      userExercises: [],
      clinicianClearedActivity: true,
    })
    expect(r.ok).toBe(false)
  })
})

describe('Backup V1–V4 e atomicità', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('import V1/V2/V3 migra a schema 4 con librerie vuote', () => {
    const base = createDefaultState()
    for (const version of [1, 2, 3] as const) {
      const payload: Record<string, unknown> = {
        profile: { ...base.profile, schemaVersion: version, onboarded: true },
        weightEntries: base.weightEntries,
        waistEntries: [],
        dailyLogs: [],
      }
      if (version >= 2) payload.cycleArchives = []
      if (version >= 3) payload.program = createEmptyProgramState()
      const result = importBackupJson(JSON.stringify(payload))
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.state.profile.schemaVersion).toBe(4)
        expect(result.state.userFoodLibrary).toEqual([])
        expect(result.state.customPrograms).toEqual([])
      }
    }
  })

  it('import V4 valido con librerie', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    state.userFoodLibrary = [validFood()]
    state.userRecipeLibrary = [validRecipe()]
    const result = importBackupJson(exportStateJson(state))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.userFoodLibrary).toHaveLength(1)
      expect(result.state.userRecipeLibrary[0].id).toBe(validRecipe().id)
    }
  })

  it('import V4 rifiuta riferimento ricetta utente inesistente nel programma custom', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    state.profile.schemaVersion = 4
    state.customPrograms = [
      {
        ...createEmptyCustomProgram({ name: 'Bad', type: 'nutrition' }),
        nutritionDays: [
          {
            dayNumber: 1,
            title: 'G1',
            meals: {
              lunch: {
                source: 'user',
                id: `${USER_RECIPE_ID_PREFIX}does-not-exist`,
              },
            },
            alternatives: {},
          },
        ],
      },
    ]
    const result = importBackupJson(exportStateJson(state))
    expect(result.ok).toBe(false)
  })

  it('import malformato non sovrascrive storage', () => {
    const current = createDefaultState()
    current.profile.onboarded = true
    saveState(current)
    const before = localStorage.getItem(STORAGE_KEY)
    const bad = importBackupJson('{not-json')
    expect(bad.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('V4 senza librerie obbligatorie è rifiutato', () => {
    const base = createDefaultState()
    const payload = {
      profile: { ...base.profile, schemaVersion: 4, onboarded: true },
      weightEntries: base.weightEntries,
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
      program: createEmptyProgramState(),
      // manca userFoodLibrary ecc.
    }
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
  })

  it('export/import round-trip conserva librerie vuote di default', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    const result = importBackupJson(exportStateJson(state))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state).toMatchObject(createEmptyPersonalizationLibraries())
    }
  })
})
