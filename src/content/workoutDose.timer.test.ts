import { describe, expect, it } from 'vitest'
import { explicitDurationSeconds } from './workoutDose'

describe('explicitDurationSeconds', () => {
  it('usa durationMinutes del blocco', () => {
    expect(
      explicitDurationSeconds({ exerciseId: 'walk-easy', durationMinutes: 20 }),
    ).toBe(1200)
  })

  it('usa secondi espliciti per march-spot', () => {
    expect(
      explicitDurationSeconds({
        exerciseId: 'march-spot',
        sets: 2,
        reps: '40 secondi',
      }),
    ).toBe(40)
  })

  it('non inventa timer da range di secondi', () => {
    expect(
      explicitDurationSeconds({
        exerciseId: 'march-spot',
        reps: '30-45 secondi',
      }),
    ).toBeNull()
  })

  it('non converte ripetizioni in secondi', () => {
    expect(
      explicitDurationSeconds({
        exerciseId: 'wall-push',
        sets: 2,
        reps: '8-10',
      }),
    ).toBeNull()
    expect(
      explicitDurationSeconds({
        exerciseId: 'diaphragm-breath',
        sets: 1,
        reps: '8 respiri',
      }),
    ).toBeNull()
  })
})
