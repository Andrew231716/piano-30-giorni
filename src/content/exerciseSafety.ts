import { EXERCISE_CATALOG, EXERCISE_BY_ID } from './exerciseCatalog'
import { WORKOUT_PLAN_30 } from './workoutPlan30'

/** Pattern sul nome: l’esercizio non deve chiamarsi come un movimento vietato. */
const FORBIDDEN_NAME_PATTERNS = [
  /jump/i,
  /burpee/i,
  /jumping\s*jack/i,
  /sprint/i,
  /\bcorsa\b/i,
  /russian\s*twist/i,
  /crunch/i,
  /sit[\s-]?up/i,
  /torsione/i,
  /manubri/i,
  /\bpesi\b/i,
  /elastico/i,
]

/**
 * Nella descrizione, segnala solo se si propone un movimento vietato
 * (non se si invita a evitarlo: es. "senza corsa", "evita i salti").
 */
const FORBIDDEN_PRESCRIPTION_PATTERNS = [
  /\b(esegui|fai|aggiungi|usa|con)\s+(salti|burpee|jumping\s*jack|sprint|corsa|russian\s*twist|crunch|sit[\s-]?up|torsioni|manubri|pesi|elastici)\b/i,
  /\b(salti|burpee|jumping\s*jack|sprint|russian\s*twist|crunch|sit[\s-]?up)\b/i,
]

function descriptionLooksForbidden(text: string): boolean {
  const lower = text.toLowerCase()
  // Frasi di esclusione tipiche non contano come violazione.
  if (
    /senza\s+(corsa|salti|pesi|carichi|torsioni|crunch|sit[\s-]?up)/i.test(lower) ||
    /evita(re)?\s+(corsa|salti|pesi|carichi|torsioni|crunch)/i.test(lower) ||
    /non\s+(correre|saltare|twist|alzare|fare\s+crunch)/i.test(lower)
  ) {
    return false
  }
  return FORBIDDEN_PRESCRIPTION_PATTERNS.some((pat) => pat.test(text))
}

/** Verifica che nessun esercizio attivo del programma violi i vincoli dichiarati. */
export function assertActiveProgramSafety(): string[] {
  const errors: string[] = []
  for (const day of WORKOUT_PLAN_30) {
    for (const block of day.blocks) {
      const ex = EXERCISE_BY_ID[block.exerciseId]
      if (!ex) {
        errors.push(`Giorno ${day.dayNumber}: esercizio mancante ${block.exerciseId}`)
        continue
      }
      if (ex.status !== 'active') {
        errors.push(
          `Giorno ${day.dayNumber}: esercizio non attivo nel piano (${ex.id})`,
        )
      }
      for (const pat of FORBIDDEN_NAME_PATTERNS) {
        if (pat.test(ex.name)) {
          errors.push(`Esercizio sospetto: ${ex.id}`)
        }
      }
      if (descriptionLooksForbidden(ex.description) || descriptionLooksForbidden(ex.name)) {
        errors.push(`Esercizio sospetto: ${ex.id}`)
      }
      const required = [
        'no-jump',
        'no-load',
        'no-twist',
        'no-crunch',
        'no-run',
        'bodyweight-only',
      ] as const
      for (const c of required) {
        if (!ex.constraintsRespected.includes(c)) {
          errors.push(`${ex.id} manca vincolo ${c}`)
        }
      }
    }
  }
  for (const ex of EXERCISE_CATALOG) {
    if (ex.status === 'pending_review') continue
    for (const pat of FORBIDDEN_NAME_PATTERNS) {
      if (pat.test(ex.name)) errors.push(`Nome vietato in attivo: ${ex.id}`)
    }
  }
  return [...new Set(errors)]
}
