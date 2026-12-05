import type { AppState } from '../types'
import type { HealthDay } from './appleHealth/history'
import { addDays } from './dates'
import { metricWindow, personalBaseline } from './pulzInsights'
export const clamp=(n:number,min=0,max=100)=>Math.min(max,Math.max(min,n))
export function sleepBalance(days:HealthDay[],date:string,goal:number){
 const points=metricWindow(days,date,'nightMinutes',7)
 const known=points.filter(p=>p.value!==undefined)
 const total=known.reduce((sum,p)=>sum+Math.max(0,goal-p.value!),0)
 const current=points.at(-1)?.value
 return {nights:known.length,shortfall:known.length?total:null,attainment:current===undefined?null:Math.round(clamp(current/goal*100)),current}
}
export function recoveryReference(days:HealthDay[],date:string){
 const d=days.find(x=>x.date===date)
 const hrv=personalBaseline(days,date,'hrvMs')
 const pulse=personalBaseline(days,date,'restingBpm')
 const relative=(current:number|undefined,base:number|null)=>current!==undefined&&base!==null&&base>0?Math.round((current/base-1)*100):null
 return {hrvChange:relative(d?.hrvMs,hrv.value),pulseChange:relative(d?.restingBpm,pulse.value),hrvCount:hrv.count,pulseCount:pulse.count}
}
export function progressPercent(value:number|undefined,target:number){
 return value===undefined?null:Math.round(clamp(value/target*100))
}
// Pearson descriptive association, never a causal claim. Require at least 14 paired days.
export function correlation(pairs:[number,number][]){
 if(pairs.length<14)return null
 const a=pairs.reduce((s,p)=>s+p[0],0)/pairs.length,b=pairs.reduce((s,p)=>s+p[1],0)/pairs.length
 let xy=0,xx=0,yy=0
 for(const [x,y] of pairs){xy+=(x-a)*(y-b);xx+=(x-a)**2;yy+=(y-b)**2}
 return xx>0&&yy>0?clamp(xy/Math.sqrt(xx*yy),-1,1):null
}
export function journalCorrelations(state:AppState,days:HealthDay[],date:string){
 const from=addDays(date,-89)
 const journal=Object.assign({},...state.cycleArchives.map(c=>c.program?.wellbeingByDate??{}),state.program.wellbeingByDate) as typeof state.program.wellbeingByDate
 const sleepEnergy:[number,number][]=[],sleepRecovery:[number,number][]=[],stepsStress:[number,number][]=[]
 for(const d of days){
  if(d.date<from||d.date>date)continue
  const j=journal[d.date]
  if(d.nightMinutes!==undefined&&j?.energy!==undefined)sleepEnergy.push([d.nightMinutes,j.energy])
  if(d.nightMinutes!==undefined&&j?.recovery!==undefined)sleepRecovery.push([d.nightMinutes,j.recovery])
  if(d.steps!==undefined&&j?.stress!==undefined)stepsStress.push([d.steps,j.stress])
 }
 return [{label:'Sonno ↔ energia percepita',pairs:sleepEnergy},{label:'Sonno ↔ recupero percepito',pairs:sleepRecovery},{label:'Passi ↔ stress percepito',pairs:stepsStress}].map(p=>({label:p.label,count:p.pairs.length,value:correlation(p.pairs)}))
}
const muscleRules:[string,RegExp][]=[
 ['Gambe e glutei',/leg press|hack squat|leg extension|leg curl|glute|kickback/i],
 ['Petto',/chest press|pec deck/i],['Dorso',/low row|rematore|lat machine/i],
 ['Spalle',/shoulder press|alzate laterali|reverse pec deck|alzate posteriori/i],
 ['Polpacci',/calf/i],['Addome',/crunch/i]]
export function muscleActivity(state:AppState,date:string){
 const from=addDays(date,-6)
 return muscleRules.map(([label,regex])=>{
  const sets=(state.gymLog??[]).filter(s=>s.date>=from&&s.date<=date&&regex.test(s.exercise??s.machine))
  return {label,sets:sets.length,last:sets.map(s=>s.date).sort().at(-1)}
 })
}

// A descriptive rank, not a medical or readiness prediction. Historical records only.
function rank(value:number|undefined,history:number[],reverse=false){
 if(value===undefined||history.length<14)return null
 const fraction=history.reduce((s,n)=>s+(n === value ? 0.5 : reverse ? (n > value ? 1 : 0) : (n < value ? 1 : 0)),0)/history.length
 return Math.round(fraction*100)
}
export function dailyIndices(days:HealthDay[],date:string,goal:number){
 const current=days.find(d=>d.date===date)
 const pastValues=(metric:'hrvMs'|'restingBpm')=>metricWindow(days,addDays(date,-1),metric,28).flatMap(p=>p.value===undefined?[]:[p.value])
 const hrvRank=rank(current?.hrvMs,pastValues('hrvMs'))
 const pulseRank=rank(current?.restingBpm,pastValues('restingBpm'),true)
 const sleep=progressPercent(current?.nightMinutes,goal)
 const comparison=hrvRank===null||pulseRank===null||sleep===null?null:Math.round((hrvRank+pulseRank+sleep)/3)
 return {hrvRank,pulseRank,sleep,comparison}
}
export function subjectiveTrainingLoad(state:AppState,days:HealthDay[],date:string){
 const past=addDays(date,-6)
 const journal=Object.assign({},...state.cycleArchives.map(c=>c.program?.wellbeingByDate??{}),state.program.wellbeingByDate) as typeof state.program.wellbeingByDate
 return Array.from({length:7},(_,i)=>{
 const day=addDays(past,i)
 const effort=journal[day]?.exertion
 const duration=state.gymFoodDiary?.find(d=>d.date===day)?.actualMinutes??days.find(d=>d.date===day)?.workoutMinutes
 return {date:day,value:effort===undefined||duration===undefined?null:effort*duration}
 })
}
