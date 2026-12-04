import { describe, expect, it } from 'vitest'
import {
  clampNote,
  nightDuration,
  journalInsight,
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

describe('diario personale', () => {
  const date = '2026-03-03'

  it('calcola il tempo a letto anche oltre mezzanotte, richiedendo due orari distinti', () => {
    expect(nightDuration({ date, bedtime: '23:45', wakeTime: '07:10' })).toBe('7 h 25 min')
    expect(nightDuration({ date, bedtime: '02:30', wakeTime: '09:00' })).toBe('6 h 30 min')
    expect(nightDuration({ date, bedtime: '20:00', wakeTime: '20:00' })).toBeNull()
    expect(nightDuration({ date, bedtime: '25:01' })).toBeNull()
  })

  it('confronta solo i giorni precedenti registrati nella settimana', () => {
    expect(journalInsight(date, {
      [date]: { date, energy: 5 },
      '2026-03-02': { date: '2026-03-02', energy: 2 },
      '2026-02-24': { date: '2026-02-24', energy: 4 },
      '2026-02-23': { date: '2026-02-23', energy: 1 },
    })).toContain('3/5 su 2 giorni')
  })
})
