import { expect, it } from 'vitest'
import { createDefaultState, exportStateJson, importBackupJson } from './storage'
import { mergeGymFood, readGymFoodBackup } from './gymFoodImport'

it('unisce un export Gym & Food senza duplicati e conserva il diario nel backup PULZ', () => {
  const date = '2025-11-18'
  const state = createDefaultState()
  state.weightEntries = [{ id: 'existing', date, weightKg: 80 }]
  const data = readGymFoodBackup(JSON.stringify({data: {profile:{}, dayKey:date,
    weightData:[{date:'Oggi',value:75}], waistHistory:[{date,cm:91}],
    gymSets:[{id:'one',date,machine:'Leg press',load:50,reps:12}],
    history:[], meals:[{name:'Riso',slot:'Pranzo',calories:312,checked:true}], steps:2432, water:4, completedWorkout:true,
  }}))
  const merged = mergeGymFood(state, data)
  expect(merged.weightEntries).toEqual(state.weightEntries)
  expect(merged.gymLog[0].kg).toBe(50)
  expect(mergeGymFood(merged,data)).toEqual(merged)
  const restored = importBackupJson(exportStateJson(merged))
  expect(restored.ok && restored.state.gymFoodDiary).toEqual(merged.gymFoodDiary)
  expect(merged.gymFoodDiary[0].meals[0].checked).toBe(true)
})
it('rifiuta un backup di altra provenienza', () => {
  expect(() => readGymFoodBackup('{"data":{"profile":{}}}')).toThrow()
})
