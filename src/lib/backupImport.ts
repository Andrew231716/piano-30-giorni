import { validTracking } from './pulzTracking'
import { validPulzPreferences, validLabRecords } from './pulzPersonal'
import { validGymFoodDiary } from './gymFoodDiary'
import { validGymLog } from './gymLog'
import { validHealthHistory } from './appleHealth/history'
import { isClockTime } from './wellbeing'
import { isKnownMealId } from '../content/mealIds'
import type {
  AppState,
  CycleArchive,
  DailyLog,
  Habits,
  HealthProfile,
  MealSlot,
  ProgramState,
  UserProfile,
  WaistEntry,
  WeightEntry,
  WellbeingEntry,
  WorkoutSession,
  WorkoutSessionStatus,
} from '../types'
import {
  SCHEMA_VERSION,
  createEmptyPersonalizationLibraries,
  createEmptyProgramState,
  isUserRecipeId,
} from '../types'
import { addDays, daysBetween } from './dates'
import { activateCustomProgram } from './personalization/customPrograms'
import { parsePersonalizationLibrariesStrict } from './personalization/parseLibraries'
import { isValidWellbeingScore, NOTE_MAX_LENGTH } from './wellbeing'
import { validateDate } from './validation'

const MEAL_SLOTS: MealSlot[] = [
  'breakfast',
  'morningSnack',
  'lunch',
  'afternoonSnack',
  'dinner',
]

const WORKOUT_STATUSES: WorkoutSessionStatus[] = [
  'completed',
  'interrupted',
  'skipped',
]

export type ImportResult =
  | { ok: true; state: AppState }
  | { ok: false; error: string }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isWithin(value: unknown, min: number, max: number): value is number {
  return isFiniteNumber(value) && value >= min && value <= max
}

function fail(error: string): ImportResult {
  return { ok: false, error }
}

function requireArray(
  value: unknown,
  missingMessage: string,
  typeMessage: string,
): unknown[] | string {
  if (value === undefined) return missingMessage
  if (!Array.isArray(value)) return typeMessage
  return value
}

function parseStrictHabits(raw: unknown): Habits | string {
  if (!isObject(raw)) return 'Il backup contiene una checklist malformata.'
  const keys = [
    'portions',
    'protein',
    'fruitVegetables',
    'sweetsManaged',
    'hydration',
    'restAndAllowedActivity',
  ] as const
  for (const key of keys) {
    if (!isBoolean(raw[key])) {
      return 'Il backup contiene una checklist malformata.'
    }
  }
  return {
    portions: raw.portions as boolean,
    protein: raw.protein as boolean,
    fruitVegetables: raw.fruitVegetables as boolean,
    sweetsManaged: raw.sweetsManaged as boolean,
    hydration: raw.hydration as boolean,
    restAndAllowedActivity: raw.restAndAllowedActivity as boolean,
  }
}

function parseStrictHealth(raw: unknown): HealthProfile | string {
  if (!isObject(raw)) return 'Il backup è incompleto: manca il profilo.'
  if (!isBoolean(raw.lumbarDiscHernia)) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (!isBoolean(raw.radiatingLegPain)) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (!isBoolean(raw.previousInguinalHerniaRepair)) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (
    raw.clinicianClearedActivity !== true &&
    raw.clinicianClearedActivity !== false &&
    raw.clinicianClearedActivity !== null
  ) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (!Array.isArray(raw.allowedActivities) || !raw.allowedActivities.every(isString)) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (
    !Array.isArray(raw.restrictedMovements) ||
    !raw.restrictedMovements.every(isString)
  ) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  if (raw.notes !== undefined && !isString(raw.notes)) {
    return 'Il backup contiene dati sanitari non validi.'
  }
  return {
    lumbarDiscHernia: raw.lumbarDiscHernia,
    radiatingLegPain: raw.radiatingLegPain,
    previousInguinalHerniaRepair: raw.previousInguinalHerniaRepair,
    clinicianClearedActivity: raw.clinicianClearedActivity,
    allowedActivities: [...raw.allowedActivities],
    restrictedMovements: [...raw.restrictedMovements],
    notes: isString(raw.notes) ? raw.notes : undefined,
  }
}

function parseStrictProfile(raw: unknown): UserProfile | string {
  if (raw === undefined || raw === null) {
    return 'Il backup è incompleto: manca il profilo.'
  }
  if (!isObject(raw)) return 'Il backup è incompleto: manca il profilo.'

  if (!isBoolean(raw.onboarded)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.age, 14, 100)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (
    raw.sexForFormula !== 'male' &&
    raw.sexForFormula !== 'female' &&
    raw.sexForFormula !== 'unspecified'
  ) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.heightCm, 100, 250)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.startWeightKg, 30, 300)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.goalWeightKg, 30, 300)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isString(raw.startDate) || validateDate(raw.startDate)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.calorieTargetKcal, 800, 6000)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.proteinTargetG, 0, 500)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.carbsTargetG, 0, 800)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.fatTargetG, 0, 400)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (raw.lunchRoutine !== 'home' && raw.lunchRoutine !== 'other') {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isWithin(raw.weekendMealsOut, 0, 14)) {
    return 'Il backup contiene un profilo non valido.'
  }
  if (!isBoolean(raw.sweetsPreference)) {
    return 'Il backup contiene un profilo non valido.'
  }

  const health = parseStrictHealth(raw.health)
  if (typeof health === 'string') return health

  return {
    schemaVersion: SCHEMA_VERSION,
    onboarded: raw.onboarded,
    age: raw.age,
    sexForFormula: raw.sexForFormula,
    heightCm: raw.heightCm,
    startWeightKg: raw.startWeightKg,
    goalWeightKg: raw.goalWeightKg,
    startDate: raw.startDate,
    calorieTargetKcal: raw.calorieTargetKcal,
    proteinTargetG: raw.proteinTargetG,
    carbsTargetG: raw.carbsTargetG,
    fatTargetG: raw.fatTargetG,
    lunchRoutine: raw.lunchRoutine,
    weekendMealsOut: raw.weekendMealsOut,
    sweetsPreference: raw.sweetsPreference,
    health,
  }
}

function parseStrictWeightEntries(raw: unknown): WeightEntry[] | string {
  const arr = requireArray(
    raw,
    'Il backup è incompleto: mancano le misurazioni del peso.',
    'Il backup contiene misurazioni non valide.',
  )
  if (typeof arr === 'string') return arr

  const entries: WeightEntry[] = []
  for (const item of arr) {
    if (!isObject(item)) return 'Il backup contiene misurazioni non valide.'
    if (!isString(item.id) || item.id.length === 0) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (!isString(item.date) || validateDate(item.date)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (!isWithin(item.weightKg, 30, 300)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (item.note !== undefined && !isString(item.note)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    entries.push({
      id: item.id,
      date: item.date,
      weightKg: item.weightKg,
      note: isString(item.note) ? item.note : undefined,
    })
  }
  return entries
}

function parseStrictWaistEntries(raw: unknown): WaistEntry[] | string {
  const arr = requireArray(
    raw,
    'Il backup è incompleto: mancano le misurazioni del girovita.',
    'Il backup contiene misurazioni non valide.',
  )
  if (typeof arr === 'string') return arr

  const entries: WaistEntry[] = []
  for (const item of arr) {
    if (!isObject(item)) return 'Il backup contiene misurazioni non valide.'
    if (!isString(item.id) || item.id.length === 0) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (!isString(item.date) || validateDate(item.date)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (!isWithin(item.waistCm, 40, 200)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    if (item.note !== undefined && !isString(item.note)) {
      return 'Il backup contiene misurazioni non valide.'
    }
    entries.push({
      id: item.id,
      date: item.date,
      waistCm: item.waistCm,
      note: isString(item.note) ? item.note : undefined,
    })
  }
  return entries
}

function parseStrictDailyLogs(raw: unknown): DailyLog[] | string {
  const arr = requireArray(
    raw,
    'Il backup è incompleto: mancano le registrazioni giornaliere.',
    'Il backup contiene registrazioni giornaliere non valide.',
  )
  if (typeof arr === 'string') return arr

  const logs: DailyLog[] = []
  for (const item of arr) {
    if (!isObject(item)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    if (!isString(item.date) || validateDate(item.date)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    if (!isWithin(item.dayNumber, 0, 30)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    const habits = parseStrictHabits(item.habits)
    if (typeof habits === 'string') return habits
    if (
      item.dayStatus !== 'completed' &&
      item.dayStatus !== 'partial' &&
      item.dayStatus !== 'not-started'
    ) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    if (item.mealsOut !== undefined && !isWithin(item.mealsOut, 0, 20)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    if (item.sweetsNote !== undefined && !isString(item.sweetsNote)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }
    if (item.notes !== undefined && !isString(item.notes)) {
      return 'Il backup contiene registrazioni giornaliere non valide.'
    }

    let activity: DailyLog['activity']
    if (item.activity !== undefined) {
      if (!isObject(item.activity)) {
        return 'Il backup contiene registrazioni giornaliere non valide.'
      }
      if (!isString(item.activity.type)) {
        return 'Il backup contiene registrazioni giornaliere non valide.'
      }
      if (
        item.activity.durationMinutes !== undefined &&
        !isWithin(item.activity.durationMinutes, 0, 1440)
      ) {
        return 'Il backup contiene registrazioni giornaliere non valide.'
      }
      if (
        item.activity.symptomsDuringOrAfter !== undefined &&
        !isString(item.activity.symptomsDuringOrAfter)
      ) {
        return 'Il backup contiene registrazioni giornaliere non valide.'
      }
      activity = {
        type: item.activity.type,
        durationMinutes: isWithin(item.activity.durationMinutes, 0, 1440)
          ? item.activity.durationMinutes
          : undefined,
        symptomsDuringOrAfter: isString(item.activity.symptomsDuringOrAfter)
          ? item.activity.symptomsDuringOrAfter
          : undefined,
      }
    }

    logs.push({
      date: item.date,
      dayNumber: item.dayNumber,
      habits,
      dayStatus: item.dayStatus,
      mealsOut: isWithin(item.mealsOut, 0, 20) ? item.mealsOut : undefined,
      sweetsNote: isString(item.sweetsNote) ? item.sweetsNote : undefined,
      notes: isString(item.notes) ? item.notes : undefined,
      activity,
    })
  }
  return logs
}

function parseStrictCycleArchive(
  raw: unknown,
  programOptions: StrictProgramOptions = {},
): CycleArchive | string {
  if (!isObject(raw)) return 'Il backup contiene archivi cicli non validi.'
  if (!isString(raw.id) || raw.id.length === 0) {
    return 'Il backup contiene archivi cicli non validi.'
  }
  if (!isString(raw.archivedAt) || validateDate(raw.archivedAt)) {
    return 'Il backup contiene archivi cicli non validi.'
  }
  const profile = parseStrictProfile(raw.profile)
  if (typeof profile === 'string') {
    if (profile.includes('profilo')) {
      return 'Il backup contiene archivi cicli non validi.'
    }
    return 'Il backup contiene archivi cicli non validi.'
  }
  const weightEntries = parseStrictWeightEntries(raw.weightEntries)
  if (typeof weightEntries === 'string') {
    return 'Il backup contiene archivi cicli non validi.'
  }
  const waistEntries = parseStrictWaistEntries(raw.waistEntries)
  if (typeof waistEntries === 'string') {
    return 'Il backup contiene archivi cicli non validi.'
  }
  const dailyLogs = parseStrictDailyLogs(raw.dailyLogs)
  if (typeof dailyLogs === 'string') {
    return 'Il backup contiene archivi cicli non validi.'
  }
  let program: ProgramState | undefined
  // Archivi storici senza proprietà program → ok.
  // program: null (campo presente ma nullo) → rifiuto.
  if ('program' in raw) {
    if (raw.program === null) {
      return 'Il backup contiene archivi cicli non validi.'
    }
    if (raw.program !== undefined) {
      const parsed = parseStrictProgramState(
        raw.program,
        profile.startDate,
        programOptions,
      )
      if (typeof parsed === 'string') {
        return 'Il backup contiene archivi cicli non validi.'
      }
      program = parsed
    }
  }
  return {
    id: raw.id,
    archivedAt: raw.archivedAt,
    profile,
    weightEntries,
    waistEntries,
    dailyLogs,
    program,
  }
}

/**
 * Parser rigoroso di ProgramState per importazione manuale.
 * Nessun filtro silenzioso: dati malformati → messaggio di errore.
 */
export type StrictProgramOptions = {
  /** ID ricette utente ammessi negli override (Schema 4). */
  allowedUserRecipeIds?: ReadonlySet<string>
}

export function parseStrictProgramState(
  raw: unknown,
  programStartDate: string,
  options: StrictProgramOptions = {},
): ProgramState | string {
  // null è un valore presente ma invalido: non equivale all’assenza del campo.
  if (raw === null) {
    return 'Il backup contiene dati del programma non validi.'
  }
  if (raw === undefined) {
    return createEmptyProgramState()
  }
  if (!isObject(raw)) {
    return 'Il backup contiene dati del programma non validi.'
  }

  const requiredKeys = [
    'mealOverridesByDate',
    'mealsCompletedByDate',
    'workoutSessions',
    'wellbeingByDate',
  ] as const
  for (const key of requiredKeys) {
    if (!(key in raw) || raw[key] === undefined) {
      return 'Il backup contiene dati del programma incompleti.'
    }
  }

  const mealOverrides = parseStrictMealOverrides(
    raw.mealOverridesByDate,
    options.allowedUserRecipeIds,
  )
  if (typeof mealOverrides === 'string') return mealOverrides

  const mealChecks = parseStrictMealChecks(raw.mealsCompletedByDate)
  if (typeof mealChecks === 'string') return mealChecks

  const sessions = parseStrictWorkoutSessions(raw.workoutSessions, programStartDate)
  if (typeof sessions === 'string') return sessions

  const wellbeing = parseStrictWellbeingMap(raw.wellbeingByDate)
  if (typeof wellbeing === 'string') return wellbeing

  return {
    mealOverridesByDate: mealOverrides,
    mealsCompletedByDate: mealChecks,
    workoutSessions: sessions,
    wellbeingByDate: wellbeing,
  }
}

function isAllowedMealOverrideId(
  mealId: string,
  allowedUserRecipeIds?: ReadonlySet<string>,
): boolean {
  if (isKnownMealId(mealId)) return true
  if (allowedUserRecipeIds?.has(mealId) && isUserRecipeId(mealId)) return true
  return false
}

function parseStrictMealOverrides(
  raw: unknown,
  allowedUserRecipeIds?: ReadonlySet<string>,
): Record<string, Partial<Record<MealSlot, string>>> | string {
  if (!isObject(raw)) {
    return 'Il backup contiene sostituzioni pasti non valide.'
  }
  const out: Record<string, Partial<Record<MealSlot, string>>> = {}
  for (const [date, slots] of Object.entries(raw)) {
    if (validateDate(date)) {
      return 'Il backup contiene date non valide nel programma.'
    }
    if (!isObject(slots)) {
      return 'Il backup contiene sostituzioni pasti non valide.'
    }
    for (const key of Object.keys(slots)) {
      if (!MEAL_SLOTS.includes(key as MealSlot)) {
        return 'Il backup contiene slot pasto non ammessi.'
      }
    }
    const mapped: Partial<Record<MealSlot, string>> = {}
    for (const slot of MEAL_SLOTS) {
      if (!(slot in slots) || slots[slot] === undefined) continue
      const mealId = slots[slot]
      if (!isString(mealId) || mealId.length === 0) {
        return 'Il backup contiene sostituzioni pasti non valide.'
      }
      if (!isAllowedMealOverrideId(mealId, allowedUserRecipeIds)) {
        return 'Il backup contiene un pasto sostitutivo sconosciuto.'
      }
      mapped[slot] = mealId
    }
    out[date] = mapped
  }
  return out
}

function parseStrictMealChecks(
  raw: unknown,
): Record<string, Partial<Record<MealSlot, boolean>>> | string {
  if (!isObject(raw)) {
    return 'Il backup contiene completamenti pasti non validi.'
  }
  const out: Record<string, Partial<Record<MealSlot, boolean>>> = {}
  for (const [date, slots] of Object.entries(raw)) {
    if (validateDate(date)) {
      return 'Il backup contiene date non valide nel programma.'
    }
    if (!isObject(slots)) {
      return 'Il backup contiene completamenti pasti non validi.'
    }
    for (const key of Object.keys(slots)) {
      if (!MEAL_SLOTS.includes(key as MealSlot)) {
        return 'Il backup contiene slot pasto non ammessi.'
      }
    }
    const mapped: Partial<Record<MealSlot, boolean>> = {}
    for (const slot of MEAL_SLOTS) {
      if (!(slot in slots) || slots[slot] === undefined) continue
      if (!isBoolean(slots[slot])) {
        return 'Il backup contiene completamenti pasti non validi.'
      }
      mapped[slot] = slots[slot] as boolean
    }
    out[date] = mapped
  }
  return out
}

function parseStrictWorkoutSessions(
  raw: unknown,
  programStartDate: string,
): WorkoutSession[] | string {
  if (!Array.isArray(raw)) {
    return 'Il backup contiene sessioni di attività non valide.'
  }
  const sessions: WorkoutSession[] = []
  for (const item of raw) {
    if (!isObject(item)) {
      return 'Il backup contiene sessioni di attività non valide.'
    }
    if (!isString(item.id) || item.id.length === 0) {
      return 'Il backup contiene sessioni di attività non valide.'
    }
    if (!isString(item.date) || validateDate(item.date)) {
      return 'Il backup contiene date non valide nelle sessioni di attività.'
    }
    if (!isWithin(item.dayNumber, 1, 30) || !Number.isInteger(item.dayNumber)) {
      return 'Il backup contiene un giorno programma non valido nelle sessioni.'
    }
    if (!WORKOUT_STATUSES.includes(item.status as WorkoutSessionStatus)) {
      return 'Il backup contiene uno stato sessione non ammesso.'
    }
    if (!isString(item.completedAt) || item.completedAt.length === 0) {
      return 'Il backup contiene sessioni di attività non valide.'
    }
    if(item.personalProgramId!==undefined&&(!isString(item.personalProgramId)||!item.personalProgramId.length||item.personalProgramId.length>200))return 'Identificativo scheda personale non valido.'
    // Keep strict date checks for legacy cycle records only.
    const offset = daysBetween(programStartDate, item.date)
    if (item.personalProgramId===undefined && offset >= 0 && offset < 30) {
      const expected = offset + 1
      if (item.dayNumber !== expected) {
        return 'Il backup contiene sessioni con giorno programma incoerente rispetto alla data.'
      }
      if (item.date !== addDays(programStartDate, expected - 1)) {
        return 'Il backup contiene sessioni con giorno programma incoerente rispetto alla data.'
      }
    }
    if (item.discomfort !== undefined) {
      if (!isString(item.discomfort) || item.discomfort.length > NOTE_MAX_LENGTH) {
        return 'Il backup contiene annotazioni di fastidio non valide.'
      }
    }
    if (item.notes !== undefined) {
      if (!isString(item.notes) || item.notes.length > NOTE_MAX_LENGTH) {
        return 'Il backup contiene note di sessione non valide.'
      }
    }
    sessions.push({
      id: item.id,
      date: item.date,
      dayNumber: item.dayNumber as number,
      personalProgramId: isString(item.personalProgramId) ? item.personalProgramId : undefined,
      status: item.status as WorkoutSessionStatus,
      completedAt: item.completedAt,
      discomfort: isString(item.discomfort) ? item.discomfort : undefined,
      notes: isString(item.notes) ? item.notes : undefined,
    })
  }
  return sessions
}

function parseStrictWellbeingMap(
  raw: unknown,
): Record<string, WellbeingEntry> | string {
  if (!isObject(raw)) {
    return 'Il backup contiene dati di benessere non validi.'
  }
  const out: Record<string, WellbeingEntry> = {}
  for (const [date, entry] of Object.entries(raw)) {
    if (validateDate(date)) {
      return 'Il backup contiene date non valide nei dati di benessere.'
    }
    if (!isObject(entry)) {
      return 'Il backup contiene dati di benessere non validi.'
    }
    if (!('date' in entry) || entry.date === undefined) {
      return 'Il backup contiene dati di benessere incompleti (manca la data interna).'
    }
    if (!isString(entry.date) || validateDate(entry.date)) {
      return 'Il backup contiene date non valide nei dati di benessere.'
    }
    if (entry.date !== date) {
      return 'Il backup contiene date di benessere incoerenti rispetto alla chiave.'
    }
    for (const key of ['bedtime', 'wakeTime'] as const) {
      if (entry[key] !== undefined && !isClockTime(entry[key])) {
        return 'Il backup contiene un orario del sonno non valido.'
      }
    }
    if (entry.energy !== undefined && !isValidWellbeingScore(entry.energy)) {
      return 'Il backup contiene un valore di energia non valido (ammessi interi da 1 a 5).'
    }
    if (entry.sleep !== undefined && !isValidWellbeingScore(entry.sleep)) {
      return 'Il backup contiene un valore di sonno non valido (ammessi interi da 1 a 5).'
    }
    if (entry.stress !== undefined && !isValidWellbeingScore(entry.stress)) {
      return 'Il backup contiene un valore di stress non valido (ammessi interi da 1 a 5).'
    }
    if (entry.recovery !== undefined && !isValidWellbeingScore(entry.recovery)) {
      return 'Il backup contiene un valore di recupero non valido (ammessi interi da 1 a 5).'
    }
    if (entry.exertion !== undefined && !isValidWellbeingScore(entry.exertion)) {
      return 'Il backup contiene un valore di sforzo non valido (ammessi interi da 1 a 5).'
    }
    if (entry.notes !== undefined) {
      if (!isString(entry.notes) || entry.notes.length > NOTE_MAX_LENGTH) {
        return 'Il backup contiene note di benessere non valide.'
      }
    }
    out[date] = {
      date: entry.date,
      bedtime: isClockTime(entry.bedtime) ? entry.bedtime : undefined,
      wakeTime: isClockTime(entry.wakeTime) ? entry.wakeTime : undefined,
      energy: entry.energy as number | undefined,
      stress: entry.stress as number | undefined,
      recovery: entry.recovery as number | undefined,
      exertion: entry.exertion as number | undefined,
      sleep: entry.sleep as number | undefined,
      notes: isString(entry.notes) ? entry.notes : undefined,
    }
  }
  return out
}

function parseStrictCycleArchives(
  raw: unknown,
  programOptions: StrictProgramOptions = {},
): CycleArchive[] | string {
  if (!Array.isArray(raw)) {
    return 'Il backup contiene archivi cicli non validi.'
  }
  const archives: CycleArchive[] = []
  for (const item of raw) {
    const parsed = parseStrictCycleArchive(item, programOptions)
    if (typeof parsed === 'string') return parsed
    archives.push(parsed)
  }
  return archives
}

function detectSchemaKind(
  raw: Record<string, unknown>,
  profile: Record<string, unknown>,
): 'v1' | 'v2' | 'v3' | 'v4' | 'unknown' {
  const version = profile.schemaVersion
  if (version === 1) return 'v1'
  if (version === 2) return 'v2'
  if (version === 3) return 'v3'
  if (version === 4) return 'v4'
  if (version === undefined || version === null) {
    return 'cycleArchives' in raw ? 'v2' : 'v1'
  }
  return 'unknown'
}

/**
 * Validazione rigorosa di un backup JSON già parsato.
 * Nessun fallback silenzioso: campi obbligatori mancanti o tipi errati → rifiuto.
 */
export function parseBackupStrict(raw: unknown): ImportResult {
  if (raw === null) {
    return fail('Il formato del backup non è supportato.')
  }
  if (Array.isArray(raw)) {
    return fail('Il formato del backup non è supportato.')
  }
  if (!isObject(raw)) {
    return fail('Il formato del backup non è supportato.')
  }

  if (!('profile' in raw) || raw.profile === undefined) {
    return fail('Il backup è incompleto: manca il profilo.')
  }
  if (!isObject(raw.profile)) {
    return fail('Il backup è incompleto: manca il profilo.')
  }

  const kind = detectSchemaKind(raw, raw.profile)
  if (kind === 'unknown') {
    return fail('Il formato del backup non è supportato.')
  }

  const profile = parseStrictProfile(raw.profile)
  if (typeof profile === 'string') return fail(profile)

  const weightEntries = parseStrictWeightEntries(raw.weightEntries)
  if (typeof weightEntries === 'string') return fail(weightEntries)

  const waistEntries = parseStrictWaistEntries(raw.waistEntries)
  if (typeof waistEntries === 'string') return fail(waistEntries)

  const dailyLogs = parseStrictDailyLogs(raw.dailyLogs)
  if (typeof dailyLogs === 'string') return fail(dailyLogs)

  // Librerie Schema 4 prima degli archivi (riferimenti override nei cicli).
  // V1–V3 → migrazione esplicita a librerie vuote (compatibilità).
  let libraries = createEmptyPersonalizationLibraries()
  let allowedUserRecipeIds: ReadonlySet<string> | undefined
  if (kind === 'v4') {
    const parsedLibs = parsePersonalizationLibrariesStrict(raw)
    if (!parsedLibs.ok) return fail(parsedLibs.error)
    libraries = parsedLibs.value

    // Nessun bypass delle gate di attivazione esercizio via import:
    // senza clinicianClearedActivity gli active diventano pending_review.
    if (profile.health.clinicianClearedActivity !== true) {
      libraries = {
        ...libraries,
        userExerciseLibrary: libraries.userExerciseLibrary.map((ex) =>
          ex.status === 'active'
            ? { ...ex, status: 'pending_review' as const }
            : ex,
        ),
      }
    }

    // Programmi marcati active devono superare le stesse regole di activateCustomProgram.
    for (const program of libraries.customPrograms) {
      if (program.status !== 'active') continue
      const checked = activateCustomProgram(program, {
        userRecipes: libraries.userRecipeLibrary,
        userExercises: libraries.userExerciseLibrary,
        clinicianClearedActivity: profile.health.clinicianClearedActivity,
      })
      if (!checked.ok) {
        return fail(
          `Programma attivo «${program.name}» non importabile: ${checked.errors[0]}`,
        )
      }
    }

    // Override pasti: qualsiasi ricetta presente in libreria (anche draft per
    // storico); la selezione UI resta solo active.
    allowedUserRecipeIds = new Set(libraries.userRecipeLibrary.map((r) => r.id))
  }
  const programOptions: StrictProgramOptions = { allowedUserRecipeIds }

  let cycleArchives: CycleArchive[]
  if (kind === 'v1') {
    // Migrazione esplicita V1 → schema corrente: nessun archivio.
    cycleArchives = []
  } else {
    if (!('cycleArchives' in raw) || raw.cycleArchives === undefined) {
      return fail('Il backup è incompleto: manca l’archivio cicli.')
    }
    const archives = parseStrictCycleArchives(raw.cycleArchives, programOptions)
    if (typeof archives === 'string') return fail(archives)
    cycleArchives = archives
  }

  // V1/V2 senza program → vuoto (migrazione esplicita).
  // V3/V4: proprietà assente → vuoto; program: null → REJECT; presente → rigoroso.
  let program = createEmptyProgramState()
  if (kind === 'v3' || kind === 'v4') {
    if ('program' in raw) {
      if (raw.program === null) {
        return fail('Il backup contiene dati del programma non validi.')
      }
      if (raw.program !== undefined) {
        const parsed = parseStrictProgramState(raw.program, profile.startDate, {
          allowedUserRecipeIds,
        })
        if (typeof parsed === 'string') return fail(parsed)
        program = parsed
      }
    }
  } else if ('program' in raw) {
    if (raw.program === null) {
      return fail('Il backup contiene dati del programma non validi.')
    }
    if (raw.program !== undefined) {
      const parsed = parseStrictProgramState(raw.program, profile.startDate)
      if (typeof parsed === 'string') return fail(parsed)
      program = parsed
    }
  }

  if (raw.pulzTracking!==undefined&&!validTracking(raw.pulzTracking)) return fail('Dati personalizzazione e diario PULZ non validi.')
  if (raw.pulzPreferences !== undefined && !validPulzPreferences(raw.pulzPreferences)) return fail('Preferenze PULZ non valide.')
  if (raw.pulzLabRecords !== undefined && !validLabRecords(raw.pulzLabRecords)) return fail('Archivio esami non valido.')
  if (raw.gymFoodDiary !== undefined && !validGymFoodDiary(raw.gymFoodDiary)) return fail('Diario Gym & Food non valido.')
  if (raw.gymLog !== undefined && !validGymLog(raw.gymLog)) return fail('Il registro macchine nel backup non è valido.')
  if (raw.healthHistory !== undefined && !validHealthHistory(raw.healthHistory)) {
    return fail('Lo storico Apple Salute nel backup non è valido.')
  }
  return {
    ok: true,
    state: {
      ...(validTracking(raw.pulzTracking)?{pulzTracking:raw.pulzTracking}:{}),
      ...(validPulzPreferences(raw.pulzPreferences) ? { pulzPreferences:raw.pulzPreferences } : {}),
      ...(validLabRecords(raw.pulzLabRecords) ? { pulzLabRecords:raw.pulzLabRecords } : {}),
      ...(validGymFoodDiary(raw.gymFoodDiary) ? { gymFoodDiary: raw.gymFoodDiary } : {}),
      ...(raw.gymLog ? { gymLog: raw.gymLog } : {}),
      ...(raw.healthHistory ? { healthHistory: raw.healthHistory.sort((a,b) => b.date.localeCompare(a.date)) } : {}),
      profile,
      weightEntries,
      waistEntries,
      dailyLogs,
      cycleArchives,
      program,
      ...libraries,
    },
  }
}

/** Analizza una stringa backup. Non scrive su localStorage. */
export function importBackupJson(json: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json) as unknown
  } catch {
    return fail('Il file selezionato non è un JSON valido.')
  }
  return parseBackupStrict(parsed)
}
