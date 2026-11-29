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

const KNOWN_UNITS =
  /^(g|kg|mg|ml|l|cl|pz|pezzo|pezzi|uova?|cucchiaino|cucchiaini|cucchiaio|cucchiai|fett[ae]|fetta|palline?|bustina|bustine)$/i

/** q.b. / a piacere: ammessi esplicitamente senza quantità numerica. */
const QUALITATIVE_AMOUNT =
  /^(q\.?\s*b\.?|qb|a piacere|qb\.|quanto basta)$/i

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
}

export type AmountParseResult =
  | { ok: true; kind: 'qualitative' }
  | { ok: true; kind: 'numeric'; value: number; unit: string | null }
  | { ok: false; reason: string }

/**
 * Interpreta una quantità ingrediente.
 * - q.b. / a piacere → qualitative ok
 * - numeri con unità note → positive e entro limiti
 * - "2" (solo pezzi) → ok se 0 < n ≤ 50
 * - testo con cifre ma non interpretabile come quantità primaria → reject se zero/negativo/enorme
 */
export function parseIngredientAmount(amount: string): AmountParseResult {
  const trimmed = amount.trim()
  if (!trimmed) return { ok: false, reason: 'vuota' }
  if (trimmed.length > 80) return { ok: false, reason: 'troppo lunga' }

  if (QUALITATIVE_AMOUNT.test(trimmed)) {
    return { ok: true, kind: 'qualitative' }
  }

  // Estrae il primo numero (anche decimale) e l’unità successiva se presente.
  const m = trimmed.match(
    /(-?\d+(?:[.,]\d+)?)\s*(g|kg|mg|ml|l|cl|pz|pezzi?|uova?|cucchiaini?|cucchiai[oi]?|fett[ae]|palline?|bustine?)?\b/i,
  )
  if (!m) {
    // Testo descrittivo con almeno una cifra (es. "circa 90 g pasta…") già catturato sopra;
    // senza numero → non valido per ingredienti che richiedono quantità.
    return { ok: false, reason: 'non interpretabile' }
  }

  const rawNum = m[1].replace(',', '.')
  const value = Number(rawNum)
  if (!Number.isFinite(value)) return { ok: false, reason: 'non numerica' }
  if (value <= 0) return { ok: false, reason: 'non positiva' }

  const unit = m[2] ? m[2].toLowerCase() : null
  if (unit) {
    const canon = unit.replace(/cucchiaio$/, 'cucchiaio').replace(/cucchiaino$/, 'cucchiaino')
    const key = Object.keys(MAX_PLAUSIBLE_BY_UNIT).find(
      (k) => k === canon || k === unit,
    )
    const max = key ? MAX_PLAUSIBLE_BY_UNIT[key] : undefined
    if (max != null && value > max) {
      return { ok: false, reason: 'implausibile' }
    }
    if (!KNOWN_UNITS.test(unit) && max == null) {
      // unità non in lista ma presente: se il numero è enorme, reject
      if (value > 100_000) return { ok: false, reason: 'implausibile' }
    }
  } else {
    // solo numero (es. "2" uova indicate nel nome): limiti pezzi
    if (value > 50) return { ok: false, reason: 'implausibile' }
  }

  // kg molto grandi già coperti; 99999 kg → unit kg max 5
  if (/kg/i.test(trimmed) && value > 5) {
    return { ok: false, reason: 'implausibile' }
  }

  return { ok: true, kind: 'numeric', value, unit }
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
