import { inferFoodCategory } from './categoryMap'
import type { FoodSuggestion } from './types'

const USER_AGENT =
  'Piano30Giorni/1.0 (https://github.com/Andrew231716/piano-30-giorni)'

/** Preferisci .net (API stabile); fallback .org per prodotto. */
const HOSTS = [
  'https://world.openfoodfacts.net',
  'https://world.openfoodfacts.org',
] as const

type OffNutriments = {
  'energy-kcal_100g'?: number
  energy_kcal_100g?: number
  proteins_100g?: number
  carbohydrates_100g?: number
  fat_100g?: number
}

type OffProduct = {
  code?: string
  product_name?: string
  product_name_it?: string
  brands?: string
  categories?: string
  categories_tags?: string[]
  nutriments?: OffNutriments
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function macrosFromNutriments(n: OffNutriments | undefined): {
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
} | null {
  if (!n) return null
  const kcal = n['energy-kcal_100g'] ?? n.energy_kcal_100g
  const protein = n.proteins_100g
  const carbs = n.carbohydrates_100g
  const fat = n.fat_100g
  if (
    typeof kcal !== 'number' ||
    !Number.isFinite(kcal) ||
    typeof protein !== 'number' ||
    typeof carbs !== 'number' ||
    typeof fat !== 'number'
  ) {
    return null
  }
  return {
    caloriesPer100g: round1(Math.max(0, kcal)),
    proteinPer100g: round1(Math.max(0, protein)),
    carbsPer100g: round1(Math.max(0, carbs)),
    fatPer100g: round1(Math.max(0, fat)),
  }
}

function productToSuggestion(product: OffProduct): FoodSuggestion | null {
  const macros = macrosFromNutriments(product.nutriments)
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
  return {
    key: `off:${code || name.toLowerCase()}`,
    name,
    category: inferFoodCategory(categoryText),
    ...macros,
    source: code ? 'barcode' : 'open_food_facts',
    barcode: code,
    brand: product.brands?.trim() || undefined,
    provenanceNote: code
      ? `Fonte: Open Food Facts barcode ${code} (dati community/etichetta). Verifica i valori.`
      : 'Fonte: Open Food Facts ricerca prodotti (dati community). Verifica i valori.',
  }
}

async function fetchJson(
  pathAndQuery: string,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  let lastError = 'Open Food Facts non raggiungibile.'
  for (const host of HOSTS) {
    try {
      const res = await fetch(`${host}${pathAndQuery}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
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
      lastError = e instanceof Error ? e.message : String(e)
    }
  }
  return { ok: false, error: lastError }
}

/** Lookup gratis per barcode (EAN/UPC). */
export async function lookupBarcode(
  rawCode: string,
): Promise<
  | { ok: true; suggestion: FoodSuggestion }
  | { ok: false; error: string }
> {
  const code = rawCode.replace(/\D/g, '')
  if (code.length < 8) {
    return { ok: false, error: 'Codice a barre non valido (minimo 8 cifre).' }
  }
  const result = await fetchJson(
    `/api/v2/product/${encodeURIComponent(code)}?fields=code,product_name,product_name_it,brands,categories,categories_tags,nutriments`,
  )
  if (!result.ok) return result
  const data = result.data as {
    status?: number
    product?: OffProduct
  }
  if (data.status !== 1 || !data.product) {
    return {
      ok: false,
      error: 'Prodotto non trovato su Open Food Facts. Inserisci i valori a mano o prova la ricerca.',
    }
  }
  const suggestion = productToSuggestion({
    ...data.product,
    code: data.product.code ?? code,
  })
  if (!suggestion) {
    return {
      ok: false,
      error:
        'Prodotto trovato ma senza kcal/macro per 100 g. Completa i campi manualmente.',
    }
  }
  return { ok: true, suggestion: { ...suggestion, source: 'barcode' } }
}

/** Ricerca gratis prodotti OFF per testo. */
export async function searchOpenFoodFacts(
  query: string,
  limit = 6,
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
      'code,product_name,product_name_it,brands,categories,categories_tags,nutriments',
  })
  const result = await fetchJson(`/api/v2/search?${params.toString()}`)
  if (!result.ok) return result
  const data = result.data as { products?: OffProduct[] }
  const suggestions = (data.products ?? [])
    .map(productToSuggestion)
    .filter((s): s is FoodSuggestion => s != null)
    .map((s) => ({ ...s, source: 'open_food_facts' as const }))
  return { ok: true, suggestions }
}

/** Esportato per test unitari sul parser. */
export function __testProductToSuggestion(product: OffProduct) {
  return productToSuggestion(product)
}
