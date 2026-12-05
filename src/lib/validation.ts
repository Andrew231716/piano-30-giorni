import { validTracking } from './pulzTracking'
import { validPulzPreferences, validLabRecords } from './pulzPersonal'
import { validGymFoodDiary } from './gymFoodDiary'
import { validGymLog } from './gymLog'
import { validHealthHistory } from './appleHealth/history'
import { isClockTime } from './wellbeing'
import type {
  AppState,
  CycleArchive,
  DailyLog,
  Habits,
  MealSlot,
  ProgramState,
  UserProfile,
  WaistEntry,
  WeightEntry,
  WellbeingEntry,
  WorkoutSession,
} from '../types'
import { EMPTY_HABITS, SCHEMA_VERSION, createEmptyProgramState } from '../types'
import { migrateStateToSchema4 } from './personalization/migrate'
import { isValidWellbeingScore, NOTE_MAX_LENGTH } from './wellbeing'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isWithin(value: unknown, min: number, max: number): value is number {
  return isFiniteNumber(value) && value >= min && value <= max
}

export function validateWeightKg(value: number): string | null {
  if (!Number.isFinite(value)) return 'Inserisci un peso valido'
  if (value < 30 || value > 300) return 'Il peso deve essere tra 30 e 300 kg'
  return null
}

export function validateHeightCm(value: number): string | null {
  if (!Number.isFinite(value)) return 'Inserisci un’altezza valida'
  if (value < 100 || value > 250) return 'L’altezza deve essere tra 100 e 250 cm'
  return null
}

export function validateWaistCm(value: number): string | null {
  if (!Number.isFinite(value)) return 'Inserisci una misura valida'
  if (value < 40 || value > 200) return 'La circonferenza deve essere tra 40 e 200 cm'
  return null
}

export function validateAge(value: number): string | null {
  if (!Number.isFinite(value)) return 'Inserisci un’età valida'
  if (value < 14 || value > 100) return 'L’età deve essere tra 14 e 100 anni'
  return null
}

export function validateDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Data non valida'
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return 'Data non valida'
  }
  return null
}

function parseHabits(raw: unknown): Habits {
  if (!isObject(raw)) return { ...EMPTY_HABITS }
  return {
    portions: raw.portions === true,
    protein: raw.protein === true,
    fruitVegetables: raw.fruitVegetables === true,
    sweetsManaged: raw.sweetsManaged === true,
    hydration: raw.hydration === true,
    restAndAllowedActivity: raw.restAndAllowedActivity === true,
  }
}

function parseProfile(raw: unknown, fallback: UserProfile): UserProfile {
  if (!isObject(raw)) return fallback
  const healthRaw = isObject(raw.health) ? raw.health : {}
  return {
    ...fallback,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    onboarded: raw.onboarded === true,
    age: isWithin(raw.age, 14, 100) ? raw.age : fallback.age,
    sexForFormula:
      raw.sexForFormula === 'male' ||
      raw.sexForFormula === 'female' ||
      raw.sexForFormula === 'unspecified'
        ? raw.sexForFormula
        : fallback.sexForFormula,
    heightCm: isWithin(raw.heightCm, 100, 250) ? raw.heightCm : fallback.heightCm,
    startWeightKg: isWithin(raw.startWeightKg, 30, 300)
      ? raw.startWeightKg
      : fallback.startWeightKg,
    goalWeightKg: isWithin(raw.goalWeightKg, 30, 300)
      ? raw.goalWeightKg
      : fallback.goalWeightKg,
    startDate: isString(raw.startDate) && !validateDate(raw.startDate)
      ? raw.startDate
      : fallback.startDate,
    calorieTargetKcal: isWithin(raw.calorieTargetKcal, 800, 6000)
      ? raw.calorieTargetKcal
      : fallback.calorieTargetKcal,
    proteinTargetG: isWithin(raw.proteinTargetG, 0, 500)
      ? raw.proteinTargetG
      : fallback.proteinTargetG,
    carbsTargetG: isWithin(raw.carbsTargetG, 0, 800)
      ? raw.carbsTargetG
      : fallback.carbsTargetG,
    fatTargetG: isWithin(raw.fatTargetG, 0, 400)
      ? raw.fatTargetG
      : fallback.fatTargetG,
    lunchRoutine: raw.lunchRoutine === 'other' ? 'other' : 'home',
    weekendMealsOut: isWithin(raw.weekendMealsOut, 0, 14)
      ? raw.weekendMealsOut
      : fallback.weekendMealsOut,
    sweetsPreference: typeof raw.sweetsPreference === 'boolean'
      ? raw.sweetsPreference
      : fallback.sweetsPreference,
    health: {
      lumbarDiscHernia: typeof healthRaw.lumbarDiscHernia === 'boolean'
        ? healthRaw.lumbarDiscHernia
        : fallback.health.lumbarDiscHernia,
      radiatingLegPain: typeof healthRaw.radiatingLegPain === 'boolean'
        ? healthRaw.radiatingLegPain
        : fallback.health.radiatingLegPain,
      previousInguinalHerniaRepair: typeof healthRaw.previousInguinalHerniaRepair === 'boolean'
        ? healthRaw.previousInguinalHerniaRepair
        : fallback.health.previousInguinalHerniaRepair,
      clinicianClearedActivity:
        healthRaw.clinicianClearedActivity === true
          ? true
          : healthRaw.clinicianClearedActivity === false
            ? false
            : null,
      allowedActivities: Array.isArray(healthRaw.allowedActivities)
        ? healthRaw.allowedActivities.filter(isString)
        : [],
      restrictedMovements: Array.isArray(healthRaw.restrictedMovements)
        ? healthRaw.restrictedMovements.filter(isString)
        : [],
      notes: isString(healthRaw.notes) ? healthRaw.notes : undefined,
    },
  }
}

function parseWeightEntries(raw: unknown): WeightEntry[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isObject)
    .map((item) => ({
      id: isString(item.id) && item.id.length > 0 ? item.id : crypto.randomUUID(),
      date: isString(item.date) ? item.date : '',
      weightKg: isFiniteNumber(item.weightKg) ? item.weightKg : NaN,
      note: isString(item.note) ? item.note : undefined,
    }))
    .filter((entry) =>
      !validateDate(entry.date) && isWithin(entry.weightKg, 30, 300),
    )
}

function parseWaistEntries(raw: unknown): WaistEntry[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isObject)
    .map((item) => ({
      id: isString(item.id) && item.id.length > 0 ? item.id : crypto.randomUUID(),
      date: isString(item.date) ? item.date : '',
      waistCm: isFiniteNumber(item.waistCm) ? item.waistCm : NaN,
      note: isString(item.note) ? item.note : undefined,
    }))
    .filter((entry) =>
      !validateDate(entry.date) && isWithin(entry.waistCm, 40, 200),
    )
}

function parseDailyLogs(raw: unknown): DailyLog[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isObject)
    .map((item) => {
      const habits = parseHabits(item.habits)
      const status =
        item.dayStatus === 'completed' ||
        item.dayStatus === 'partial' ||
        item.dayStatus === 'not-started'
          ? item.dayStatus
          : 'not-started'
      return {
        date: isString(item.date) ? item.date : '',
        dayNumber: isWithin(item.dayNumber, 0, 30) ? item.dayNumber : 0,
        habits,
        dayStatus: status,
        mealsOut: isWithin(item.mealsOut, 0, 20) ? item.mealsOut : undefined,
        sweetsNote: isString(item.sweetsNote) ? item.sweetsNote : undefined,
        notes: isString(item.notes) ? item.notes : undefined,
        activity: isObject(item.activity)
          ? {
              type: isString(item.activity.type) ? item.activity.type : '',
              durationMinutes: isWithin(item.activity.durationMinutes, 0, 1440)
                ? item.activity.durationMinutes
                : undefined,
              symptomsDuringOrAfter: isString(item.activity.symptomsDuringOrAfter)
                ? item.activity.symptomsDuringOrAfter
                : undefined,
            }
          : undefined,
      } satisfies DailyLog
    })
    .filter((entry) => !validateDate(entry.date))
}

const MEAL_SLOTS: MealSlot[] = [
  'breakfast',
  'morningSnack',
  'lunch',
  'afternoonSnack',
  'dinner',
]

function parseMealSlotMap(
  raw: unknown,
): Record<string, Partial<Record<MealSlot, string>>> {
  if (!isObject(raw)) return {}
  const out: Record<string, Partial<Record<MealSlot, string>>> = {}
  for (const [date, slots] of Object.entries(raw)) {
    if (!isObject(slots)) continue
    const mapped: Partial<Record<MealSlot, string>> = {}
    for (const slot of MEAL_SLOTS) {
      if (isString(slots[slot]) && slots[slot].length > 0) mapped[slot] = slots[slot]
    }
    out[date] = mapped
  }
  return out
}

function parseMealChecks(
  raw: unknown,
): Record<string, Partial<Record<MealSlot, boolean>>> {
  if (!isObject(raw)) return {}
  const out: Record<string, Partial<Record<MealSlot, boolean>>> = {}
  for (const [date, slots] of Object.entries(raw)) {
    if (!isObject(slots)) continue
    const mapped: Partial<Record<MealSlot, boolean>> = {}
    for (const slot of MEAL_SLOTS) {
      if (typeof slots[slot] === 'boolean') mapped[slot] = slots[slot]
    }
    out[date] = mapped
  }
  return out
}

function parseWorkoutSessions(raw: unknown): WorkoutSession[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isObject).flatMap((item) => {
    if (!isString(item.id) || !isString(item.date) || validateDate(item.date)) return []
    if (!isWithin(item.dayNumber, 1, 30)) return []
    if (
      item.status !== 'completed' &&
      item.status !== 'interrupted' &&
      item.status !== 'skipped'
    ) {
      return []
    }
    if (!isString(item.completedAt)) return []
    return [{
      id: item.id,
      date: item.date,
      dayNumber: item.dayNumber,
      personalProgramId: isString(item.personalProgramId) && item.personalProgramId.length>0 && item.personalProgramId.length<=200 ? item.personalProgramId : undefined,
      status: item.status,
      completedAt: item.completedAt,
      discomfort: isString(item.discomfort) ? item.discomfort : undefined,
      notes: isString(item.notes) ? item.notes : undefined,
    }]
  })
}

function parseWellbeing(raw: unknown): Record<string, WellbeingEntry> {
  if (!isObject(raw)) return {}
  const out: Record<string, WellbeingEntry> = {}
  for (const [date, entry] of Object.entries(raw)) {
    if (!isObject(entry)) continue
    out[date] = {
      date: isString(entry.date) ? entry.date : date,
      bedtime: isClockTime(entry.bedtime) ? entry.bedtime : undefined,
      wakeTime: isClockTime(entry.wakeTime) ? entry.wakeTime : undefined,
      energy: isValidWellbeingScore(entry.energy) ? entry.energy : undefined,
      stress: isValidWellbeingScore(entry.stress) ? entry.stress : undefined,
      recovery: isValidWellbeingScore(entry.recovery) ? entry.recovery : undefined,
      exertion: isValidWellbeingScore(entry.exertion) ? entry.exertion : undefined,
      sleep: isValidWellbeingScore(entry.sleep) ? entry.sleep : undefined,
      notes:
        isString(entry.notes) && entry.notes.length <= NOTE_MAX_LENGTH
          ? entry.notes
          : isString(entry.notes)
            ? entry.notes.slice(0, NOTE_MAX_LENGTH)
            : undefined,
    }
  }
  return out
}

export function parseProgramState(raw: unknown): ProgramState {
  if (!isObject(raw)) return createEmptyProgramState()
  return {
    mealOverridesByDate: parseMealSlotMap(raw.mealOverridesByDate),
    mealsCompletedByDate: parseMealChecks(raw.mealsCompletedByDate),
    workoutSessions: parseWorkoutSessions(raw.workoutSessions),
    wellbeingByDate: parseWellbeing(raw.wellbeingByDate),
  }
}

function parseCycleArchives(raw: unknown, fallback: UserProfile): CycleArchive[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isObject).flatMap((item) => {
    if (!isString(item.archivedAt) || validateDate(item.archivedAt)) return []
    // Require a real profile object with a valid startDate so a missing/empty
    // profile cannot be silently replaced by the current fallback profile.
    if (!isObject(item.profile)) return []
    if (!isString(item.profile.startDate) || validateDate(item.profile.startDate)) {
      return []
    }
    return [{
      id: isString(item.id) && item.id.length > 0 ? item.id : crypto.randomUUID(),
      archivedAt: item.archivedAt,
      profile: parseProfile(item.profile, fallback),
      weightEntries: parseWeightEntries(item.weightEntries),
      waistEntries: parseWaistEntries(item.waistEntries),
      dailyLogs: parseDailyLogs(item.dailyLogs),
      program: item.program === undefined ? undefined : parseProgramState(item.program),
    }]
  })
}

export function parseAppState(raw: unknown, fallback: AppState): AppState | null {
  if (!isObject(raw)) return null
  try {
    const profile = parseProfile(raw.profile, fallback.profile)
    const base = {
      profile: { ...profile, schemaVersion: SCHEMA_VERSION },
      weightEntries: parseWeightEntries(raw.weightEntries),
      waistEntries: parseWaistEntries(raw.waistEntries),
      dailyLogs: parseDailyLogs(raw.dailyLogs),
      // Legacy V1 backups have no archive collection; their data remains intact.
      cycleArchives: parseCycleArchives(raw.cycleArchives, fallback.profile),
      // V1/V2 senza program → stato vuoto (migrazione esplicita a schema 3+).
      program: parseProgramState(raw.program),
      userFoodLibrary: raw.userFoodLibrary,
      userRecipeLibrary: raw.userRecipeLibrary,
      userExerciseLibrary: raw.userExerciseLibrary,
      customPrograms: raw.customPrograms,
    }
    // Migrazione deterministica idempotente → schema 4 (librerie vuote se assenti).
    const state = migrateStateToSchema4(base)
    if (validTracking(raw.pulzTracking)) state.pulzTracking = raw.pulzTracking
    if (validPulzPreferences(raw.pulzPreferences)) state.pulzPreferences = raw.pulzPreferences
    if (validLabRecords(raw.pulzLabRecords)) state.pulzLabRecords = raw.pulzLabRecords
    if (validGymFoodDiary(raw.gymFoodDiary)) state.gymFoodDiary = raw.gymFoodDiary
    if (validGymLog(raw.gymLog)) state.gymLog = raw.gymLog
    if (validHealthHistory(raw.healthHistory)) state.healthHistory = raw.healthHistory.sort((a,b) => b.date.localeCompare(a.date))
    return state
  } catch {
    return null
  }
}
