import { addDays } from './dates'
import type { AppState, WellbeingEntry } from '../types'

/** Validazione input benessere (UI + stato + import). */

export const WELLBEING_SCORE_MIN = 1
export const WELLBEING_SCORE_MAX = 5
export const NOTE_MAX_LENGTH = 1000

export function isValidWellbeingScore(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= WELLBEING_SCORE_MIN &&
    value <= WELLBEING_SCORE_MAX
  )
}

/** Accetta stringa vuota → undefined; altrimenti solo interi 1–5. */
export function parseWellbeingScoreInput(raw: string): {
  ok: true
  value: number | undefined
} | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (trimmed === '') return { ok: true, value: undefined }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'Inserisci un numero intero da 1 a 5.' }
  }
  const n = Number(trimmed)
  if (!isValidWellbeingScore(n)) {
    return { ok: false, error: 'Inserisci un valore da 1 a 5.' }
  }
  return { ok: true, value: n }
}

export function clampNote(raw: string, max = NOTE_MAX_LENGTH): string {
  if (raw.length <= max) return raw
  return raw.slice(0, max)
}

export const WELLBEING_METRICS = {
  energy: 'Energia',
  sleep: 'Qualità del sonno',
  recovery: 'Recupero',
  stress: 'Stress',
  exertion: 'Sforzo',
} as const

export type WellbeingMetric = keyof typeof WELLBEING_METRICS
export const SCORE_KEYS = Object.keys(WELLBEING_METRICS) as WellbeingMetric[]

export function isClockTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function nightDuration(entry?: WellbeingEntry): string | null {
  if (!isClockTime(entry?.bedtime) || !isClockTime(entry?.wakeTime)) return null
  const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))
  const duration = (minutes(entry.wakeTime) - minutes(entry.bedtime) + 1440) % 1440
  return duration ? Math.floor(duration / 60) + ' h ' + duration % 60 + ' min' : null
}

export function journalInsight(date: string, entries: Record<string, WellbeingEntry>): string {
  const entry = entries[date]
  if (!entry || !SCORE_KEYS.some(key => entry[key] !== undefined)) {
    return 'Come hai dormito? Apri il diario per registrare il tuo primo valore di oggi.'
  }
  for (const key of SCORE_KEYS) {
    const current = entry[key]
    if (current === undefined) continue
    const history = Array.from({ length: 7 }, (_, index) => entries[addDays(date, -index - 1)]?.[key])
      .filter((value): value is number => value !== undefined)
    if (history.length < 2) continue
    const mean = history.reduce((a, b) => a + b, 0) / history.length
    const formatted = mean.toLocaleString('it-IT', { maximumFractionDigits: 1 })
    return `${WELLBEING_METRICS[key]} oggi: ${current}/5. Nella settimana precedente la tua media era ${formatted}/5 su ${history.length} giorni registrati.`
  }
  return 'Ritrovi le tue valutazioni in Progressi, dove puoi confrontarle giorno per giorno.'
}

/** Current edits take precedence over archived records. */
export function wellbeingHistory(state: Pick<AppState,'cycleArchives'|'program'|'dailyLogs'>): Record<string,WellbeingEntry> {
 const result:Record<string,WellbeingEntry>={}
 for(const archive of state.cycleArchives){
  Object.assign(result,archive.program?.wellbeingByDate??{})
  for(const log of archive.dailyLogs)if(log.notes?.trim())result[log.date]={...result[log.date],date:log.date,notes:log.notes}
 }
 Object.assign(result,state.program?.wellbeingByDate??{})
 for(const log of state.dailyLogs)if(log.notes?.trim())result[log.date]={...result[log.date],date:log.date,notes:log.notes}
 return result
}
