import { beforeEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, STORAGE_KEY, createEmptyProgramState } from '../types'
import { importBackupJson } from './backupImport'
import {
  createDefaultState,
  exportStateJson,
  saveState,
} from './storage'

function baseV3() {
  const state = createDefaultState()
  state.profile.onboarded = true
  state.profile.schemaVersion = SCHEMA_VERSION
  state.program = createEmptyProgramState()
  return state
}

describe('import V3 rigoroso — program', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('accetta V3 valido con program completo', () => {
    const state = baseV3()
    state.program.mealsCompletedByDate[state.profile.startDate] = {
      breakfast: true,
    }
    const result = importBackupJson(exportStateJson(state))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(
      result.state.program.mealsCompletedByDate[state.profile.startDate]
        ?.breakfast,
    ).toBe(true)
  })

  it('accetta V3 senza campo program (migrazione a vuoto)', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as Record<string, unknown>
    delete payload.program
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.program).toEqual(createEmptyProgramState())
  })

  it('rifiuta program malformato e non altera lo stato', () => {
    const current = baseV3()
    current.profile.calorieTargetKcal = 1888
    saveState(current)
    const before = localStorage.getItem(STORAGE_KEY)
    const payload = JSON.parse(exportStateJson(current)) as Record<string, unknown>
    payload.program = 'nope'
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('rifiuta date non valide in program', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as {
      program: { mealsCompletedByDate: Record<string, unknown> }
    }
    payload.program.mealsCompletedByDate['2026-13-40'] = { lunch: true }
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/date non valide/i)
  })

  it('rifiuta meal ID inesistente', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as {
      program: { mealOverridesByDate: Record<string, unknown> }
    }
    payload.program.mealOverridesByDate[state.profile.startDate] = {
      lunch: 'pasto-inesistente',
    }
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/sconosciuto/i)
  })

  it('rifiuta stato sessione non ammesso', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as {
      program: { workoutSessions: unknown[] }
    }
    payload.program.workoutSessions = [
      {
        id: 's1',
        date: state.profile.startDate,
        dayNumber: 1,
        status: 'won',
        completedAt: new Date().toISOString(),
      },
    ]
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/stato sessione/i)
  })

  it('rifiuta energia 0 e sonno 6', () => {
    const state = baseV3()
    for (const [field, value] of [
      ['energy', 0],
      ['sleep', 6],
    ] as const) {
      const payload = JSON.parse(exportStateJson(state)) as {
        program: { wellbeingByDate: Record<string, Record<string, unknown>> }
      }
      payload.program.wellbeingByDate[state.profile.startDate] = {
        date: state.profile.startDate,
        [field]: value,
      }
      const result = importBackupJson(JSON.stringify(payload))
      expect(result.ok).toBe(false)
    }
  })

  it('rifiuta tipi errati nei completamenti pasti', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as {
      program: { mealsCompletedByDate: Record<string, unknown> }
    }
    payload.program.mealsCompletedByDate[state.profile.startDate] = {
      lunch: 'yes',
    }
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
  })

  it('rifiuta dayNumber incoerente con la data', () => {
    const state = baseV3()
    const payload = JSON.parse(exportStateJson(state)) as {
      program: { workoutSessions: unknown[] }
    }
    payload.program.workoutSessions = [
      {
        id: 's1',
        date: state.profile.startDate,
        dayNumber: 7,
        status: 'completed',
        completedAt: new Date().toISOString(),
      },
    ]
    const result = importBackupJson(JSON.stringify(payload))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/incoerente/i)
  })

  it('V1 e V2 restano importabili', () => {
    const state = baseV3()
    const v1 = {
      profile: { ...state.profile, schemaVersion: 1 },
      weightEntries: state.weightEntries,
      waistEntries: [],
      dailyLogs: [],
    }
    expect(importBackupJson(JSON.stringify(v1)).ok).toBe(true)

    const v2 = {
      profile: { ...state.profile, schemaVersion: 2 },
      weightEntries: state.weightEntries,
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
    }
    expect(importBackupJson(JSON.stringify(v2)).ok).toBe(true)
  })
})
