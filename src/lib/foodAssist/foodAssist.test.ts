import { describe, expect, it, vi, afterEach } from 'vitest'
import { validateEanCode } from './ean'
import { inferFoodCategory } from './categoryMap'
import { searchLocalCatalog, matchVisionLabel } from './localCatalog'
import {
  __testProductToSuggestion,
  lookupBarcode,
  searchOpenFoodFacts,
} from './openFoodFacts'
import { searchFoodSuggestions } from './searchFoods'
import {
  mergeStagedFoods,
  resolveStagedAgainstLibrary,
  suggestionToStaged,
} from './recipeStaging'

describe('H2 vision mapping', () => {
  it('orange → Arancia, non Mela', () => {
    expect(matchVisionLabel('orange')?.name).toBe('Arancia')
    expect(matchVisionLabel('granny smith')?.name).toBe('Mela')
  })

  it('head cabbage → Insalata, non Broccoli', () => {
    expect(matchVisionLabel('head cabbage')?.name).toMatch(/Insalata/i)
    expect(matchVisionLabel('broccoli')?.name).toBe('Broccoli')
  })

  it('non inventa match da alias ambigui', () => {
    expect(matchVisionLabel('cup')).toBeNull()
    expect(matchVisionLabel('plate')).toBeNull()
    expect(matchVisionLabel('ear')).toBeNull()
  })

  it('provenance non attribuisce misura nutrizionale alla foto', () => {
    const s = matchVisionLabel('banana')
    expect(s?.provenanceNote.toLowerCase()).toContain('non misura')
  })
})

describe('foodAssist local catalog', () => {
  it('trova petto di pollo da query breve', () => {
    const hits = searchLocalCatalog('pollo')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.isEstimate).toBe(true)
  })

  it('Mandorle/Noci/Burro arachidi coerenti Atwater (±1 kcal)', () => {
    for (const name of ['Mandorle', 'Noci', 'Burro di arachidi']) {
      const hit = searchLocalCatalog(name)[0]
      expect(hit?.name).toBe(name)
      const atw =
        4 * hit!.proteinPer100g +
        4 * hit!.carbsPer100g +
        9 * hit!.fatPer100g
      expect(Math.abs(hit!.caloriesPer100g - atw)).toBeLessThanOrEqual(1)
    }
  })
})

describe('EAN validation', () => {
  it('accetta EAN-13 con checksum ok (Nutella)', () => {
    const r = validateEanCode('3017620422003')
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.kind).toBe('ean-13')
  })

  it('rifiuta checksum errato e lunghezze fuori range', () => {
    expect(validateEanCode('3017620422004').ok).toBe(false)
    expect(validateEanCode('123').ok).toBe(false)
    expect(validateEanCode('abcdefgh').ok).toBe(false)
  })
})

describe('foodAssist category map', () => {
  it('infers protein/dairy/carb', () => {
    expect(inferFoodCategory('en:chicken-breasts')).toBe('protein')
    expect(inferFoodCategory('Yogurt greco')).toBe('dairy')
  })
})

describe('OFF parser hardening', () => {
  it('maps 100g product', () => {
    const s = __testProductToSuggestion({
      code: '3017620422003',
      product_name: 'Nutella',
      nutriments: {
        'energy-kcal_100g': 539,
        proteins_100g: 6.3,
        carbohydrates_100g: 57.5,
        fat_100g: 30.9,
      },
      nutrition_data_per: '100g',
    })
    expect(s?.nutritionBasis).toBe('per_100g')
    expect(s?.caloriesPer100g).toBe(539)
  })

  it('maps 100ml without converting to grams', () => {
    const s = __testProductToSuggestion({
      code: '12345670',
      product_name: 'Latte test',
      nutrition_data_per: '100ml',
      nutriments: {
        'energy-kcal_100ml': 46,
        proteins_100ml: 3.3,
        carbohydrates_100ml: 4.9,
        fat_100ml: 1.6,
      },
    })
    expect(s?.nutritionBasis).toBe('per_100ml')
    expect(s?.provenanceNote).toMatch(/100 ml/i)
  })

  it('rejects negative or incomplete nutriments (no invented zeros)', () => {
    expect(
      __testProductToSuggestion({
        product_name: 'Bad',
        nutriments: {
          'energy-kcal_100g': -1,
          proteins_100g: 1,
          carbohydrates_100g: 1,
          fat_100g: 1,
        },
      }),
    ).toBeNull()
    expect(
      __testProductToSuggestion({
        product_name: 'Partial',
        nutriments: { 'energy-kcal_100g': 10 },
      }),
    ).toBeNull()
  })
})

describe('H4 staging', () => {
  it('merge dedupes by name', () => {
    const a = suggestionToStaged({
      key: 'a',
      name: 'Pollo',
      category: 'protein',
      caloriesPer100g: 100,
      proteinPer100g: 20,
      carbsPer100g: 0,
      fatPer100g: 2,
      source: 'local_estimate',
      provenanceNote: 'x',
    })
    const b = suggestionToStaged({
      key: 'b',
      name: 'pollo',
      category: 'protein',
      caloriesPer100g: 110,
      proteinPer100g: 23,
      carbsPer100g: 0,
      fatPer100g: 1,
      source: 'local_estimate',
      provenanceNote: 'y',
    })
    expect(mergeStagedFoods([a], [b])).toHaveLength(1)
  })

  it('resolve reuses existing library ids', () => {
    const staged = [
      suggestionToStaged({
        key: 'a',
        name: 'Yogurt',
        category: 'dairy',
        caloriesPer100g: 50,
        proteinPer100g: 5,
        carbsPer100g: 5,
        fatPer100g: 1,
        source: 'local_estimate',
        provenanceNote: 'x',
      }),
    ]
    const resolved = resolveStagedAgainstLibrary(staged, [
      { id: 'user-food-1', name: 'Yogurt' },
    ])
    expect(resolved[0]?.existingFoodItemId).toBe('user-food-1')
  })
})

describe('foodAssist remote lookup (mocked)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lookupBarcode rejects invalid EAN before fetch', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const result = await lookupBarcode('123')
    expect(result.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lookupBarcode parses OFF payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          status: 1,
          product: {
            code: '3017620422003',
            product_name: 'Yogurt test',
            categories_tags: ['en:yogurts'],
            nutrition_data_per: '100g',
            nutriments: {
              'energy-kcal_100g': 60,
              proteins_100g: 5,
              carbohydrates_100g: 6,
              fat_100g: 1.5,
            },
          },
        }),
      })),
    )
    const result = await lookupBarcode('3017620422003')
    expect(result.ok).toBe(true)
  })

  it('searchFoodSuggestions merges local + remote', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          products: [
            {
              code: '3017620422003',
              product_name: 'Prodotto OFF Unico',
              nutrition_data_per: '100g',
              nutriments: {
                'energy-kcal_100g': 100,
                proteins_100g: 10,
                carbohydrates_100g: 10,
                fat_100g: 1,
              },
            },
          ],
        }),
      })),
    )
    const { suggestions } = await searchFoodSuggestions('pollo')
    expect(suggestions.some((s) => s.source === 'local_estimate')).toBe(true)
  })

  it('searchOpenFoodFacts handles abort/timeout style failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('aborted', 'AbortError')
      }),
    )
    const ac = new AbortController()
    ac.abort()
    const result = await searchOpenFoodFacts('yogurt', 3, { signal: ac.signal })
    expect(result.ok).toBe(false)
  })
})
