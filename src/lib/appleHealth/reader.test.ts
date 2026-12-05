import { describe, expect, it } from 'vitest'
import { healthXmlReader } from './reader'
import { validHealthHistory } from './history'
import { createDefaultState, exportStateJson } from '../storage'
import { importBackupJson } from '../backupImport'
import { parseAppState } from '../validation'
import { startNewCycleState } from '../cycleArchive'

const night = '<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-01-01 23:00:00 +0100" endDate="2026-01-02 07:00:00 +0100" value="HKCategoryValueSleepAnalysisAsleepCore"/>'
const pulse = '<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" startDate="2026-01-02 11:00:00 +0100" endDate="2026-01-02 11:00:00 +0100" value="61" unit="count/min"/>'
const xml = '<HealthData>' + night + night + pulse + '</HealthData>'
function parsed() {
  const reader = healthXmlReader()
  reader.write(xml.slice(0, 127))
  reader.write(xml.slice(127))
  return reader.finish()
}

describe('Apple Salute', () => {
  it('unisce campioni sovrapposti, separa giorni locali e conserva la notte intera', () => {
    const rows = parsed()
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ date: '2026-01-02', nightMinutes: 480, sleepMinutes: 420, restingBpm: 61, sources: ['Watch'] })
    expect(rows[1].sleepMinutes).toBe(60)
    expect(validHealthHistory(rows)).toBe(true)
  })
  it('respinge file XML incompleti o senza dati compatibili', () => {
    for (const invalid of ['<Invalid/>', '<HealthData/>', '<HealthData>' + pulse]) {
      const reader = healthXmlReader()
      expect(() => { reader.write(invalid); reader.finish() }).toThrow()
    }
  })
  it('ripristina lo storico dal backup e lo conserva al cambio ciclo', () => {
    const state = { ...createDefaultState(), healthHistory: parsed() }
    const result = importBackupJson(exportStateJson(state))
    expect(result.ok && result.state.healthHistory).toEqual(state.healthHistory)
    expect(parseAppState(JSON.parse(exportStateJson(state)), createDefaultState())?.healthHistory).toEqual(state.healthHistory)
    expect(startNewCycleState(state).healthHistory).toEqual(state.healthHistory)
    expect(importBackupJson(JSON.stringify({ ...state, healthHistory: [{}] })).ok).toBe(false)
  })
})
