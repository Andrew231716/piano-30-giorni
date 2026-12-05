export type GymFoodActivity = { kind: 'workout' | 'sport' | 'rest'; label: string; minutes: number; plan?: 'A' | 'B' | 'C' }
export type GymFoodMeal = { name: string; slot: string; checked: boolean; calories: number; protein?: number; carbs?: number; fat?: number }
export type GymFoodDay = {
  date: string
  meals: GymFoodMeal[]
  water: number
  steps: number
  workoutDone: boolean
  activity?: GymFoodActivity
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
export function validGymFoodActivity(value: unknown): value is GymFoodActivity {
  if (!value || typeof value !== 'object') return false
  const a = value as Partial<GymFoodActivity>
  return (a.kind === 'workout' || a.kind === 'sport' || a.kind === 'rest') &&
    typeof a.label === 'string' && a.label.trim().length > 0 && a.label.length <= 200 &&
    finite(a.minutes) && a.minutes <= 240 &&
    (a.plan === undefined || a.plan === 'A' || a.plan === 'B' || a.plan === 'C')
}

export function emptyGymFoodDay(date: string): GymFoodDay {
  return { date, meals: [], water: 0, steps: 0, workoutDone: false }
}
export function isGymFoodDay(value: unknown): value is GymFoodDay {
  if (!value || typeof value !== 'object') return false
  const day = value as Partial<GymFoodDay>
  return typeof day.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
    Number.isFinite(Date.parse(day.date)) && new Date(day.date).toISOString().slice(0,10) === day.date &&
    finite(day.water) && finite(day.steps) && typeof day.workoutDone === 'boolean' &&
    (day.activity === undefined || validGymFoodActivity(day.activity)) &&
    Array.isArray(day.meals) && day.meals.every(m => m && typeof m.name === 'string' &&
      typeof m.slot === 'string' && typeof m.checked === 'boolean' && finite(m.calories) &&
      [m.protein, m.carbs, m.fat].every(n => n === undefined || finite(n)))
}
export function validGymFoodDiary(value: unknown): value is GymFoodDay[] {
  return Array.isArray(value) && value.every(isGymFoodDay) && new Set(value.map(d => d.date)).size === value.length
}
export function upsertGymFoodDay(days: GymFoodDay[] = [], date: string, patch: Partial<Omit<GymFoodDay, 'date'>>) {
  const next = { ...(days.find(d => d.date === date) ?? emptyGymFoodDay(date)), ...patch, date }
  if (!isGymFoodDay(next)) throw Error('Diario non valido.')
  return [...days.filter(d => d.date !== date), next].sort((a,b) => b.date.localeCompare(a.date))
}
