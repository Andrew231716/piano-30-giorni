export type PulzPreferences = { sleepGoalMinutes: number; stepGoal: number; exerciseGoalMinutes: number; theme: 'sport' | 'light' | 'dark' }
export type LabRecord = { id:string; date:string; name:string; value:string; unit:string; reference:string; note:string }
export const defaults:PulzPreferences={sleepGoalMinutes:480,stepGoal:8000,exerciseGoalMinutes:30,theme:'sport'}
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const integer=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max
export function validPulzPreferences(x:unknown):x is PulzPreferences{
 return object(x)&&integer(x.sleepGoalMinutes,240,720)&&integer(x.stepGoal,100,100000)&&integer(x.exerciseGoalMinutes,5,240)&&['sport','light','dark'].includes(String(x.theme))
}
export function validLabRecords(x:unknown):x is LabRecord[]{
 if(!Array.isArray(x)||x.length>5000)return false
 const ids=new Set<string>()
 return x.every(r=>{
  if(!object(r)||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)return false
  ids.add(r.id)
  return [r.name,r.value].every(v=>typeof v==='string'&&v.trim().length>0&&v.length<=200)&&[r.unit,r.reference,r.note].every(v=>typeof v==='string'&&v.length<=1000)
 })
}
