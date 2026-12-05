import { emptyGymFoodDay, isGymFoodDay, validGymFoodActivity, type GymFoodDay } from './gymFoodDiary'
import type { AppState, WeightEntry, WaistEntry } from '../types'
import { validGymLog, type GymSet } from './gymLog'
import { validateDate } from './validation'

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function readGymFoodBackup(text: string) {
  const root: unknown = JSON.parse(text)
  const data = record(root) ? root.data : null
  if (!record(data) || !record(data.profile) ||
    !['weightData', 'waistHistory', 'gymSets'].some(key => Array.isArray(data[key]))) {
    throw Error('Seleziona un backup JSON esportato dal Profilo di Gym & Food.')
  }
  let skipped = 0
  const weights: WeightEntry[] = []
  const waists: WaistEntry[] = []
  const sets: GymSet[] = []
  for (const field of ['weightData', 'waistHistory', 'gymSets'] as const) {
    const rows = data[field]
    if (rows === undefined) continue
    if (!Array.isArray(rows)) throw Error('Sezione del backup non valida: ' + field)
    for (const entry of rows) {
      if (!record(entry)) { skipped++; continue }
      const date = entry.date === 'Oggi' && field === 'weightData' ? data.dayKey : entry.date
      if (typeof date !== 'string' || validateDate(date)) { skipped++; continue }
      if (field === 'gymSets') {
        const item = { id: entry.id, date, machine: entry.machine, reps: entry.reps, kg: entry.load,
          ...(entry.day === 'A' || entry.day === 'B' || entry.day === 'C' ? { plan: entry.day } : {}),
          ...(typeof entry.exercise === 'string' && entry.exercise.trim() && entry.exercise.length <= 100 ? { exercise: entry.exercise } : {}) }
        const candidate = [item]
        if (validGymLog(candidate)) sets.push(candidate[0])
        else skipped++
      } else if (field === 'weightData' && typeof entry.value === 'number' && entry.value >= 30 && entry.value <= 300) {
        weights.push({ id: 'gf-weight-' + date, date, weightKg: entry.value })
      } else if (field === 'waistHistory' && typeof entry.cm === 'number' && entry.cm >= 40 && entry.cm <= 200) {
        waists.push({ id: 'gf-waist-' + date, date, waistCm: entry.cm })
      } else skipped++
    }
  }
  const days = new Map<string, GymFoodDay>()
  const rows = Array.isArray(data.history) ? [...data.history] : []
  if (data.dayKey && Array.isArray(data.meals)) rows.push({ date: data.dayKey, meals: data.meals,
    water: data.water, steps: data.steps, workoutDone: data.completedWorkout })
  for (const row of rows) {
    if (!isGymFoodDay(row)) { skipped++; continue }
    days.set(row.date, { date: row.date, water: row.water, steps: row.steps, workoutDone: row.workoutDone,
      meals: row.meals.map(({ name, slot, calories, checked, protein, carbs, fat }) => ({ name, slot, calories, checked, protein, carbs, fat })) })
  }
  if (record(data.plannedMeals)) for (const [date, meals] of Object.entries(data.plannedMeals)) {
    if (validateDate(date) || !Array.isArray(meals)) { skipped++; continue }
    const previous = days.get(date) ?? emptyGymFoodDay(date)
    if (previous.meals.length) continue
    const candidate = { ...previous, meals: meals.map(m => record(m) ? {
      name: m.name, slot: m.slot, calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat, checked: false
    } : m) }
    if (!isGymFoodDay(candidate)) { skipped++; continue }
    days.set(date, candidate)
  }
  if (record(data.overrides)) for (const [date, activity] of Object.entries(data.overrides)) {
    if (validateDate(date) || !validGymFoodActivity(activity)) { skipped++; continue }
    days.set(date, { ...(days.get(date) ?? emptyGymFoodDay(date)), activity })
  }
  return { weights, waists, sets, diary: [...days.values()], skipped }
}

export function mergeGymFood(state: AppState, data: ReturnType<typeof readGymFoodBackup>) {
  function addMissing<T>(old: T[], incoming: T[], key: (entry: T) => string) {
    const map = new Map(old.map(entry => [key(entry), entry]))
    const added = []
    for (const entry of incoming) if (!map.has(key(entry))) {
      map.set(key(entry), entry)
      added.push(entry)
    }
    return [...old, ...added]
  }
  return { ...state,
    weightEntries: addMissing(state.weightEntries, data.weights, e => e.date).sort((a,b) => a.date.localeCompare(b.date)),
    waistEntries: addMissing(state.waistEntries, data.waists, e => e.date).sort((a,b) => a.date.localeCompare(b.date)),
    gymFoodDiary: addMissing(state.gymFoodDiary ?? [], data.diary, e => e.date).sort((a,b) => b.date.localeCompare(a.date)),
    gymLog: addMissing(state.gymLog ?? [], data.sets, e => e.id),
  }
}
