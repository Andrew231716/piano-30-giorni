import { describe, expect, it } from 'vitest'
import { getActiveExercises } from '../content/exerciseCatalog'
import { MEDIA_REGISTRY, resolveMediaSrc } from './media'

describe('exercise media Sprint 3.1', () => {
  it('registra SVG per tutti gli esercizi attivi', () => {
    const active = getActiveExercises()
    expect(active).toHaveLength(7)
    for (const ex of active) {
      expect(resolveMediaSrc({ kind: 'exercise', id: ex.id, ext: 'svg' })).toBe(
        `/media/exercises/${ex.id}.svg`,
      )
      expect(MEDIA_REGISTRY[`exercise:${ex.id}`]).toBe(
        `/media/exercises/${ex.id}.svg`,
      )
    }
  })

  it('non registra illustrazioni eseguibili per pending_review', () => {
    expect(resolveMediaSrc({ kind: 'exercise', id: 'bird-dog' })).toBeNull()
    expect(resolveMediaSrc({ kind: 'exercise', id: 'glute-bridge' })).toBeNull()
  })

  it('registra decor training hero', () => {
    expect(resolveMediaSrc({ kind: 'decor', id: 'training-hero' })).toBe(
      '/media/decor/training-hero.svg',
    )
  })
})
