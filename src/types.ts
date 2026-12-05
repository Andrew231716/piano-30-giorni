export const SCHEMA_VERSION = 4
export const STORAGE_KEY = 'piano30.state.v1'

import type {
  CustomProgram,
  FoodItem,
  UserExercise,
  UserRecipe,
} from './lib/personalization/types'

export type {
  FoodItem,
  UserRecipe,
  UserExercise,
  CustomProgram,
  PersonalizationLibraries,
  FoodCategory,
  UserRecipeStatus,
  UserExerciseStatus,
  CustomProgramType,
  CustomProgramStatus,
} from './lib/personalization/types'

export {
  createEmptyPersonalizationLibraries,
  USER_FOOD_ID_PREFIX,
  USER_RECIPE_ID_PREFIX,
  USER_EXERCISE_ID_PREFIX,
  USER_PROGRAM_ID_PREFIX,
  isUserRecipeId,
  isUserExerciseId,
  isUserFoodId,
  isUserProgramId,
} from './lib/personalization/types'

export type SexForFormula = 'male' | 'female' | 'unspecified'
export type DayStatus = 'not-started' | 'partial' | 'completed'
export type LunchRoutine = 'home' | 'other'
export type TabId =
  | 'oggi'
  | 'piano'
  | 'alimentazione'
  | 'allenamento'
  | 'progressi'
  | 'profilo'

export type Habits = {
  portions: boolean
  protein: boolean
  fruitVegetables: boolean
  sweetsManaged: boolean
  hydration: boolean
  restAndAllowedActivity: boolean
}

export type HealthProfile = {
  lumbarDiscHernia: boolean
  radiatingLegPain: boolean
  previousInguinalHerniaRepair: boolean
  clinicianClearedActivity: boolean | null
  allowedActivities: string[]
  restrictedMovements: string[]
  notes?: string
}

export type UserProfile = {
  schemaVersion: number
  onboarded: boolean
  age: number
  sexForFormula: SexForFormula
  heightCm: number
  startWeightKg: number
  goalWeightKg: number
  startDate: string
  calorieTargetKcal: number
  proteinTargetG: number
  carbsTargetG: number
  fatTargetG: number
  lunchRoutine: LunchRoutine
  weekendMealsOut: number
  sweetsPreference: boolean
  health: HealthProfile
}

export type WeightEntry = {
  id: string
  date: string
  weightKg: number
  note?: string
}

export type WaistEntry = {
  id: string
  date: string
  waistCm: number
  note?: string
}

export type DailyActivity = {
  type: string
  durationMinutes?: number
  symptomsDuringOrAfter?: string
}

export type DailyLog = {
  date: string
  dayNumber: number
  habits: Habits
  dayStatus: DayStatus
  mealsOut?: number
  sweetsNote?: string
  notes?: string
  activity?: DailyActivity
}

export type CycleArchive = {
  id: string
  archivedAt: string
  profile: UserProfile
  weightEntries: WeightEntry[]
  waistEntries: WaistEntry[]
  dailyLogs: DailyLog[]
  /** Presente dagli archivi creati con schema ≥ 3. */
  program?: ProgramState
}

export type MealSlot =
  | 'breakfast'
  | 'morningSnack'
  | 'lunch'
  | 'afternoonSnack'
  | 'dinner'

export type WorkoutSessionStatus = 'completed' | 'interrupted' | 'skipped'

export type WorkoutSession = {
  id: string
  date: string
  dayNumber: number
  /** Independent personal template, not tied to the legacy cycle. */
  personalProgramId?: string
  status: WorkoutSessionStatus
  completedAt: string
  discomfort?: string
  notes?: string
}

export type WellbeingEntry = {
  date: string
  energy?: number
  sleep?: number
  stress?: number
  exertion?: number
  bedtime?: string
  wakeTime?: string
  recovery?: number
  notes?: string
}

/** Stato personale del programma (sostituzioni, check pasti, sessioni). */
export type ProgramState = {
  /** date → slot → mealId sostitutivo */
  mealOverridesByDate: Record<string, Partial<Record<MealSlot, string>>>
  /** date → slot → completato */
  mealsCompletedByDate: Record<string, Partial<Record<MealSlot, boolean>>>
  workoutSessions: WorkoutSession[]
  wellbeingByDate: Record<string, WellbeingEntry>
}

export type AppState = {
  pulzTracking?: import('./lib/pulzTracking').PulzTracking
  pulzPreferences?: import('./lib/pulzPersonal').PulzPreferences
  pulzLabRecords?: import('./lib/pulzPersonal').LabRecord[]
  gymFoodDiary?: import('./lib/gymFoodDiary').GymFoodDay[]
  gymLog?: import('./lib/gymLog').GymSet[]
  healthHistory?: import('./lib/appleHealth/history').HealthDay[]
  profile: UserProfile
  weightEntries: WeightEntry[]
  waistEntries: WaistEntry[]
  dailyLogs: DailyLog[]
  cycleArchives: CycleArchive[]
  program: ProgramState
  /** Schema ≥ 4 — librerie personali (vuote dopo migrazione 3→4). */
  userFoodLibrary: FoodItem[]
  userRecipeLibrary: UserRecipe[]
  userExerciseLibrary: UserExercise[]
  customPrograms: CustomProgram[]
}

export type ProgramDayInfo =
  | { kind: 'before'; startDate: string }
  | { kind: 'active'; dayNumber: number; phase: PhaseInfo }
  | { kind: 'after'; dayNumber: number }

export type PhaseInfo = {
  id: 1 | 2 | 3 | 4
  label: string
  range: string
  focus: string
}

export const HABIT_LABELS: Record<keyof Habits, string> = {
  portions: 'Ho rispettato le porzioni previste',
  protein: 'Ho assunto proteine nei pasti principali',
  fruitVegetables: 'Ho mangiato frutta e verdura',
  sweetsManaged: 'Ho gestito i dolci senza eccessi',
  hydration: 'Ho bevuto regolarmente',
  restAndAllowedActivity: 'Ho rispettato riposo e attività consentita',
}

export const EMPTY_HABITS: Habits = {
  portions: false,
  protein: false,
  fruitVegetables: false,
  sweetsManaged: false,
  hydration: false,
  restAndAllowedActivity: false,
}

export function createEmptyProgramState(): ProgramState {
  return {
    mealOverridesByDate: {},
    mealsCompletedByDate: {},
    workoutSessions: [],
    wellbeingByDate: {},
  }
}

