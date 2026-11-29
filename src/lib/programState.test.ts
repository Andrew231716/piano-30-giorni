import { beforeEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, STORAGE_KEY, createEmptyProgramState } from '../types'
import { importBackupJson } from './backupImport'
import {
  createDefaultState,
  exportStateJson,
  loadState,
  saveState,
} from './storage'

describe('program state migration e persistenza', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('migra stato V1 senza program a schema 3 con program vuoto', () => {
    const base = createDefaultState()
    const v1 = {
      profile: { ...base.profile, schemaVersion: 1 },
      weightEntries: base.weightEntries,
      waistEntries: [],
      dailyLogs: [],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v1))
    const loaded = loadState()
    expect(loaded.profile.schemaVersion).toBe(SCHEMA_VERSION)
    expect(loaded.program).toEqual(createEmptyProgramState())
  })

  it('persiste sostituzioni pasti e sessioni dopo save/load', () => {
    const state = createDefaultState()
    state.profile.onboarded = true
    state.program = {
      mealOverridesByDate: {
        [state.profile.startDate]: { lunch: 'lu-riso-pollo' },
      },
      mealsCompletedByDate: {
        [state.profile.startDate]: { breakfast: true, lunch: true },
      },
      workoutSessions: [
        {
          id: 'ws1',
          date: state.profile.startDate,
          dayNumber: 1,
          status: 'interrupted',
          completedAt: new Date().toISOString(),
          discomfort: 'tensione lieve',
        },
      ],
      wellbeingByDate: {
        [state.profile.startDate]: { date: state.profile.startDate, energy: 3 },
      },
    }
    saveState(state)
    const loaded = loadState()
    expect(loaded.program.mealOverridesByDate[state.profile.startDate]?.lunch).toBe(
      'lu-riso-pollo',
    )
    expect(loaded.program.mealsCompletedByDate[state.profile.startDate]?.breakfast).toBe(
      true,
    )
    expect(loaded.program.workoutSessions[0]?.status).toBe('interrupted')
    expect(loaded.program.workoutSessions[0]?.discomfort).toBe('tensione lieve')
    expect(loaded.program.wellbeingByDate[state.profile.startDate]?.energy).toBe(3)
  })

  it('import rigoroso V3 conserva program; V2 senza program → vuoto', () => {
    const withProgram = createDefaultState()
    withProgram.profile.onboarded = true
    withProgram.program.mealsCompletedByDate = {
      [withProgram.profile.startDate]: { dinner: true },
    }
    const ok = importBackupJson(exportStateJson(withProgram))
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      expect(ok.state.program.mealsCompletedByDate[withProgram.profile.startDate]?.dinner).toBe(
        true,
      )
    }

    const v2 = {
      profile: { ...createDefaultState().profile, schemaVersion: 2, onboarded: true },
      weightEntries: createDefaultState().weightEntries,
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
    }
    const migrated = importBackupJson(JSON.stringify(v2))
    expect(migrated.ok).toBe(true)
    if (migrated.ok) {
      expect(migrated.state.program).toEqual(createEmptyProgramState())
      expect(migrated.state.profile.schemaVersion).toBe(SCHEMA_VERSION)
    }
  })

  it('import con program non oggetto fallisce senza alterare storage', () => {
    const current = createDefaultState()
    current.profile.onboarded = true
    saveState(current)
    const before = localStorage.getItem(STORAGE_KEY)
    const bad = {
      profile: { ...current.profile, schemaVersion: 3, onboarded: true },
      weightEntries: current.weightEntries,
      waistEntries: [],
      dailyLogs: [],
      cycleArchives: [],
      program: 'not-an-object',
    }
    const result = importBackupJson(JSON.stringify(bad))
    expect(result.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})
