import { parseLocalDate, toLocalDateString } from './dates'

export type GymSet = { id: string; date: string; machine: string; kg: number; reps: number; plan?: 'A' | 'B' | 'C'; exercise?: string }

export function validGymLog(value: unknown): value is GymSet[] {
  if (!Array.isArray(value)) return false
  const ids = new Set<string>()
  return value.every(row => {
    if (!row || typeof row.id !== 'string' || !row.id || ids.has(row.id)) return false
    ids.add(row.id)
    return typeof row.date === 'string' && toLocalDateString(parseLocalDate(row.date)) === row.date &&
      typeof row.machine === 'string' && row.machine.trim().length > 0 && row.machine.length <= 100 &&
      Number.isFinite(row.kg) && row.kg >= 0 && Number.isSafeInteger(row.reps) && row.reps > 0 &&
      (row.plan === undefined || row.plan === 'A' || row.plan === 'B' || row.plan === 'C') &&
      (row.exercise === undefined || (typeof row.exercise === 'string' && row.exercise.trim().length > 0 && row.exercise.length <= 100))
  })
}
