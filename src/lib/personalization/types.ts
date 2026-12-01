/**
 * Tipi Schema 4 — librerie personali e programmi custom.
 * I blob immagini vivono in IndexedDB; qui solo mediaAssetId opzionale.
 */

import type { ExerciseConstraint, Ingredient, MacroTotals, MealSlot } from '../../content/programTypes'
import type { DayMealPlan, DayWorkoutPlan, WorkoutBlock } from '../../content/programTypes'

export type FoodCategory =
  | 'protein'
  | 'carb'
  | 'vegetable'
  | 'fruit'
  | 'dairy'
  | 'fat'
  | 'other'

export type FoodItem = {
  id: string
  name: string
  category: FoodCategory
  description?: string
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  /** Riferimento opzionale a MediaAsset in IndexedDB. */
  mediaAssetId?: string
  createdAt: string
  updatedAt: string
}

export type UserRecipeStatus = 'draft' | 'active' | 'archived'

/**
 * Ingrediente ricetta utente.
 * `foodItemId` opzionale collega un FoodItem per il calcolo nutrizionale.
 * Compatibile con Ingredient built-in (name + amount).
 */
export type UserRecipeIngredient = Ingredient & {
  foodItemId?: string
}

export type UserRecipe = {
  id: string
  name: string
  description: string
  ingredients: UserRecipeIngredient[]
  /** Porzioni rese dalla ricetta. */
  servings: number
  steps: string[]
  prepMinutes: number
  macros: MacroTotals
  category: string
  status: UserRecipeStatus
  /** Immagine principale opzionale (MediaAsset IndexedDB). */
  mediaAssetId?: string
  createdAt: string
  updatedAt: string
}

export type UserExerciseStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'archived'

export type UserExerciseDifficulty = 'facile' | 'moderato'

export type UserExerciseCategory =
  | 'mobilita'
  | 'forza'
  | 'respirazione'
  | 'equilibrio'
  | 'recupero'
  | 'altro'

export const USER_EXERCISE_CATEGORIES: UserExerciseCategory[] = [
  'mobilita',
  'forza',
  'respirazione',
  'equilibrio',
  'recupero',
  'altro',
]

export type UserExercise = {
  id: string
  name: string
  description: string
  instructions: string[]
  durationMinutes?: number
  sets?: number
  reps?: string
  /** Recupero suggerito (secondi), se previsto. */
  restSeconds?: number
  equipment: string
  difficulty: UserExerciseDifficulty
  /** Vincoli richiesti da exerciseSafety — obbligatori da pending_review in poi. */
  constraintsRespected: ExerciseConstraint[]
  safetyNotes: string[]
  status: UserExerciseStatus
  alternativeId?: string
  /** Posizione iniziale (testo libero). */
  startingPosition?: string
  /** Categoria UI per filtri. */
  category?: UserExerciseCategory
  /** Note generali utente. */
  notes?: string
  /** Limitazioni dichiarate. */
  limitations?: string
  /** Media opzionale (IndexedDB MediaAsset). */
  mediaAssetId?: string
  createdAt: string
  updatedAt: string
}

export type CustomProgramType = 'nutrition' | 'training' | 'combined'
export type CustomProgramStatus = 'draft' | 'active' | 'archived'

/** Riferimento a ricetta built-in o utente. */
export type RecipeRef = {
  source: 'builtin' | 'user'
  id: string
}

/** Riferimento a esercizio built-in o utente. */
export type ExerciseRef = {
  source: 'builtin' | 'user'
  id: string
}

export type CustomProgramMealDay = {
  dayNumber: number
  title: string
  note?: string
  meals: Partial<Record<MealSlot, RecipeRef>>
  alternatives: Partial<Record<MealSlot, RecipeRef[]>>
}

export type CustomWorkoutBlock = {
  exercise: ExerciseRef
  sets?: number
  reps?: string
  restSeconds?: number
  durationMinutes?: number
}

export type CustomProgramWorkoutDay = {
  dayNumber: number
  kind: 'activity' | 'recovery'
  title: string
  durationMinutes: number
  focus: string
  blocks: CustomWorkoutBlock[]
  cooldownNote: string
}

export type CustomProgramSource =
  | { kind: 'builtin-meal-plan'; id: 'MEAL_PLAN_30' }
  | { kind: 'builtin-workout-plan'; id: 'WORKOUT_PLAN_30' }
  | { kind: 'custom'; id: string }
  | { kind: 'blank' }

export type CustomProgram = {
  id: string
  name: string
  description: string
  type: CustomProgramType
  status: CustomProgramStatus
  durationDays: number
  nutritionDays: CustomProgramMealDay[]
  trainingDays: CustomProgramWorkoutDay[]
  source: CustomProgramSource
  createdAt: string
  updatedAt: string
}

export type PersonalizationLibraries = {
  userFoodLibrary: FoodItem[]
  userRecipeLibrary: UserRecipe[]
  userExerciseLibrary: UserExercise[]
  customPrograms: CustomProgram[]
}

export const FOOD_CATEGORIES: readonly FoodCategory[] = [
  'protein',
  'carb',
  'vegetable',
  'fruit',
  'dairy',
  'fat',
  'other',
] as const

export const USER_FOOD_ID_PREFIX = 'user-food-'
export const USER_RECIPE_ID_PREFIX = 'user-recipe-'
export const USER_EXERCISE_ID_PREFIX = 'user-ex-'
export const USER_PROGRAM_ID_PREFIX = 'user-prog-'

export function createEmptyPersonalizationLibraries(): PersonalizationLibraries {
  return {
    userFoodLibrary: [],
    userRecipeLibrary: [],
    userExerciseLibrary: [],
    customPrograms: [],
  }
}

export function newUserFoodId(): string {
  return `${USER_FOOD_ID_PREFIX}${crypto.randomUUID()}`
}

export function newUserRecipeId(): string {
  return `${USER_RECIPE_ID_PREFIX}${crypto.randomUUID()}`
}

export function newUserExerciseId(): string {
  return `${USER_EXERCISE_ID_PREFIX}${crypto.randomUUID()}`
}

export function newUserProgramId(): string {
  return `${USER_PROGRAM_ID_PREFIX}${crypto.randomUUID()}`
}

export function isUserRecipeId(id: string): boolean {
  return id.startsWith(USER_RECIPE_ID_PREFIX)
}

export function isUserExerciseId(id: string): boolean {
  return id.startsWith(USER_EXERCISE_ID_PREFIX)
}

export function isUserFoodId(id: string): boolean {
  return id.startsWith(USER_FOOD_ID_PREFIX)
}

export function isUserProgramId(id: string): boolean {
  return id.startsWith(USER_PROGRAM_ID_PREFIX)
}

/** Snapshot immutabile di un DayMealPlan built-in (solo lettura). */
export type BuiltinMealPlanSnapshot = ReadonlyArray<Readonly<DayMealPlan>>

/** Snapshot immutabile di un DayWorkoutPlan built-in (solo lettura). */
export type BuiltinWorkoutPlanSnapshot = ReadonlyArray<Readonly<DayWorkoutPlan>>

export type BuiltinWorkoutBlockSnapshot = Readonly<WorkoutBlock>
