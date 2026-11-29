import { describe, expect, it } from 'vitest'
import {
  clampNote,
  isValidWellbeingScore,
  parseWellbeingScoreInput,
  NOTE_MAX_LENGTH,
} from './wellbeing'

describe('wellbeing validation', () => {
  it('accetta interi 1 e 5', () => {
    expect(isValidWellbeingScore(1)).toBe(true)
    expect(isValidWellbeingScore(5)).toBe(true)
    expect(parseWellbeingScoreInput('1')).toEqual({ ok: true, value: 1 })
    expect(parseWellbeingScoreInput('5')).toEqual({ ok: true, value: 5 })
  })

  it('rifiuta 0, 6 e non interi', () => {
    expect(isValidWellbeingScore(0)).toBe(false)
    expect(isValidWellbeingScore(6)).toBe(false)
    expect(isValidWellbeingScore(3.5)).toBe(false)
    expect(parseWellbeingScoreInput('0').ok).toBe(false)
    expect(parseWellbeingScoreInput('6').ok).toBe(false)
    expect(parseWellbeingScoreInput('2.5').ok).toBe(false)
  })

  it('stringa vuota → undefined', () => {
    expect(parseWellbeingScoreInput('')).toEqual({ ok: true, value: undefined })
  })

  it('limita la lunghezza delle note', () => {
    const long = 'x'.repeat(NOTE_MAX_LENGTH + 50)
    expect(clampNote(long)).toHaveLength(NOTE_MAX_LENGTH)
  })
})
