import { describe, expect, it } from 'vitest'
import {
  captureBaseline,
  isDirtyAgainstBaseline,
  normalizeForDirtyCompare,
  stableSerialize,
} from './dirtySnapshot'

describe('dirtySnapshot', () => {
  it('considera equivalenti undefined, null e stringhe vuote', () => {
    expect(stableSerialize({ a: undefined, b: '' })).toBe(
      stableSerialize({ a: null, b: null }),
    )
    expect(normalizeForDirtyCompare({ note: '  ' })).toEqual({})
  })

  it('ignora l’ordine delle proprietà', () => {
    const a = captureBaseline({ name: 'X', category: 'altro', notes: '' })
    expect(
      isDirtyAgainstBaseline({ category: 'altro', name: 'X' }, a),
    ).toBe(false)
  })

  it('rileva modifiche reali e ripristino', () => {
    const baseline = captureBaseline({ name: 'A', steps: ['uno'] })
    expect(isDirtyAgainstBaseline({ name: 'B', steps: ['uno'] }, baseline)).toBe(
      true,
    )
    expect(
      isDirtyAgainstBaseline({ name: 'A', steps: ['uno'] }, baseline),
    ).toBe(false)
  })

  it('preserva l’ordine degli array (ingredienti/passi)', () => {
    const baseline = captureBaseline({ steps: ['a', 'b'] })
    expect(
      isDirtyAgainstBaseline({ steps: ['b', 'a'] }, baseline),
    ).toBe(true)
  })
})
