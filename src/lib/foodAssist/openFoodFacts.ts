import { validateEanCode } from './ean'
import { inferFoodCategory } from './categoryMap'
import type { FoodSuggestion, NutritionBasis } from './types'

const USER_AGENT =
  'Piano30Giorni/1.0 (https://github.com/Andrew231716/piano-30-giorni)'

const HOSTS = [
  'https://world.openfoodfacts.net',
  'https://world.openfoodfacts.org',
] as const

export const OFF_REQUEST_TIMEOUT_MS = 12_000

type OffNutriments = Record<string, unknown>

type OffProduct = {
  code?: string
  product_name?: string
  product_name_it?: string
  brands?: string
  categories?: string
  categories_tags?: string[]
  nutriments?: OffNutriments
  nutrition_data_per?: string
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.replace(',', '.'))
    if (Number.isFinite(n)) return n
  }
  return null
}

function detectBasis(product: OffProduct): NutritionBasis {
  const per = (product.nutrition_data_per ?? '').toLowerCase()
  if (per.includes('100ml') || per.includes('100 ml')) return 'per_100ml'
  if (per.includes('100g') || per.includes('100 g')) return 'per_100g'
  const n = product.nutriments ?? {}
  // OFF often exposes both; prefer explicit serving unit tags when present.
  if (typeof n['energy-kcal_100ml'] === 'number') return 'per_100ml'
  if (typeof n['energy-kcal_100g'] === 'number') return 'per_100g'
  return 'unknown'
}

function readMacroSet(
  n: OffNutriments,
  suffix: '100g' | '100ml',
): {
  calories: number
  protein: number
  carbs: number
  fat: number
} | null {
  const kcal =
    asFiniteNumber(n[`energy-kcal_${suffix}`]) ??
    asFiniteNumber(n[`energy_kcal_${suffix}`])
  const protein = asFiniteNumber(n[`proteins_${suffix}`])
  const carbs = asFiniteNumber(n[`carbohydrates_${suffix}`])
  const fat = asFiniteNumber(n[`fat_${suffix}`])
  if (kcal == null || protein == null || carbs == null || fat == null) {
    return null
  }
  // Rifiuta negativi/anomali: niente clamp silenzioso.
  if (kcal < 0 || protein < 0 || carbs < 0 || fat < 0) return null
  if (kcal > 1200 || protein > 100 || carbs > 120 || fat > 100) return null
  return { calories: kcal, protein, carbs, fat }
}

function macrosFromProduct(product: OffProduct): {
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  nutritionBasis: NutritionBasis
} | null {
  const n = product.nutriments
  if (!n) return null
  const basis = detectBasis(product)
  if (basis === 'per_100ml') {
    const m = readMacroSet(n, '100ml')
    if (!m) return null
    return {
      caloriesPer100g: round1(m.calories),
      proteinPer100g: round1(m.protein),
      carbsPer100g: round1(m.carbs),
      fatPer100g: round1(m.fat),
      nutritionBasis: 'per_100ml',
    }
  }
  const m100g = readMacroSet(n, '100g')
  if (m100g) {
    return {
      caloriesPer100g: round1(m100g.calories),
      proteinPer100g: round1(m100g.protein),
      carbsPer100g: round1(m100g.carbs),
      fatPer100g: round1(m100g.fat),
      nutritionBasis: basis === 'unknown' ? 'per_100g' : basis,
    }
  }
  // Non usare valori “per serving” come se fossero per 100 g.
  return null
}

function productToSuggestion(product: OffProduct): FoodSuggestion | null {
  const macros = macrosFromProduct(product)
  if (!macros) return null
  const name = (
    product.product_name_it ||
    product.product_name ||
    ''
  ).trim()
  if (!name) return null
  const code = product.code?.trim()
  const categoryText = [
    product.categories,
    ...(product.categories_tags ?? []),
    name,
  ]
    .filter(Boolean)
    .join(' ')
  const basisNote =
    macros.nutritionBasis === 'per_100ml'
      ? 'Valori per 100 ml (non convertiti in grammi).'
      : 'Valori per 100 g.'
  return {
    key: `off:${code || name.toLowerCase()}`,
    name,
    category: inferFoodCategory(categoryText),
    caloriesPer100g: macros.caloriesPer100g,
    proteinPer100g: macros.proteinPer100g,
    carbsPer100g: macros.carbsPer100g,
    fatPer100g: macros.fatPer100g,
    nutritionBasis: macros.nutritionBasis,
    isEstimate: false,
    source: code ? 'barcode' : 'open_food_facts',
    barcode: code,
    brand: product.brands?.trim() || undefined,
    provenanceNote: code
      ? `Fonte: Open Food Facts barcode ${code} (community/etichetta). ${basisNote} Verifica prima di salvare.`
      : `Fonte: Open Food Facts ricerca (community). ${basisNote} Verifica prima di salvare.`,
  }
}

async function fetchJson(
  pathAndQuery: string,
  signal?: AbortSignal,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  let lastError = 'Open Food Facts non raggiungibile.'
  for (const host of HOSTS) {
    const controller = new AbortController()
    const onAbort = () => controller.abort()
    if (signal) {
      if (signal.aborted) {
        return { ok: false, error: 'Ricerca annullata.' }
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }
    const timer = setTimeout(
      () => controller.abort(),
      OFF_REQUEST_TIMEOUT_MS,
    )
    try {
      const res = await fetch(`${host}${pathAndQuery}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        signal: controller.signal,
      })
      if (!res.ok) {
        lastError = `Open Food Facts HTTP ${res.status}`
        continue
      }
      const contentType = res.headers.get('content-type') ?? ''
      if (!contentType.includes('application/json')) {
        lastError = 'Open Food Facts ha restituito una risposta non JSON.'
        continue
      }
      return { ok: true, data: await res.json() }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        if (signal?.aborted) return { ok: false, error: 'Ricerca annullata.' }
        lastError = `Timeout Open Food Facts (${OFF_REQUEST_TIMEOUT_MS / 1000}s).`
        continue
      }
      lastError = e instanceof Error ? e.message : String(e)
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
  }
  return { ok: false, error: lastError }
}

export async function lookupBarcode(
  rawCode: string,
  opts?: { signal?: AbortSignal },
): Promise<
  | { ok: true; suggestion: FoodSuggestion }
  | { ok: false; error: string }
> {
  const ean = validateEanCode(rawCode)
  if (!ean.ok) return ean
  const result = await fetchJson(
    `/api/v2/product/${encodeURIComponent(ean.digits)}?fields=code,product_name,product_name_it,brands,categories,categories_tags,nutriments,nutrition_data_per`,
    opts?.signal,
  )
  if (!result.ok) return result
  const data = result.data as {
    status?: number
    product?: OffProduct
  }
  if (data.status !== 1 || !data.product) {
    return {
      ok: false,
      error:
        'Prodotto non trovato su Open Food Facts. Inserisci i valori a mano o prova la ricerca.',
    }
  }
  const suggestion = productToSuggestion({
    ...data.product,
    code: data.product.code ?? ean.digits,
  })
  if (!suggestion) {
    return {
      ok: false,
      error:
        'Prodotto trovato ma senza valori nutrizionali affidabili per 100 g/100 ml (nessun dato inventato). Completa a mano.',
    }
  }
  return { ok: true, suggestion: { ...suggestion, source: 'barcode' } }
}

export async function searchOpenFoodFacts(
  query: string,
  limit = 6,
  opts?: { signal?: AbortSignal },
): Promise<
  | { ok: true; suggestions: FoodSuggestion[] }
  | { ok: false; error: string }
> {
  const q = query.trim()
  if (q.length < 2) return { ok: true, suggestions: [] }
  const params = new URLSearchParams({
    search_terms: q,
    page_size: String(limit),
    fields:
      'code,product_name,product_name_it,brands,categories,categories_tags,nutriments,nutrition_data_per',
  })
  const result = await fetchJson(`/api/v2/search?${params.toString()}`, opts?.signal)
  if (!result.ok) return result
  const data = result.data as { products?: OffProduct[] }
  const suggestions = (data.products ?? [])
    .map(productToSuggestion)
    .filter((s): s is FoodSuggestion => s != null)
    .map((s) => ({ ...s, source: 'open_food_facts' as const }))
  return { ok: true, suggestions }
}

export function __testProductToSuggestion(product: OffProduct) {
  return productToSuggestion(product)
}
