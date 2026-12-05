import type {AppState,WellbeingEntry} from '../types'
import type {HealthDay} from './appleHealth/history'
import type {GymFoodMeal} from './gymFoodDiary'
import {addDays} from './dates'
import {dailyIndices} from './pulzMetrics'
import {mean,metricWindow} from './pulzInsights'
import {isClockTime,wellbeingHistory} from './wellbeing'
const clock=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3))
const diff=(a:number,b:number)=>Math.min(Math.abs(a-b),1440-Math.abs(a-b))
export function sleepRegularity(entries:Record<string,WellbeingEntry>,date:string){
 const nights=Array.from({length:7},(_,i)=>entries[addDays(date,i-6)]).filter(e=>isClockTime(e?.bedtime)&&isClockTime(e?.wakeTime))
 if(nights.length<3)return {count:nights.length,bedVariation:null,wakeVariation:null}
 const avgPair=(key:'bedtime'|'wakeTime')=>{let total=0,n=0;for(let i=0;i<nights.length;i++)for(let j=i+1;j<nights.length;j++){total+=diff(clock(nights[i][key]!),clock(nights[j][key]!));n++}return Math.round(total/n)}
 return {count:nights.length,bedVariation:avgPair('bedtime'),wakeVariation:avgPair('wakeTime')}
}
export function sleepRoutine(state:AppState,days:HealthDay[],date:string,goal:number){
 const r=sleepRegularity(wellbeingHistory(state),date)
 const duration=dailyIndices(days,date,goal).sleep
 const regularity=r.bedVariation===null||r.wakeVariation===null?null:Math.round(Math.max(0,100-(r.bedVariation+r.wakeVariation)/2/120*100))
 return {...r,duration,regularity,score:duration===null||regularity===null?null:Math.round((duration+regularity)/2)}
}
// Resting metrics only, NOT intraday stress measurement or clinical inference.
export function cardiacDeviation(days:HealthDay[],date:string,goal:number){
 const i=dailyIndices(days,date,goal)
 return i.hrvRank===null||i.pulseRank===null?null:Math.round(100-(i.hrvRank+i.pulseRank)/2)
}
export function zoneLoad(zones:readonly number[]|undefined){
 if(!zones||zones.length!==5||zones.some(x=>!Number.isFinite(x)||x<0))return null
 return {minutes:zones.reduce((s,n)=>s+n,0),weighted:zones.reduce((s,n,i)=>s+n*(i+1),0)}
}
export function nutritionCoverage(meals:GymFoodMeal[]){
 const consumed=meals.filter(m=>m.checked)
 const keys=['protein','carbs','fat','fiberG','sugarG','saltG','calciumMg','ironMg','potassiumMg','vitaminCMg'] as const
 const complete=keys.filter(k=>consumed.length&&consumed.every(m=>m[k]!==undefined))
 return {count:consumed.length,complete:complete.length,total:keys.length,score:consumed.length?Math.round(complete.length/keys.length*100):null}
}
export function habitAssociations(state:AppState,days:HealthDay[],date:string){
 const t=state.pulzTracking
 if(!t)return []
 const journal=wellbeingHistory(state),health=new Map(days.map(d=>[d.date,d]))
 const start=addDays(date,-89)
 return t.habits.filter(h=>!h.archived).flatMap(h=>(['nightMinutes','energy','hrvMs'] as const).map(metric=>{
  const yes:number[]=[],no:number[]=[]
  for(const d of t.days){if(d.date<start||d.date>date||d.habits[h.id]===undefined)continue;const value=metric==='energy'?journal[d.date]?.energy:health.get(d.date)?.[metric];if(value!==undefined)(d.habits[h.id]?yes:no).push(value)}
  const a=mean(yes),b=mean(no)
  return {habit:h.name,metric,yes:yes.length,no:no.length,withValue:yes.length>=7&&no.length>=7?a:null,withoutValue:yes.length>=7&&no.length>=7?b:null,difference:yes.length>=7&&no.length>=7&&a!==null&&b!==null?a-b:null}
 }))
}
export function metricRange(days:HealthDay[],date:string,metric:Parameters<typeof metricWindow>[2],length:number){
 const points=metricWindow(days,date,metric,length),known=points.flatMap(p=>p.value===undefined?[]:[p.value])
 return {points,count:known.length,average:mean(known),min:known.length?Math.min(...known):null,max:known.length?Math.max(...known):null}
}
