import { EXERCISE_CATALOG, EXERCISE_BY_ID } from './exerciseCatalog'
import type { Exercise, ExerciseConstraint } from './programTypes'
import { WORKOUT_PLAN_30 } from './workoutPlan30'

const REQUIRED_CONSTRAINTS: ExerciseConstraint[] = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
]

/** Pattern sul nome: l’esercizio non deve chiamarsi come un movimento vietato. */
const FORBIDDEN_NAME_PATTERNS = [
  /jump/i,
  /burpee/i,
  /jumping\s*jack/i,
  /sprint/i,
  /\bcorsa\b/i,
  /russian\s*twist/i,
  /\bcrunch\b/i,
  /sit[\s-]?up/i,
  /torsione/i,
  /manubri/i,
  /\bpesi\b/i,
  /elastico/i,
]

/**
 * Nella descrizione/istruzioni, segnala solo se si propone un movimento vietato
 * (non se si invita a evitarlo: es. "senza corsa", "evita i salti").
 */
const FORBIDDEN_PRESCRIPTION_PATTERNS = [
  /\b(esegui|fai|aggiungi|usa|con)\s+(salti|burpee|jumping\s*jack|sprint|corsa|russian\s*twist|crunch|sit[\s-]?up|torsioni|manubri|pesi|elastici)\b/i,
  /\b(salti|burpee|jumping\s*jack|sprint|russian\s*twist|sit[\s-]?up)\b/i,
]

const TWIST_PRESCRIPTION =
  /\b(torci|torcere|torsione|ruota\s+il\s+busto|ruotare\s+il\s+busto|twist)\b/i

function isExclusionPhrase(text: string): boolean {
  const lower = text.toLowerCase()
  return (
    /senza\s+(corsa|salti|pesi|carichi|torsioni|torcere|twist|crunch|sit[\s-]?up|rotazioni)/i.test(
      lower,
    ) ||
    /evita(re)?\s+(corsa|salti|pesi|carichi|torsioni|crunch|rotazioni|torcere)/i.test(
      lower,
    ) ||
    /non\s+(correre|saltare|twist|alzare|fare\s+crunch|torcere)/i.test(lower) ||
    /niente\s+(rimbalzi|salti|pesi)/i.test(lower)
  )
}

function textLooksForbidden(text: string): boolean {
  if (isExclusionPhrase(text)) return false
  if (FORBIDDEN_PRESCRIPTION_PATTERNS.some((pat) => pat.test(text))) return true
  if (TWIST_PRESCRIPTION.test(text) && !/senza\s+torcere|non\s+torcere|senza\s+rotazioni/i.test(text)) {
    return true
  }
  return false
}

function validateExerciseMetadata(ex: Exercise): string[] {
  const errors: string[] = []
  if (!ex.id?.trim()) errors.push('Esercizio senza id')
  if (!ex.name?.trim()) errors.push(`${ex.id}: nome mancante`)
  if (!ex.description?.trim()) errors.push(`${ex.id}: descrizione mancante`)
  if (!Array.isArray(ex.instructions) || ex.instructions.length === 0) {
    errors.push(`${ex.id}: istruzioni mancanti`)
  }
  if (!Array.isArray(ex.safetyNotes) || ex.safetyNotes.length === 0) {
    errors.push(`${ex.id}: note di sicurezza mancanti`)
  }
  if (ex.difficulty !== 'facile' && ex.difficulty !== 'moderato') {
    errors.push(`${ex.id}: difficoltà non valida`)
  }
  if (ex.status !== 'active' && ex.status !== 'pending_review') {
    errors.push(`${ex.id}: status non valido`)
  }
  for (const c of REQUIRED_CONSTRAINTS) {
    if (!ex.constraintsRespected.includes(c)) {
      errors.push(`${ex.id}: manca vincolo ${c}`)
    }
  }
  for (const pat of FORBIDDEN_NAME_PATTERNS) {
    if (pat.test(ex.name)) errors.push(`${ex.id}: nome incompatibile con i vincoli`)
  }
  const texts = [ex.description, ...ex.instructions, ...ex.safetyNotes]
  for (const t of texts) {
    if (textLooksForbidden(t)) {
      errors.push(`${ex.id}: testo operativo incompatibile con i vincoli («${t.slice(0, 60)}»)`)
      break
    }
  }
  // Contraddizione: vincolo no-twist ma istruzione che richiede torsione del busto
  if (
    ex.constraintsRespected.includes('no-twist') &&
    texts.some((t) => TWIST_PRESCRIPTION.test(t) && !isExclusionPhrase(t))
  ) {
    errors.push(`${ex.id}: contraddizione no-twist vs istruzioni`)
  }
  if (ex.alternativeId && !EXERCISE_BY_ID[ex.alternativeId]) {
    errors.push(`${ex.id}: alternativeId sconosciuto ${ex.alternativeId}`)
  }
  return errors
}

/**
 * Verifica strutturale del programma attivo rispetto ai vincoli dichiarati.
 * Non è una validazione clinica e non sostituisce il parere del professionista.
 */
export function assertActiveProgramSafety(): string[] {
  const errors: string[] = []

  for (const ex of EXERCISE_CATALOG) {
    errors.push(...validateExerciseMetadata(ex))
  }

  for (const day of WORKOUT_PLAN_30) {
    if (day.dayNumber < 1 || day.dayNumber > 30) {
      errors.push(`Giorno con dayNumber non valido: ${day.dayNumber}`)
    }
    if (!day.title?.trim()) errors.push(`Giorno ${day.dayNumber}: titolo mancante`)
    if (!(day.durationMinutes > 0)) {
      errors.push(`Giorno ${day.dayNumber}: durata non valida`)
    }
    if (!Array.isArray(day.blocks) || day.blocks.length === 0) {
      errors.push(`Giorno ${day.dayNumber}: nessun blocco esercizio`)
      continue
    }
    for (const block of day.blocks) {
      const ex = EXERCISE_BY_ID[block.exerciseId]
      if (!ex) {
        errors.push(
          `Giorno ${day.dayNumber}: esercizio inesistente «${block.exerciseId}»`,
        )
        continue
      }
      if (ex.status !== 'active') {
        errors.push(
          `Giorno ${day.dayNumber}: esercizio non attivo nel piano («${ex.id}», status=${ex.status})`,
        )
      }
    }
  }

  if (WORKOUT_PLAN_30.length !== 30) {
    errors.push(`Calendario attività: attesi 30 giorni, trovati ${WORKOUT_PLAN_30.length}`)
  }

  return [...new Set(errors)]
}

/** Elenco esercizi in attesa di conferma professionale (non eseguibili). */
export function listPendingReviewExercises(): Exercise[] {
  return EXERCISE_CATALOG.filter((e) => e.status === 'pending_review')
}
