import { wellbeingHistory } from './wellbeing'
import type { AppState } from '../types'
import type { HealthDay } from './appleHealth/history'
import { addDays } from './dates'

export type HealthMetric = 'nightMinutes' | 'restingBpm' | 'hrvMs' | 'workouts' | 'vo2Max' | 'wristTemperatureC' | 'exerciseMinutes' | 'workoutMinutes' | 'steps' | 'activeKcal' | 'respiratoryRate' | 'oxygenPercent'
export function metricWindow(days: HealthDay[], date: string, metric: HealthMetric, length: number) {
  const byDate = new Map(days.map(d => [d.date,d]))
  return Array.from({length},(_,i)=>{
    const day = addDays(date,i+1-length)
    const value = byDate.get(day)?.[metric]
    return {date:day,value:typeof value==='number' && Number.isFinite(value)?value:undefined}
  })
}
export function mean(values: (number|undefined)[]) {
  const available=values.filter((v):v is number=>typeof v==='number'&&Number.isFinite(v))
  return available.length?available.reduce((a,b)=>a+b,0)/available.length:null
}
export function personalBaseline(days: HealthDay[], date: string, metric: HealthMetric) {
  const points=metricWindow(days,addDays(date,-1),metric,28)
  const values=points.map(p=>p.value).filter((v):v is number=>v!==undefined)
  return {value:values.length>=7?mean(values):null,count:values.length}
}
export function strengthSummary(state: AppState,date: string,length=7) {
  const start=addDays(date,1-length)
  const sets=(state.gymLog??[]).filter(s=>s.date>=start&&s.date<=date)
  return {sets:sets.length,days:new Set(sets.map(s=>s.date)).size,volume:sets.reduce((n,s)=>n+s.kg*s.reps,0)}
}
export function dailySnapshot(state:AppState,days:HealthDay[],date:string) {
  const health=days.find(d=>d.date===date)
  const journal=wellbeingHistory(state)[date]
  const diary=state.gymFoodDiary?.find(d=>d.date===date)
  const sets=(state.gymLog??[]).filter(s=>s.date===date)
  const sessions=[...state.cycleArchives.flatMap(c=>c.program?.workoutSessions??[]),...state.program.workoutSessions].filter(s=>s.date===date)
  return {health,journal,diary,sets,sessions,
    sleep:health?.nightMinutes,
    recovery:journal?.recovery,
    strain:journal?.exertion,
    energy:journal?.energy,
    stress:journal?.stress,
    calories:diary?.meals.some(m=>m.checked)?diary.meals.filter(m=>m.checked).reduce((s,m)=>s+m.calories,0):undefined}
}
