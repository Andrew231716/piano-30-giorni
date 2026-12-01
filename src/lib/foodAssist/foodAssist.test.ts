import { describe, expect, it, vi, afterEach } from 'vitest'
import { inferFoodCategory } from './categoryMap'
import { searchLocalCatalog, matchVisionLabel } from './localCatalog'
import {
  __testProductToSuggestion,
  lookupBarcode,
  searchOpenFoodFacts,
} from './openFoodFacts'
import { searchFoodSuggestions } from './searchFoods'

describe('foodAssist local catalog', () => {
  it('trova petto di pollo da query breve', () => {
    const hits = searchLocalCatalog('pollo')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.name.toLowerCase()).toContain('pollo')
    expect(hits[0]?.source).toBe('local_estimate')
    expect(hits[0]?.caloriesPer100g).toBeGreaterThan(0)
  })

  it('match vision label broccoli', () => {
    const s = matchVisionLabel('broccoli')
    expect(s?.name).toMatch(/Broccoli/i)
    expect(s?.source).toBe('plate_vision')
  })

  it('match verdure grigliate', () => {
    const hits = searchLocalCatalog('verdure miste grigliate')
    expect(hits[0]?.name.toLowerCase()).toContain('verdure')
  })
})

describe('foodAssist category map', () => {
  it('infers protein/dairy/carb', () => {
    expect(inferFoodCategory('en:chicken-breasts')).toBe('protein')
    expect(inferFoodCategory('Yogurt greco')).toBe('dairy')
    expect(inferFoodCategory('pasta di semola')).toBe('carb')
    expect(inferFoodCategory('unknown xyz')).toBe('other')
  })
})

describe('foodAssist Open Food Facts parser', () => {
  it('maps product nutriments to suggestion', () => {
    const s = __testProductToSuggestion({
      code: '3017620422003',
      product_name: 'Nutella',
      brands: 'Ferrero',
      categories_tags: ['en:chocolate-spreads'],
      nutriments: {
        'energy-kcal_100g': 539,
        proteins_100g: 6.3,
        carbohydrates_100g: 57.5,
        fat_100g: 30.9,
      },
    })
    expect(s).not.toBeNull()
    expect(s?.caloriesPer100g).toBe(539)
    expect(s?.barcode).toBe('3017620422003')
    expect(s?.provenanceNote).toContain('Open Food Facts')
  })

  it('rejects product without macros', () => {
    expect(
      __testProductToSuggestion({
        product_name: 'Mystery',
        nutriments: {},
      }),
    ).toBeNull()
  })
})

describe('foodAssist remote lookup (mocked)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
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
            code: '1234567890123',
            product_name: 'Yogurt test',
            categories_tags: ['en:yogurts'],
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
    const result = await lookupBarcode('1234567890123')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.suggestion.name).toBe('Yogurt test')
      expect(result.suggestion.source).toBe('barcode')
    }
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
              code: '999',
              product_name: 'Prodotto OFF Unico',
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
    expect(suggestions.some((s) => s.name === 'Prodotto OFF Unico')).toBe(true)
  })

  it('searchOpenFoodFacts handles failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )
    const result = await searchOpenFoodFacts('yogurt')
    expect(result.ok).toBe(false)
  })
})
