import { expect,it } from 'vitest'
import { createDefaultState } from './storage'
import { dailySnapshot,metricWindow,personalBaseline } from './pulzInsights'
import { addDays } from './dates'
it('non usa dati di ieri come valori di oggi e non inventa punteggi',()=>{
 const state=createDefaultState()
 const row={date:'2026-12-04',nightMinutes:420,hrvMs:45,sources:['test']}
 expect(dailySnapshot(state,[row],'2026-12-05').sleep).toBeUndefined()
 expect(dailySnapshot(state,[row],'2026-12-05').recovery).toBeUndefined()
 expect(metricWindow([row],'2026-12-05','hrvMs',2).map(p=>p.value)).toEqual([45,undefined])
})
it('richiede almeno sette misure antecedenti per la baseline',()=>{
 const date='2026-12-05'
 const rows=Array.from({length:7},(_,i)=>({date:addDays(date,-i-1),hrvMs:40+i,sources:['test']}))
 expect(personalBaseline(rows.slice(0,6),date,'hrvMs').value).toBeNull()
 expect(personalBaseline([...rows,{date,hrvMs:200,sources:['test']}],date,'hrvMs')).toEqual({value:43,count:7})
})

it('recupera le note e le valutazioni archiviate nel diario storico',()=>{
 const date='2026-12-04'
 const state=createDefaultState()
 const archive={id:'a',archivedAt:'2026-12-05',profile:state.profile,weightEntries:[],waistEntries:[],dailyLogs:[],program:{...state.program,wellbeingByDate:{[date]:{date,energy:4,recovery:3,notes:'Nota archivio'}}}}
 const historical={...state,cycleArchives:[archive]}
 expect(dailySnapshot(historical,[],date).journal).toMatchObject({energy:4,recovery:3,notes:'Nota archivio'})
})
