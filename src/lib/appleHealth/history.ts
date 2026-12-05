export type HealthDay = {
  date: string
  nightMinutes?: number
  sleepMinutes?: number
  restingBpm?: number
  hrvMs?: number
  workouts?: number
  remMinutes?: number
  coreMinutes?: number
  deepMinutes?: number
  respiratoryRate?: number
  oxygenPercent?: number
  vo2Max?: number
  wristTemperatureC?: number
  exerciseMinutes?: number
  workoutMinutes?: number
  steps?: number
  activeKcal?: number
  /** Explicit conflict from an XML import: do not retain older contradictory sleep stages. */
  sleepStagesConflict?: boolean
  sources: string[]
}

export function validHealthHistory(value: unknown): value is HealthDay[] {
  if (!Array.isArray(value)) return false
  const dates = new Set<string>()
  return value.every(day => {
    if (!day || typeof day !== 'object' || typeof day.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day.date) || dates.has(day.date)) return false
    const timestamp = Date.parse(day.date)
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== day.date) return false
    dates.add(day.date)
    const keys = ['nightMinutes', 'sleepMinutes', 'restingBpm', 'hrvMs', 'workouts', 'remMinutes', 'coreMinutes', 'deepMinutes', 'respiratoryRate', 'oxygenPercent', 'vo2Max', 'wristTemperatureC', 'exerciseMinutes', 'workoutMinutes', 'steps', 'activeKcal'] as const
    return Array.isArray(day.sources) && day.sources.every((s: unknown) => typeof s === 'string') &&
      keys.some(k => day[k] !== undefined) &&
      (day.sleepStagesConflict===undefined||typeof day.sleepStagesConflict==='boolean') &&
      keys.every(k => day[k] === undefined || (Number.isFinite(day[k]) && day[k] >= 0)) &&
      (day.oxygenPercent === undefined || day.oxygenPercent <= 100)
  })
}
