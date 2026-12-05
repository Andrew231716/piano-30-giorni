export type GymFoodDay = {
  date: string
  meals: { name: string; slot: string; checked: boolean; calories: number }[]
  water: number
  steps: number
  workoutDone: boolean
}

export function isGymFoodDay(value: unknown): value is GymFoodDay {
  if (!value || typeof value !== 'object') return false
  const day = value as Partial<GymFoodDay>
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  return typeof day.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
    Number.isFinite(Date.parse(day.date)) && new Date(day.date).toISOString().slice(0,10) === day.date &&
    finite(day.water) && finite(day.steps) && typeof day.workoutDone === 'boolean' &&
    Array.isArray(day.meals) && day.meals.every(m => m && typeof m.name === 'string' &&
      typeof m.slot === 'string' && typeof m.checked === 'boolean' && finite(m.calories))
}
export function validGymFoodDiary(value: unknown): value is GymFoodDay[] {
  return Array.isArray(value) && value.every(isGymFoodDay) && new Set(value.map(d => d.date)).size === value.length
}
