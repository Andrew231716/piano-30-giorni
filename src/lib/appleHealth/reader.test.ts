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

it('importa fasi notturne e saturazione senza contare due volte i campioni',()=>{
  const reader=healthXmlReader()
  const oxygen='<Record type="HKQuantityTypeIdentifierOxygenSaturation" sourceName="Watch" startDate="2026-01-02 08:00:00 +0100" endDate="2026-01-02 08:00:00 +0100" value="0.97" unit="%"/>'
  reader.write('<HealthData>'+night+night+oxygen+'</HealthData>')
  const row=reader.finish()[0]
  expect(row.coreMinutes).toBe(480)
  expect(row.oxygenPercent).toBe(97)
  expect(row.remMinutes).toBeUndefined()
})
it('non assegna le fasi se fonti con classificazioni diverse si sovrappongono',()=>{
  const reader=healthXmlReader()
  reader.write('<HealthData>'+night+night.replace('AsleepCore','AsleepREM')+'</HealthData>')
  const row=reader.finish()[0]
  expect(row.nightMinutes).toBe(480)
  expect(row.coreMinutes).toBeUndefined()
  expect(row.remMinutes).toBeUndefined()
})

it('importa durata allenamenti e aggrega fonti di passi senza sommarle',()=>{
 const r=healthXmlReader()
 const step=(source:string,value:number)=>'<Record type="HKQuantityTypeIdentifierStepCount" unit="count" sourceName="'+source+'" value="'+value+'" startDate="2026-01-02 09:00:00 +0100" endDate="2026-01-02 09:10:00 +0100"/>'
 const workout='<Workout workoutActivityType="HKWorkoutActivityTypeWalking" sourceName="Watch" startDate="2026-01-02 09:00:00 +0100" endDate="2026-01-02 09:30:00 +0100"/>'
 r.write('<HealthData>'+step('Watch',500)+step('Watch',500)+step('Phone',300)+workout+workout+'</HealthData>')
 const row=r.finish()[0]
 expect(row.steps).toBe(500)
 expect(row.workoutMinutes).toBe(30)
 expect(row.workouts).toBe(1)
})

it('segnala esplicitamente le fasi in conflitto',()=>{
 const r=healthXmlReader()
 r.write('<HealthData>'+night+night.replace('AsleepCore','AsleepREM')+'</HealthData>')
 expect(r.finish()[0].sleepStagesConflict).toBe(true)
})
