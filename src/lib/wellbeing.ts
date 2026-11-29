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
