import type { PersonalizationLibraries } from './types'
import { createEmptyPersonalizationLibraries } from './types'
import { validateFoodItem, validateFoodLibrary } from './foodValidation'
import { validateUserRecipe, validateUserRecipeLibrary } from './recipeValidation'
import {
  validateUserExercise,
  validateUserExerciseLibrary,
} from './exerciseValidation'
import type { FoodItem } from './types'
import {
  USER_PROGRAM_ID_PREFIX,
  type CustomProgram,
  type CustomProgramMealDay,
  type CustomProgramSource,
  type CustomProgramStatus,
  type CustomProgramType,
  type CustomProgramWorkoutDay,
  type CustomWorkoutBlock,
  type ExerciseRef,
  type RecipeRef,
} from './types'
import { isKnownMealId } from '../../content/mealIds'
import { EXERCISE_BY_ID } from '../../content/exerciseCatalog'
import { MEAL_SLOTS, type MealSlot } from '../../content/programTypes'
import type { UserExercise, UserRecipe } from './types'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

const PROGRAM_TYPES: CustomProgramType[] = ['nutrition', 'training', 'combined']
const PROGRAM_STATUSES: CustomProgramStatus[] = ['draft', 'active', 'archived']

/** Keep-valid: un elemento corrotto non cancella il resto della libreria. */
function keepValidFoods(raw: unknown): FoodItem[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: FoodItem[] = []
  for (const item of raw) {
    const result = validateFoodItem(item, { existingIds: seen })
    if (!result.ok) continue
    seen.add(result.value.id)
    out.push(result.value)
  }
  return out
}

function keepValidRecipes(
  raw: unknown,
  knownFoodIds: ReadonlySet<string>,
): UserRecipe[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: UserRecipe[] = []
  for (const item of raw) {
    const result = validateUserRecipe(item, {
      existingIds: seen,
      knownFoodIds,
    })
    if (!result.ok) continue
    seen.add(result.value.id)
    out.push(result.value)
  }
  return out
}

function keepValidExercises(raw: unknown): UserExercise[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: UserExercise[] = []
  for (const item of raw) {
    const result = validateUserExercise(item, { existingIds: seen })
    if (!result.ok) continue
    seen.add(result.value.id)
    out.push(result.value)
  }
  return out
}

/**
 * Parser tollerante per loadState: librerie assenti/malformate → vuote.
 * Non elimina dati validi; scarta solo elementi invalidi.
 */
export function parsePersonalizationLibrariesTolerant(
  raw: unknown,
): PersonalizationLibraries {
  if (!isObject(raw)) return createEmptyPersonalizationLibraries()

  const foods = keepValidFoods(raw.userFoodLibrary ?? [])
  const knownFoodIds = new Set(foods.map((f) => f.id))
  const recipes = keepValidRecipes(raw.userRecipeLibrary ?? [], knownFoodIds)
  const exercises = keepValidExercises(raw.userExerciseLibrary ?? [])

  let programs: CustomProgram[] = []
  if (Array.isArray(raw.customPrograms)) {
    const recipeIds = new Set(recipes.map((r) => r.id))
    const exerciseIds = new Set(exercises.map((e) => e.id))
    for (const item of raw.customPrograms) {
      const parsed = parseCustomProgramLoose(item, recipeIds, exerciseIds)
      if (parsed) programs.push(parsed)
    }
  }

  return {
    userFoodLibrary: foods,
    userRecipeLibrary: recipes,
    userExerciseLibrary: exercises,
    customPrograms: programs,
  }
}

function parseRecipeRef(raw: unknown): RecipeRef | null {
  if (!isObject(raw)) return null
  if (raw.source !== 'builtin' && raw.source !== 'user') return null
  if (typeof raw.id !== 'string' || raw.id.length === 0) return null
  return { source: raw.source, id: raw.id }
}

function parseExerciseRef(raw: unknown): ExerciseRef | null {
  if (!isObject(raw)) return null
  if (raw.source !== 'builtin' && raw.source !== 'user') return null
  if (typeof raw.id !== 'string' || raw.id.length === 0) return null
  return { source: raw.source, id: raw.id }
}

function parseCustomProgramLoose(
  raw: unknown,
  _recipeIds: Set<string>,
  _exerciseIds: Set<string>,
): CustomProgram | null {
  if (!isObject(raw)) return null
  if (typeof raw.id !== 'string' || !raw.id.startsWith(USER_PROGRAM_ID_PREFIX)) {
    return null
  }
  if (typeof raw.name !== 'string') return null
  if (!PROGRAM_TYPES.includes(raw.type as CustomProgramType)) return null
  if (!PROGRAM_STATUSES.includes(raw.status as CustomProgramStatus)) return null
  if (
    typeof raw.durationDays !== 'number' ||
    !Number.isInteger(raw.durationDays) ||
    raw.durationDays < 1
  ) {
    return null
  }
  if (!isIsoTimestamp(raw.createdAt) || !isIsoTimestamp(raw.updatedAt)) return null

  const nutritionDays = Array.isArray(raw.nutritionDays)
    ? raw.nutritionDays.flatMap((d) => {
        const day = parseMealDayLoose(d)
        return day ? [day] : []
      })
    : []
  const trainingDays = Array.isArray(raw.trainingDays)
    ? raw.trainingDays.flatMap((d) => {
        const day = parseWorkoutDayLoose(d)
        return day ? [day] : []
      })
    : []

  return {
    id: raw.id,
    name: raw.name,
    description: typeof raw.description === 'string' ? raw.description : '',
    type: raw.type as CustomProgramType,
    status: raw.status as CustomProgramStatus,
    durationDays: raw.durationDays,
    nutritionDays,
    trainingDays,
    source: parseSourceLoose(raw.source),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
}

function parseSourceLoose(raw: unknown): CustomProgramSource {
  if (!isObject(raw)) return { kind: 'blank' }
  if (raw.kind === 'builtin-meal-plan' && raw.id === 'MEAL_PLAN_30') {
    return { kind: 'builtin-meal-plan', id: 'MEAL_PLAN_30' }
  }
  if (raw.kind === 'builtin-workout-plan' && raw.id === 'WORKOUT_PLAN_30') {
    return { kind: 'builtin-workout-plan', id: 'WORKOUT_PLAN_30' }
  }
  if (raw.kind === 'custom' && typeof raw.id === 'string') {
    return { kind: 'custom', id: raw.id }
  }
  if (raw.kind === 'blank') return { kind: 'blank' }
  return { kind: 'blank' }
}

function parseMealDayLoose(raw: unknown): CustomProgramMealDay | null {
  if (!isObject(raw)) return null
  if (typeof raw.dayNumber !== 'number' || !Number.isInteger(raw.dayNumber)) {
    return null
  }
  if (typeof raw.title !== 'string') return null
  const meals: CustomProgramMealDay['meals'] = {}
  const alternatives: CustomProgramMealDay['alternatives'] = {}
  if (isObject(raw.meals)) {
    for (const slot of MEAL_SLOTS) {
      const ref = parseRecipeRef(raw.meals[slot])
      if (ref) meals[slot] = ref
    }
  }
  if (isObject(raw.alternatives)) {
    for (const slot of MEAL_SLOTS) {
      const list = raw.alternatives[slot]
      if (!Array.isArray(list)) continue
      alternatives[slot] = list
        .map(parseRecipeRef)
        .filter((r): r is RecipeRef => r != null)
    }
  }
  return {
    dayNumber: raw.dayNumber,
    title: raw.title,
    note: typeof raw.note === 'string' ? raw.note : undefined,
    meals,
    alternatives,
  }
}

function parseWorkoutDayLoose(raw: unknown): CustomProgramWorkoutDay | null {
  if (!isObject(raw)) return null
  if (typeof raw.dayNumber !== 'number' || !Number.isInteger(raw.dayNumber)) {
    return null
  }
  if (raw.kind !== 'activity' && raw.kind !== 'recovery') return null
  if (typeof raw.title !== 'string') return null
  if (typeof raw.durationMinutes !== 'number' || !Number.isFinite(raw.durationMinutes)) {
    return null
  }
  if (typeof raw.focus !== 'string') return null
  if (typeof raw.cooldownNote !== 'string') return null
  if (!Array.isArray(raw.blocks)) return null
  const blocks: CustomWorkoutBlock[] = []
  for (const b of raw.blocks) {
    if (!isObject(b)) continue
    const exercise = parseExerciseRef(b.exercise)
    if (!exercise) continue
    blocks.push({
      exercise,
      sets: typeof b.sets === 'number' ? b.sets : undefined,
      reps: typeof b.reps === 'string' ? b.reps : undefined,
      restSeconds: typeof b.restSeconds === 'number' ? b.restSeconds : undefined,
      durationMinutes:
        typeof b.durationMinutes === 'number' ? b.durationMinutes : undefined,
    })
  }
  return {
    dayNumber: raw.dayNumber,
    kind: raw.kind,
    title: raw.title,
    durationMinutes: raw.durationMinutes,
    focus: raw.focus,
    blocks,
    cooldownNote: raw.cooldownNote,
  }
}

/**
 * Parser rigoroso Schema 4: rifiuta librerie/programmi con riferimenti inesistenti.
 */
export function parsePersonalizationLibrariesStrict(
  raw: unknown,
): { ok: true; value: PersonalizationLibraries } | { ok: false; error: string } {
  if (!isObject(raw)) {
    return { ok: false, error: 'Il backup Schema 4 è incompleto: mancano le librerie personali.' }
  }

  for (const key of [
    'userFoodLibrary',
    'userRecipeLibrary',
    'userExerciseLibrary',
    'customPrograms',
  ] as const) {
    if (!(key in raw) || raw[key] === undefined) {
      return {
        ok: false,
        error: `Il backup Schema 4 è incompleto: manca ${key}.`,
      }
    }
  }

  const foods = validateFoodLibrary(raw.userFoodLibrary)
  if (!foods.ok) {
    return { ok: false, error: foods.errors[0] ?? 'userFoodLibrary non valida.' }
  }
  const knownFoodIds = new Set(foods.value.map((f) => f.id))
  const recipes = validateUserRecipeLibrary(raw.userRecipeLibrary, {
    knownFoodIds,
  })
  if (!recipes.ok) {
    return { ok: false, error: recipes.errors[0] ?? 'userRecipeLibrary non valida.' }
  }
  const exercises = validateUserExerciseLibrary(raw.userExerciseLibrary)
  if (!exercises.ok) {
    return {
      ok: false,
      error: exercises.errors[0] ?? 'userExerciseLibrary non valida.',
    }
  }

  if (!Array.isArray(raw.customPrograms)) {
    return { ok: false, error: 'customPrograms deve essere un array.' }
  }

  const recipeById = new Map(recipes.value.map((r) => [r.id, r]))
  const exerciseById = new Map(exercises.value.map((e) => [e.id, e]))
  const programIds = new Set<string>()
  const programs: CustomProgram[] = []

  for (const item of raw.customPrograms) {
    const parsed = parseCustomProgramStrict(item, recipeById, exerciseById, programIds)
    if (typeof parsed === 'string') {
      return { ok: false, error: parsed }
    }
    programIds.add(parsed.id)
    programs.push(parsed)
  }

  return {
    ok: true,
    value: {
      userFoodLibrary: foods.value,
      userRecipeLibrary: recipes.value,
      userExerciseLibrary: exercises.value,
      customPrograms: programs,
    },
  }
}

function parseCustomProgramStrict(
  raw: unknown,
  recipes: Map<string, UserRecipe>,
  exercises: Map<string, UserExercise>,
  existingProgramIds: Set<string>,
): CustomProgram | string {
  if (!isObject(raw)) return 'Il backup contiene un customProgram non valido.'
  if (typeof raw.id !== 'string' || !raw.id.startsWith(USER_PROGRAM_ID_PREFIX)) {
    return 'Il backup contiene un id programma non valido.'
  }
  if (existingProgramIds.has(raw.id)) {
    return `Il backup contiene un id programma duplicato «${raw.id}».`
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    return 'Il backup contiene un programma senza nome.'
  }
  if (typeof raw.description !== 'string') {
    return 'Il backup contiene un programma con description non valida.'
  }
  if (!PROGRAM_TYPES.includes(raw.type as CustomProgramType)) {
    return 'Il backup contiene un type programma non ammesso.'
  }
  if (!PROGRAM_STATUSES.includes(raw.status as CustomProgramStatus)) {
    return 'Il backup contiene uno status programma non ammesso.'
  }
  if (
    typeof raw.durationDays !== 'number' ||
    !Number.isInteger(raw.durationDays) ||
    raw.durationDays < 1
  ) {
    return 'Il backup contiene durationDays non valido.'
  }
  if (!isIsoTimestamp(raw.createdAt) || !isIsoTimestamp(raw.updatedAt)) {
    return 'Il backup contiene timestamp programma non validi.'
  }
  if (!Array.isArray(raw.nutritionDays) || !Array.isArray(raw.trainingDays)) {
    return 'Il backup contiene giorni programma non validi.'
  }

  const nutritionDays: CustomProgramMealDay[] = []
  for (const d of raw.nutritionDays) {
    const day = parseMealDayStrict(d, recipes)
    if (typeof day === 'string') return day
    nutritionDays.push(day)
  }
  const trainingDays: CustomProgramWorkoutDay[] = []
  for (const d of raw.trainingDays) {
    const day = parseWorkoutDayStrict(d, exercises)
    if (typeof day === 'string') return day
    trainingDays.push(day)
  }

  const source = parseSourceStrict(raw.source)
  if (typeof source === 'string') return source

  const program: CustomProgram = {
    id: raw.id,
    name: raw.name,
    description: raw.description,
    type: raw.type as CustomProgramType,
    status: raw.status as CustomProgramStatus,
    durationDays: raw.durationDays,
    nutritionDays,
    trainingDays,
    source,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }

  // Programmi active: stessi vincoli di activateCustomProgram (ref active).
  // clinicianClearedActivity è verificato a livello import (ha il profilo).
  if (program.status === 'active') {
    for (const day of program.nutritionDays) {
      for (const slot of Object.keys(day.meals) as (keyof typeof day.meals)[]) {
        const ref = day.meals[slot]
        if (!ref) continue
        const err = assertRecipeRef(ref, recipes, `Giorno ${day.dayNumber}/${slot}`, {
          requireActive: true,
        })
        if (err) return err
      }
      for (const slot of Object.keys(day.alternatives) as (keyof typeof day.alternatives)[]) {
        for (const ref of day.alternatives[slot] ?? []) {
          const err = assertRecipeRef(
            ref,
            recipes,
            `Giorno ${day.dayNumber}/alt/${slot}`,
            { requireActive: true },
          )
          if (err) return err
        }
      }
    }
    for (const day of program.trainingDays) {
      for (const block of day.blocks) {
        const err = assertExerciseRef(
          block.exercise,
          exercises,
          `Giorno ${day.dayNumber}`,
          { requireActive: true },
        )
        if (err) return err
      }
    }
  }

  return program
}

function parseSourceStrict(raw: unknown): CustomProgramSource | string {
  if (!isObject(raw)) {
    return 'Il backup contiene un source programma non valido.'
  }
  if (raw.kind === 'blank') return { kind: 'blank' }
  if (raw.kind === 'builtin-meal-plan' && raw.id === 'MEAL_PLAN_30') {
    return { kind: 'builtin-meal-plan', id: 'MEAL_PLAN_30' }
  }
  if (raw.kind === 'builtin-workout-plan' && raw.id === 'WORKOUT_PLAN_30') {
    return { kind: 'builtin-workout-plan', id: 'WORKOUT_PLAN_30' }
  }
  if (raw.kind === 'custom' && typeof raw.id === 'string' && raw.id.length > 0) {
    return { kind: 'custom', id: raw.id }
  }
  return 'Il backup contiene un source programma non riconosciuto.'
}

function assertRecipeRef(
  ref: RecipeRef,
  recipes: Map<string, UserRecipe>,
  context: string,
  opts?: { requireActive?: boolean },
): string | null {
  if (ref.source === 'builtin') {
    if (!isKnownMealId(ref.id)) {
      return `${context}: ricetta built-in sconosciuta «${ref.id}».`
    }
    return null
  }
  const recipe = recipes.get(ref.id)
  if (!recipe) {
    return `${context}: ricetta utente inesistente «${ref.id}».`
  }
  if (opts?.requireActive && recipe.status !== 'active') {
    return `${context}: ricetta utente non active «${ref.id}» (status=${recipe.status}).`
  }
  return null
}

function assertExerciseRef(
  ref: ExerciseRef,
  exercises: Map<string, UserExercise>,
  context: string,
  opts?: { requireActive?: boolean },
): string | null {
  if (ref.source === 'builtin') {
    const ex = EXERCISE_BY_ID[ref.id]
    if (!ex) {
      return `${context}: esercizio built-in sconosciuto «${ref.id}».`
    }
    if (opts?.requireActive && ex.status !== 'active') {
      return `${context}: esercizio built-in non active «${ref.id}».`
    }
    return null
  }
  const exercise = exercises.get(ref.id)
  if (!exercise) {
    return `${context}: esercizio utente inesistente «${ref.id}».`
  }
  if (opts?.requireActive && exercise.status !== 'active') {
    return `${context}: esercizio utente non active «${ref.id}» (status=${exercise.status}).`
  }
  return null
}

function parseMealDayStrict(
  raw: unknown,
  recipes: Map<string, UserRecipe>,
): CustomProgramMealDay | string {
  if (!isObject(raw)) return 'Giorno nutrizione non valido.'
  if (typeof raw.dayNumber !== 'number' || !Number.isInteger(raw.dayNumber)) {
    return 'Giorno nutrizione: dayNumber non valido.'
  }
  if (typeof raw.title !== 'string') return 'Giorno nutrizione: title obbligatorio.'
  if (!isObject(raw.meals) || !isObject(raw.alternatives)) {
    return 'Giorno nutrizione: meals/alternatives obbligatori.'
  }
  const meals: CustomProgramMealDay['meals'] = {}
  for (const key of Object.keys(raw.meals)) {
    if (!MEAL_SLOTS.includes(key as MealSlot)) {
      return `Giorno nutrizione: slot non ammesso «${key}».`
    }
  }
  for (const slot of MEAL_SLOTS) {
    if (!(slot in raw.meals) || raw.meals[slot] === undefined) continue
    const ref = parseRecipeRef(raw.meals[slot])
    if (!ref) return `Giorno ${raw.dayNumber}: RecipeRef non valido in ${slot}.`
    const err = assertRecipeRef(ref, recipes, `Giorno ${raw.dayNumber}/${slot}`)
    if (err) return err
    meals[slot] = ref
  }
  for (const key of Object.keys(raw.alternatives)) {
    if (!MEAL_SLOTS.includes(key as MealSlot)) {
      return `Giorno nutrizione: alternatives slot non ammesso «${key}».`
    }
  }
  const alternatives: CustomProgramMealDay['alternatives'] = {}
  for (const slot of MEAL_SLOTS) {
    if (!(slot in raw.alternatives) || raw.alternatives[slot] === undefined) continue
    const list = raw.alternatives[slot]
    if (!Array.isArray(list)) {
      return `Giorno ${raw.dayNumber}: alternatives.${slot} non è un array.`
    }
    const refs: RecipeRef[] = []
    for (const item of list) {
      const ref = parseRecipeRef(item)
      if (!ref) {
        return `Giorno ${raw.dayNumber}: RecipeRef non valido in alternatives.${slot}.`
      }
      const err = assertRecipeRef(
        ref,
        recipes,
        `Giorno ${raw.dayNumber}/alt/${slot}`,
      )
      if (err) return err
      refs.push(ref)
    }
    alternatives[slot] = refs
  }
  return {
    dayNumber: raw.dayNumber,
    title: raw.title,
    note: typeof raw.note === 'string' ? raw.note : undefined,
    meals,
    alternatives,
  }
}

function parseWorkoutDayStrict(
  raw: unknown,
  exercises: Map<string, UserExercise>,
): CustomProgramWorkoutDay | string {
  if (!isObject(raw)) return 'Giorno training non valido.'
  if (typeof raw.dayNumber !== 'number' || !Number.isInteger(raw.dayNumber)) {
    return 'Giorno training: dayNumber non valido.'
  }
  if (raw.kind !== 'activity' && raw.kind !== 'recovery') {
    return 'Giorno training: kind non valido.'
  }
  if (typeof raw.title !== 'string') return 'Giorno training: title obbligatorio.'
  if (typeof raw.durationMinutes !== 'number' || !Number.isFinite(raw.durationMinutes)) {
    return 'Giorno training: durationMinutes non valido.'
  }
  if (typeof raw.focus !== 'string') return 'Giorno training: focus obbligatorio.'
  if (typeof raw.cooldownNote !== 'string') {
    return 'Giorno training: cooldownNote obbligatorio.'
  }
  if (!Array.isArray(raw.blocks)) return 'Giorno training: blocks obbligatorio.'
  const blocks: CustomWorkoutBlock[] = []
  for (const b of raw.blocks) {
    if (!isObject(b)) return `Giorno ${raw.dayNumber}: blocco non valido.`
    const exercise = parseExerciseRef(b.exercise)
    if (!exercise) return `Giorno ${raw.dayNumber}: ExerciseRef non valido.`
    const err = assertExerciseRef(
      exercise,
      exercises,
      `Giorno ${raw.dayNumber}`,
    )
    if (err) return err
    blocks.push({
      exercise,
      sets: typeof b.sets === 'number' ? b.sets : undefined,
      reps: typeof b.reps === 'string' ? b.reps : undefined,
      restSeconds: typeof b.restSeconds === 'number' ? b.restSeconds : undefined,
      durationMinutes:
        typeof b.durationMinutes === 'number' ? b.durationMinutes : undefined,
    })
  }
  return {
    dayNumber: raw.dayNumber,
    kind: raw.kind,
    title: raw.title,
    durationMinutes: raw.durationMinutes,
    focus: raw.focus,
    blocks,
    cooldownNote: raw.cooldownNote,
  }
}
