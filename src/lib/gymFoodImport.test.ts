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

it('conserva i macro del backup e le attività pianificate future', () => {
  const date = '2026-12-05'
  const nextDate = '2026-12-07'
  const data = readGymFoodBackup(JSON.stringify({data: {profile:{}, dayKey:date, gymSets:[],
    meals:[{name:'Riso',slot:'Pranzo',calories:300,protein:7,carbs:65,fat:1,checked:true}],
    steps:2000,water:3,completedWorkout:false,
    overrides:{[nextDate]:{kind:'sport',label:'Camminata',minutes:30}},
  }}))
  const merged = mergeGymFood(createDefaultState(),data)
  expect(merged.gymFoodDiary.find(d=>d.date===date)?.meals[0].protein).toBe(7)
  expect(merged.gymFoodDiary.find(d=>d.date===nextDate)?.activity?.minutes).toBe(30)
  const restored = importBackupJson(exportStateJson(merged))
  expect(restored.ok && restored.state.gymFoodDiary).toEqual(merged.gymFoodDiary)
})

it('mantiene la scheda originale delle serie e importa i pasti pianificati come non consumati', () => {
  const date = '2026-12-06'
  const data = readGymFoodBackup(JSON.stringify({data: {profile:{}, gymSets:[{id:'one',date,machine:'Hack squat',exercise:'Leg press',day:'A',load:50,reps:10}],
    plannedMeals:{[date]:[{name:'Riso',slot:'Pranzo',calories:300,protein:7,carbs:65,fat:1,checked:true}]}
  }}))
  expect(data.sets[0]).toMatchObject({plan:'A',exercise:'Leg press'})
  expect(data.diary[0].meals[0].checked).toBe(false)
})
