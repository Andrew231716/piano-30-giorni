/**
 * Sprint 3.2 — verifiche finali pre-merge (dominio).
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { resolveMealById, listSelectableMeals } from '../../content/mealCatalog'
import {
  getActiveTrainingProgram,
  resolveExerciseById,
  resolveWorkoutDayPlan,
} from '../../content/exerciseResolve'
import { WORKOUT_PLAN_30 } from '../../content/workoutPlan30'
import { importBackupJson } from '../backupImport'
import { addDays } from '../dates'
import {
  createDefaultState,
  exportStateJson,
  loadState,
  saveState,
} from '../storage'
import { SCHEMA_VERSION, STORAGE_KEY } from '../../types'
import {
  activateCustomProgram,
  archiveCustomProgram,
  createEmptyCustomProgram,
  duplicateBuiltinWorkoutPlan,
  duplicateCustomProgram,
} from './customPrograms'
import {
  activateUserExercise,
  archiveUserExercise,
  createDraftUserExercise,
  submitUserExerciseForReview,
} from './exerciseValidation'
import {
  USER_FOOD_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  type FoodItem,
  type UserExercise,
  type UserRecipe,
} from './types'

const TS = '2026-12-01T09:00:00.000Z'
const ALL = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
] as const

function food(idSuffix: string, name: string): FoodItem {
  return {
    id: `${USER_FOOD_ID_PREFIX}${idSuffix}`,
    name,
    category: 'protein',
    caloriesPer100g: 100,
    proteinPer100g: 20,
    carbsPer100g: 0,
    fatPer100g: 2,
    createdAt: TS,
    updatedAt: TS,
  }
}

function recipe(
  idSuffix: string,
  name: string,
  foodId: string,
  status: UserRecipe['status'],
): UserRecipe {
  return {
    id: `${USER_RECIPE_ID_PREFIX}${idSuffix}`,
    name,
    description: 'ricetta verifica',
    ingredients: [{ name: 'ing', amount: '100 g', foodItemId: foodId }],
    servings: 1,
    steps: ['Prepara'],
    prepMinutes: 5,
    macros: { kcal: 100, proteinG: 20, carbsG: 0, fatG: 2 },
    category: 'pranzo',
    status,
    createdAt: TS,
    updatedAt: TS,
  }
}

function activeExercise(name: string): UserExercise {
  const d = createDraftUserExercise({
    name,
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: [
      'Siediti con la schiena al muro senza torcere.',
      'Respira lentamente senza salti né corsa.',
    ],
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL],
    safetyNotes: [
      'Niente salti, carichi, torsioni, crunch o corsa.',
      'Solo corpo libero; fermati al minimo fastidio.',
    ],
  })
  if (!d.ok) throw new Error(d.errors.join(';'))
  const r = submitUserExerciseForReview(d.value)
  if (!r.ok) throw new Error(r.errors.join(';'))
  const a = activateUserExercise(r.value, { clinicianClearedActivity: true })
  if (!a.ok) throw new Error(a.errors.join(';'))
  return a.value
}

function richState() {
  const f1 = food('11111111-1111-1111-1111-111111111111', 'Petto A')
  const f2 = food('22222222-2222-2222-2222-222222222222', 'Yogurt B')
  const rActive = recipe(
    '11111111-1111-1111-1111-111111111111',
    'Bowl A',
    f1.id,
    'active',
  )
  const rDraft = recipe(
    '22222222-2222-2222-2222-222222222222',
    'Bowl bozza',
    f2.id,
    'draft',
  )
  const exActive = activeExercise('Respiro verifica active')
  const exDraft = createDraftUserExercise({
    name: 'Respiro verifica draft',
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: ['Respira senza salti.'],
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL],
    safetyNotes: ['Niente salti né carichi.'],
  })
  if (!exDraft.ok) throw new Error(exDraft.errors.join(';'))

  const draftProg = createEmptyCustomProgram({
    name: 'Piano draft vuoto',
    type: 'training',
  })
  const copy = duplicateBuiltinWorkoutPlan('Piano copia active')
  const activated = activateCustomProgram(copy, {
    userRecipes: [rActive, rDraft],
    userExercises: [exActive, exDraft.value],
    clinicianClearedActivity: true,
  })
  if (!activated.ok) throw new Error(activated.errors.join(';'))

  const state = createDefaultState()
  state.profile.schemaVersion = SCHEMA_VERSION
  state.profile.onboarded = true
  state.profile.health.clinicianClearedActivity = true
  state.userFoodLibrary = [f1, f2]
  state.userRecipeLibrary = [rActive, rDraft]
  state.userExerciseLibrary = [exActive, exDraft.value]
  state.customPrograms = [activated.value, draftProg]
  state.program = {
    mealOverridesByDate: {
      [state.profile.startDate]: { lunch: rActive.id },
    },
    mealsCompletedByDate: {
      [state.profile.startDate]: { lunch: true },
    },
    workoutSessions: [
      {
        id: 'ws-done',
        date: state.profile.startDate,
        dayNumber: 1,
        status: 'completed',
        completedAt: TS,
        discomfort: 'nessuno',
        notes: 'prima del cambio piano',
      },
      {
        id: 'ws-stop',
        date: addDays(state.profile.startDate, 1),
        dayNumber: 2,
        status: 'interrupted',
        completedAt: TS,
        notes: 'interrotta',
      },
    ],
    wellbeingByDate: {},
  }
  return state
}

describe('Sprint 3.2 final verification — backup V4', () => {
  beforeEach(() => localStorage.clear())

  it('export → clean storage → import preserva librerie, ref, stati, sessioni', () => {
    const original = richState()
    const json = exportStateJson(original)
    const parsed = JSON.parse(json) as Record<string, unknown>
    expect(parsed.userFoodLibrary).toHaveLength(2)
    expect(parsed.userRecipeLibrary).toHaveLength(2)
    expect(parsed.userExerciseLibrary).toHaveLength(2)
    expect(parsed.customPrograms).toHaveLength(2)
    expect((parsed.profile as { schemaVersion: number }).schemaVersion).toBe(4)

    localStorage.clear()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

    const imported = importBackupJson(json)
    expect(imported.ok).toBe(true)
    if (!imported.ok) return

    expect(imported.state.userFoodLibrary.map((f) => f.id).sort()).toEqual(
      original.userFoodLibrary.map((f) => f.id).sort(),
    )
    expect(imported.state.userRecipeLibrary.map((r) => r.status).sort()).toEqual(
      ['active', 'draft'].sort(),
    )
    const exStatuses = imported.state.userExerciseLibrary
      .map((e) => e.status)
      .sort()
    expect(exStatuses).toEqual(['active', 'draft'].sort())
    expect(
      imported.state.userRecipeLibrary.find((r) => r.status === 'active')
        ?.ingredients[0]?.foodItemId,
    ).toBe(original.userFoodLibrary[0]?.id)
    expect(
      imported.state.customPrograms.filter((p) => p.status === 'active'),
    ).toHaveLength(1)
    expect(
      imported.state.customPrograms.filter((p) => p.status === 'draft'),
    ).toHaveLength(1)
    expect(imported.state.program.workoutSessions).toHaveLength(2)
    expect(imported.state.program.workoutSessions[0]?.notes).toBe(
      'prima del cambio piano',
    )
    expect(
      imported.state.program.mealOverridesByDate[original.profile.startDate]
        ?.lunch,
    ).toBe(original.userRecipeLibrary.find((r) => r.status === 'active')?.id)

    // Nessun esercizio reso active impropriamente
    const draftAfter = imported.state.userExerciseLibrary.find(
      (e) => e.name.includes('draft'),
    )
    expect(draftAfter?.status).toBe('draft')

    saveState(imported.state)
    const reloaded = loadState()
    expect(reloaded.userFoodLibrary).toHaveLength(2)
    expect(reloaded.customPrograms).toHaveLength(2)
    expect(reloaded.program.workoutSessions).toHaveLength(2)
  })

  it('import fallito non sovrascrive storage esistente', () => {
    const original = richState()
    saveState(original)
    const before = localStorage.getItem(STORAGE_KEY)
    const failed = importBackupJson('{broken')
    expect(failed.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})

describe('Sprint 3.2 final verification — archiviazione', () => {
  it('ricette draft/archived non selezionabili; active sì', () => {
    const f = food('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'F')
    const active = recipe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', f.id, 'active')
    const draft = recipe('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'D', f.id, 'draft')
    const archived = recipe(
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'Z',
      f.id,
      'archived',
    )
    const selectable = listSelectableMeals([active, draft, archived])
    expect(selectable.some((m) => m.id === active.id)).toBe(true)
    expect(selectable.some((m) => m.id === draft.id)).toBe(false)
    expect(selectable.some((m) => m.id === archived.id)).toBe(false)
    expect(resolveMealById(draft.id, [draft])).toBeUndefined()
    expect(resolveMealById(archived.id, [archived])).toBeUndefined()
  })

  it('esercizio draft/pending non entrano in sessione; archived escluso', () => {
    const active = activeExercise('Active sessione')
    const draft = createDraftUserExercise({
      name: 'Draft sessione',
      description: 'Esercizio blando a corpo libero senza carichi.',
      instructions: ['passo'],
      equipment: 'nessuna',
      difficulty: 'facile',
      constraintsRespected: [...ALL],
      safetyNotes: ['ok'],
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    const reviewed = submitUserExerciseForReview(draft.value)
    expect(reviewed.ok).toBe(true)
    if (!reviewed.ok) return
    const archived = archiveUserExercise(active)
    expect(archived.ok).toBe(true)
    if (!archived.ok) return

    expect(resolveExerciseById(draft.value.id, [draft.value])).toBeUndefined()
    expect(
      resolveExerciseById(reviewed.value.id, [reviewed.value]),
    ).toBeUndefined()
    expect(
      resolveExerciseById(archived.value.id, [archived.value]),
    ).toBeUndefined()
    expect(resolveExerciseById(active.id, [active])?.status).toBe('active')
  })

  it('programma con ref non active non si attiva; built-in immutato', () => {
    const snap = JSON.stringify(WORKOUT_PLAN_30)
    const draftEx = createDraftUserExercise({
      name: 'Solo draft',
      description: 'Esercizio blando a corpo libero senza carichi.',
      instructions: ['passo senza salti'],
      equipment: 'nessuna',
      difficulty: 'facile',
      constraintsRespected: [...ALL],
      safetyNotes: ['Niente salti.'],
    })
    expect(draftEx.ok).toBe(true)
    if (!draftEx.ok) return
    const prog = createEmptyCustomProgram({ name: 'Bad', type: 'training' })
    prog.trainingDays = [
      {
        dayNumber: 1,
        kind: 'activity',
        title: 'G1',
        durationMinutes: 10,
        focus: 'x',
        cooldownNote: 'ok',
        blocks: [{ exercise: { source: 'user', id: draftEx.value.id }, sets: 1 }],
      },
    ]
    const denied = activateCustomProgram(prog, {
      userRecipes: [],
      userExercises: [draftEx.value],
      clinicianClearedActivity: true,
    })
    expect(denied.ok).toBe(false)
    expect(JSON.stringify(WORKOUT_PLAN_30)).toBe(snap)
  })

  it('archivia programma active e ripristina built-in come fonte', () => {
    const copy = duplicateBuiltinWorkoutPlan()
    const activated = activateCustomProgram(copy, {
      userRecipes: [],
      userExercises: [],
      clinicianClearedActivity: true,
    })
    expect(activated.ok).toBe(true)
    if (!activated.ok) return
    expect(getActiveTrainingProgram([activated.value])?.id).toBe(
      activated.value.id,
    )
    const archived = archiveCustomProgram(activated.value)
    expect(getActiveTrainingProgram([archived])).toBeUndefined()
    const resolved = resolveWorkoutDayPlan(1, [archived])
    expect(resolved.source).toBe('builtin')
  })
})

describe('Sprint 3.2 final verification — storico sessioni', () => {
  beforeEach(() => localStorage.clear())

  it('cambio programma non muta sessioni già registrate', () => {
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    state.profile.health.clinicianClearedActivity = true
    const session = {
      id: 'hist-1',
      date: state.profile.startDate,
      dayNumber: 1,
      status: 'completed' as const,
      completedAt: TS,
      discomfort: 'lieve',
      notes: 'sotto built-in',
    }
    state.program.workoutSessions = [session]
    const before = structuredClone(state.program.workoutSessions)

    const copy = duplicateBuiltinWorkoutPlan('Nuovo piano')
    // mutate day 1 title on the copy only
    copy.trainingDays[0] = {
      ...copy.trainingDays[0]!,
      title: 'Giorno custom diverso',
    }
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
    expect(loaded.program.workoutSessions).toEqual(before)
    expect(loaded.program.workoutSessions[0]?.status).toBe('completed')
    expect(loaded.program.workoutSessions[0]?.discomfort).toBe('lieve')
    expect(loaded.program.workoutSessions[0]?.notes).toBe('sotto built-in')

    const plan = resolveWorkoutDayPlan(1, loaded.customPrograms)
    expect(plan.source).toBe('custom')
    expect(plan.plan?.title).toBe('Giorno custom diverso')
    // storico invariato nonostante piano diverso
    expect(loaded.program.workoutSessions[0]?.dayNumber).toBe(1)
  })

  it('duplicare programma non muta il built-in né le sessioni', () => {
    const snap = JSON.stringify(WORKOUT_PLAN_30)
    const state = createDefaultState()
    state.program.workoutSessions = [
      {
        id: 'x',
        date: state.profile.startDate,
        dayNumber: 1,
        status: 'skipped',
        completedAt: TS,
      },
    ]
    const a = duplicateBuiltinWorkoutPlan()
    const b = duplicateCustomProgram(a)
    expect(a.id).not.toBe(b.id)
    expect(JSON.stringify(WORKOUT_PLAN_30)).toBe(snap)
    expect(state.program.workoutSessions[0]?.status).toBe('skipped')
  })
})
