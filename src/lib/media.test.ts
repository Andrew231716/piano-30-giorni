import { describe, expect, it } from 'vitest'
import { mediaAlt, mediaPath, resolveMediaSrc } from './media'

describe('media architecture', () => {
  it('builds stable public paths', () => {
    expect(mediaPath({ kind: 'recipe', id: 'yogurt-avena' })).toBe(
      '/media/recipes/yogurt-avena.webp',
    )
    expect(mediaPath({ kind: 'exercise', id: 'march_spot', ext: 'svg' })).toBe(
      '/media/exercises/march_spot.svg',
    )
  })

  it('sanitizes unsafe id characters', () => {
    expect(mediaPath({ kind: 'decor', id: 'hero/../x' })).toBe(
      '/media/decor/hero----x.webp',
    )
  })

  it('returns null when asset is not registered (fallback path)', () => {
    expect(resolveMediaSrc({ kind: 'recipe', id: 'missing-meal' })).toBeNull()
  })

  it('resolves registered recipe assets to local webp paths', () => {
    expect(resolveMediaSrc({ kind: 'recipe', id: 'bf-yogurt-avena' })).toBe(
      '/media/recipes/bf-yogurt-avena.webp',
    )
  })

  it('builds accessible alt text', () => {
    expect(mediaAlt('recipe', 'Zuppa')).toContain('Zuppa')
    expect(mediaAlt('exercise', 'Camminata')).toContain('Camminata')
  })
})
