import { MEAL_BY_ID, MEAL_LIBRARY } from './mealLibrary'
import { MEAL_PLAN_30 } from './mealPlan30'
import { dayMacroTotals } from './programNutrition'
import { MEAL_SLOTS, type MealRecipe } from './programTypes'

/**
 * Tolleranza Atwater: arrotondamenti, fibre e database diversi.
 * Scostamento ammesso: max(60 kcal, 12% delle kcal dichiarate).
 */
export function atwaterToleranceKcal(declaredKcal: number): number {
  return Math.max(60, Math.round(declaredKcal * 0.12))
}

export function atwaterEstimatedKcal(meal: Pick<MealRecipe, 'macros'>): number {
  const { proteinG, carbsG, fatG } = meal.macros
  return proteinG * 4 + carbsG * 4 + fatG * 9
}

/**
 * Unità riconosciute nel catalogo reale + equivalenti comuni.
 * Grammatica basata sulle 37 quantità uniche delle 32 ricette.
 */
const UNIT_TOKEN =
  'g|kg|mg|ml|l|cl|pz|pezzo|pezzi|uovo|uova|cucchiaino|cucchiaini|cucchiaio|cucchiai|fetta|fette|pallina|palline|bustina|bustine|porzione'

const KNOWN_UNITS = new RegExp(`^(?:${UNIT_TOKEN})$`, 'i')

/** q.b. / a piacere: ammessi esplicitamente senza quantità numerica (stringa intera). */
const QUALITATIVE_AMOUNT =
  /^(q\.?\s*b\.?|qb|a piacere|qb\.|quanto basta)$/i

/** Prefissi ammessi prima del numero (catalogo: circa, facoltativo). */
const OPTIONAL_PREFIX = /^(?:circa|facoltativo)\s+/i

/**
 * Descrittori ammessi DOPO numero[+unità], allineati al catalogo esistente.
 * Non sono unità: non introducono una seconda quantità.
 */
const ALLOWED_TRAILING =
  /^(?:contorno|lessati|a\s+crudo|pasta\s+cruda|pollo|verdure|media|orientativo|porzione\s+ristorante)(?:\s+(?:contorno|lessati|a\s+crudo|pasta\s+cruda|pollo|verdure|media|orientativo|porzione\s+ristorante))*$/i

const MAX_PLAUSIBLE_BY_UNIT: Record<string, number> = {
  g: 5000,
  mg: 500_000,
  kg: 5,
  ml: 5000,
  cl: 500,
  l: 5,
  pz: 50,
  pezzo: 50,
  pezzi: 50,
  uovo: 12,
  uova: 12,
  cucchiaino: 20,
  cucchiaini: 20,
  cucchiaio: 20,
  cucchiai: 20,
  fetta: 20,
  fette: 20,
  pallina: 10,
  palline: 10,
  bustina: 10,
  bustine: 10,
  porzione: 5,
}

export type AmountParseResult =
  | { ok: true; kind: 'qualitative' }
  | { ok: true; kind: 'numeric'; value: number; unit: string | null }
  | { ok: true; kind: 'compound'; parts: number }
  | { ok: false; reason: string }

function checkNumericBounds(value: number, unit: string | null): string | null {
  if (!Number.isFinite(value)) return 'non numerica'
  if (value <= 0) return 'non positiva'
  if (unit) {
    const key = unit.toLowerCase()
    if (!KNOWN_UNITS.test(key)) return 'unità sconosciuta'
    const max = MAX_PLAUSIBLE_BY_UNIT[key]
    if (max != null && value > max) return 'implausibile'
  } else if (value > 50) {
    return 'implausibile'
  }
  return null
}

/**
 * Parsing di UN segmento quantità (senza `+`).
 * Deve consumare l’intera stringa: nessun residuo non riconosciuto.
 *
 * Forma ammessa:
 *   [circa|facoltativo] NUMERO [UNITÀ] [descrittori catalogo] [(chiarimento)]
 * dove il chiarimento tra parentesi, se contiene un numero, deve essere a sua
 * volta una quantità valida (es. "2 palline (circa 100 g)").
 */
function parseSingleAmountSegment(raw: string): AmountParseResult {
  let s = raw.trim().replace(/\s+/g, ' ')
  if (!s) return { ok: false, reason: 'vuota' }

  if (QUALITATIVE_AMOUNT.test(s)) {
    return { ok: true, kind: 'qualitative' }
  }

  // Parentisi finali opzionali: devono essere descrittive o una quantità valida.
  let paren: string | null = null
  const parenMatch = s.match(/^(.*?)\s*\(([^()]*)\)\s*$/)
  if (parenMatch) {
    s = parenMatch[1].trim()
    paren = parenMatch[2].trim()
    if (!s) return { ok: false, reason: 'non interpretabile' }
  }

  s = s.replace(OPTIONAL_PREFIX, '')

  // NUMERO obbligatorio a inizio segmento (dopo prefisso).
  const core = s.match(
    new RegExp(
      `^(-?\\d+(?:[.,]\\d+)?)(?:\\s+(${UNIT_TOKEN}))?(?:\\s+(.+))?$`,
      'i',
    ),
  )
  if (!core) {
    return { ok: false, reason: 'non interpretabile' }
  }

  const value = Number(core[1].replace(',', '.'))
  const unit = core[2] ? core[2].toLowerCase() : null
  const trailing = core[3]?.trim() ?? ''

  const boundErr = checkNumericBounds(value, unit)
  if (boundErr) return { ok: false, reason: boundErr }

  if (trailing) {
    if (/^-?\d/.test(trailing)) {
      return { ok: false, reason: 'residuo non riconosciuto' }
    }
    // Singola parola non in descrittori né unità note → unità inventata / residuo
    if (/^\S+$/i.test(trailing) && !ALLOWED_TRAILING.test(trailing)) {
      if (!KNOWN_UNITS.test(trailing)) {
        return { ok: false, reason: 'unità sconosciuta' }
      }
    }
    if (!ALLOWED_TRAILING.test(trailing) && !/^porzione(?:\s+media)?$/i.test(trailing)) {
      return { ok: false, reason: 'residuo non riconosciuto' }
    }
  }

  if (paren) {
    // Chiarimento: o solo testo senza cifre, o quantità valida completa.
    if (/\d/.test(paren)) {
      const inner = parseSingleAmountSegment(paren)
      if (!inner.ok) return { ok: false, reason: 'residuo non riconosciuto' }
    } else if (!ALLOWED_TRAILING.test(paren) && !/^porzione\s+ristorante$/i.test(paren)) {
      return { ok: false, reason: 'residuo non riconosciuto' }
    }
  }

  return { ok: true, kind: 'numeric', value, unit }
}

/**
 * Interpreta una quantità ingrediente analizzando l’intera stringa.
 * - q.b. / a piacere → qualitative
 * - segmenti separati da `+` → ciascuno deve essere valido (es. "150 g pollo + 200 g verdure")
 * - "100 g + 99999 kg" → reject (secondo segmento implausibile)
 * - residui / unità inventate → reject
 */
export function parseIngredientAmount(amount: string): AmountParseResult {
  const trimmed = amount.trim()
  if (!trimmed) return { ok: false, reason: 'vuota' }
  if (trimmed.length > 120) return { ok: false, reason: 'troppo lunga' }

  if (QUALITATIVE_AMOUNT.test(trimmed)) {
    return { ok: true, kind: 'qualitative' }
  }

  // Compound: split su `+` non dentro parentesi.
  const parts: string[] = []
  let buf = ''
  let depth = 0
  for (const ch of trimmed) {
    if (ch === '(') depth++
    if (ch === ')') depth = Math.max(0, depth - 1)
    if (ch === '+' && depth === 0) {
      parts.push(buf)
      buf = ''
      continue
    }
    buf += ch
  }
  parts.push(buf)

  if (parts.length > 1) {
    for (const part of parts) {
      const parsed = parseSingleAmountSegment(part)
      if (!parsed.ok) return parsed
    }
    return { ok: true, kind: 'compound', parts: parts.length }
  }

  return parseSingleAmountSegment(trimmed)
}

export function hasPlausibleAmount(amount: string): boolean {
  return parseIngredientAmount(amount).ok
}

export function validateMealRecipe(meal: MealRecipe): string[] {
  const errors: string[] = []
  if (!meal.id?.trim()) errors.push('id mancante')
  if (!meal.name?.trim()) errors.push(`${meal.id}: nome mancante`)
  if (!meal.description?.trim()) errors.push(`${meal.id}: descrizione mancante`)
  if (!Array.isArray(meal.ingredients) || meal.ingredients.length === 0) {
    errors.push(`${meal.id}: ingredienti mancanti`)
  } else {
    for (const ing of meal.ingredients) {
      if (!ing.name?.trim()) errors.push(`${meal.id}: ingrediente senza nome`)
      if (!ing.amount?.trim()) {
        errors.push(`${meal.id}: quantità mancante (${ing.name})`)
      } else {
        const parsed = parseIngredientAmount(ing.amount)
        if (!parsed.ok) {
          errors.push(
            `${meal.id}: quantità non plausibile (${ing.name}: ${ing.amount}) [${parsed.reason}]`,
          )
        }
      }
    }
  }
  if (!Array.isArray(meal.steps) || meal.steps.length === 0) {
    errors.push(`${meal.id}: procedimento mancante`)
  }
  if (!(meal.prepMinutes > 0) || !Number.isFinite(meal.prepMinutes)) {
    errors.push(`${meal.id}: tempo preparazione non valido`)
  }
  const { kcal, proteinG, carbsG, fatG } = meal.macros
  for (const [label, v] of [
    ['kcal', kcal],
    ['proteinG', proteinG],
    ['carbsG', carbsG],
    ['fatG', fatG],
  ] as const) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      errors.push(`${meal.id}: ${label} non valido`)
    }
  }
  if (kcal <= 0) errors.push(`${meal.id}: calorie non positive`)
  const estimated = atwaterEstimatedKcal(meal)
  const diff = Math.abs(estimated - kcal)
  const tol = atwaterToleranceKcal(kcal)
  if (diff > tol) {
    errors.push(
      `${meal.id}: calorie non plausibili (dichiarate ${kcal}, Atwater ~${Math.round(estimated)}, Δ ${Math.round(diff)} > tolleranza ${tol})`,
    )
  }
  return errors
}

export function validateMealLibrary(): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const meal of MEAL_LIBRARY) {
    if (ids.has(meal.id)) errors.push(`id duplicato: ${meal.id}`)
    ids.add(meal.id)
    errors.push(...validateMealRecipe(meal))
  }
  return errors
}

export function validateMealPlan30(): string[] {
  const errors: string[] = []
  if (MEAL_PLAN_30.length !== 30) {
    errors.push(`attesi 30 giorni, trovati ${MEAL_PLAN_30.length}`)
  }
  const signatures = new Set<string>()
  for (const day of MEAL_PLAN_30) {
    if (day.dayNumber < 1 || day.dayNumber > 30) {
      errors.push(`dayNumber fuori range: ${day.dayNumber}`)
    }
    for (const slot of MEAL_SLOTS) {
      const id = day.meals[slot]
      if (!id) continue
      if (!MEAL_BY_ID[id]) errors.push(`Giorno ${day.dayNumber}: pasto sconosciuto ${id}`)
      for (const alt of day.alternatives[slot] ?? []) {
        if (!MEAL_BY_ID[alt]) {
          errors.push(`Giorno ${day.dayNumber}: alternativa sconosciuta ${alt}`)
        }
      }
    }
    const sig = MEAL_SLOTS.map((s) => day.meals[s] ?? '').join('|')
    signatures.add(sig)
    const totals = dayMacroTotals(day.dayNumber)
    if (totals.kcal < 800 || totals.kcal > 3500) {
      errors.push(`Giorno ${day.dayNumber}: totale calorico anomalo ${totals.kcal}`)
    }
  }
  if (signatures.size !== MEAL_PLAN_30.length) {
    errors.push('giornate alimentari non tutte distinte')
  }
  return errors
}
