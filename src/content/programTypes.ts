/** Tipi dei contenuti statici del programma (non persistiti interamente in localStorage). */

export type MealSlot =
  | 'breakfast'
  | 'morningSnack'
  | 'lunch'
  | 'afternoonSnack'
  | 'dinner'

export const MEAL_SLOTS: MealSlot[] = [
  'breakfast',
  'morningSnack',
  'lunch',
  'afternoonSnack',
  'dinner',
]

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Colazione',
  morningSnack: 'Spuntino mattutino',
  lunch: 'Pranzo',
  afternoonSnack: 'Spuntino pomeridiano',
  dinner: 'Cena',
}

export type MacroTotals = {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type Ingredient = {
  name: string
  amount: string
}

export type MealRecipe = {
  id: string
  name: string
  description: string
  ingredients: Ingredient[]
  steps: string[]
  prepMinutes: number
  macros: MacroTotals
  tags: string[]
  portable?: boolean
  weekendFriendly?: boolean
  includesSweet?: boolean
}

export type DayMealPlan = {
  dayNumber: number
  title: string
  note?: string
  meals: Partial<Record<MealSlot, string>>
  alternatives: Partial<Record<MealSlot, string[]>>
}

export type ExerciseConstraint =
  | 'no-jump'
  | 'no-load'
  | 'no-twist'
  | 'no-crunch'
  | 'no-run'
  | 'bodyweight-only'

export type ExerciseStatus = 'active' | 'pending_review'

export type Exercise = {
  id: string
  name: string
  description: string
  instructions: string[]
  difficulty: 'facile' | 'moderato'
  constraintsRespected: ExerciseConstraint[]
  safetyNotes: string[]
  status: ExerciseStatus
  alternativeId?: string
  defaultSets?: number
  defaultReps?: string
  defaultRestSeconds?: number
}

export type WorkoutBlock = {
  exerciseId: string
  sets?: number
  reps?: string
  restSeconds?: number
  durationMinutes?: number
}

export type DayWorkoutPlan = {
  dayNumber: number
  kind: 'activity' | 'recovery'
  title: string
  durationMinutes: number
  focus: string
  blocks: WorkoutBlock[]
  cooldownNote: string
}
