export const dashboardCards=[
 ['vitals','Indicatori principali'],['sleep','Fasi del sonno'],['health','Monitor salute'],['fitness','Allenamento e alimentazione'],['advanced','Approfondimenti'],['insights','Analisi periodica'],['coach','Coach'],['timeline','Timeline']
] as const
export type DashboardCard=typeof dashboardCards[number][0]
export const defaultOrder=dashboardCards.map(x=>x[0])
export type HabitDefinition={id:string;name:string;archived?:boolean}
export type DailyTracking={date:string;habits:Record<string,boolean>;pressure?:{systolic:number;diastolic:number}}
export type PulzTracking={order:DashboardCard[];hidden:DashboardCard[];habits:HabitDefinition[];days:DailyTracking[]}
export const emptyTracking=():PulzTracking=>({order:[...defaultOrder],hidden:[],habits:[],days:[]})
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const id=(x:unknown):x is string=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x)
const date=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max
export function validPressure(x:unknown):x is NonNullable<DailyTracking['pressure']>{
 return obj(x)&&integer(x.systolic,1,400)&&integer(x.diastolic,1,400)&&x.systolic>=x.diastolic
}
export function validTracking(x:unknown):x is PulzTracking{
 if(!obj(x)||!Array.isArray(x.order)||!Array.isArray(x.hidden)||!Array.isArray(x.habits)||!Array.isArray(x.days))return false
 const cards=(a:unknown[])=>new Set(a).size===a.length&&a.every(k=>defaultOrder.includes(k as DashboardCard))
 if(!cards(x.order)||!cards(x.hidden)||x.habits.length>100||x.days.length>20000)return false
 const ids=new Set<string>()
 for(const h of x.habits){if(!obj(h)||!id(h.id)||ids.has(h.id)||typeof h.name!=='string'||!h.name.trim()||h.name.length>80||(h.archived!==undefined&&typeof h.archived!=='boolean'))return false;ids.add(h.id)}
 const dates=new Set<string>()
 for(const d of x.days){if(!obj(d)||!date(d.date)||dates.has(d.date)||!obj(d.habits)||!Object.entries(d.habits).every(([k,v])=>ids.has(k)&&typeof v==='boolean')||(d.pressure!==undefined&&!validPressure(d.pressure)))return false;dates.add(d.date)}
 return true
}
export function normalizedOrder(t:PulzTracking){return [...t.order,...defaultOrder.filter(k=>!t.order.includes(k))]}
export function updateTrackingDay(t:PulzTracking,date:string,patch:Partial<Omit<DailyTracking,'date'>>){
 const prev=t.days.find(d=>d.date===date)??{date,habits:{}}
 return {...t,days:[...t.days.filter(d=>d.date!==date),{...prev,...patch,date}].sort((a,b)=>a.date.localeCompare(b.date))}
}
