import {expect,it} from 'vitest'
import {sleepBalance,correlation,recoveryReference,dailyIndices,subjectiveTrainingLoad} from './pulzMetrics'
import {createDefaultState,exportStateJson,importBackupJson} from './storage'
import {defaults} from './pulzPersonal'
it('conta solo notti disponibili, senza considerare assenze come zero',()=>{
 const d=[{date:'2026-12-05',nightMinutes:420,sources:['test']}]
 expect(sleepBalance(d,'2026-12-05',480)).toEqual({nights:1,shortfall:60,attainment:88,current:420})
 expect(sleepBalance([],'2026-12-05',480).shortfall).toBeNull()
 expect(recoveryReference(d,'2026-12-05').hrvChange).toBeNull()
})
it('richiede coppie sufficienti e variabilità per le correlazioni',()=>{
 expect(correlation([[1,2],[2,4]])).toBeNull()
 expect(correlation(Array.from({length:14},(_,i)=>[i,i*2]))).toBeCloseTo(1)
 expect(correlation(Array.from({length:14},(_,i)=>[i,1]))).toBeNull()
})
it('conserva preferenze e archivio esami nel backup',()=>{
 const state={...createDefaultState(),pulzPreferences:defaults,pulzLabRecords:[{id:'one',date:'2026-12-05',name:'Test',value:'10',unit:'mg',reference:'',note:''}]}
 const result=importBackupJson(exportStateJson(state))
 expect(result.ok&&result.state.pulzLabRecords).toEqual(state.pulzLabRecords)
 expect(result.ok&&result.state.pulzPreferences).toEqual(defaults)
})

it('indice comparativo assente senza storico e carico percepito senza durata',()=>{
 expect(dailyIndices([{date:'2026-12-05',nightMinutes:480,sources:['test']}],'2026-12-05',480).comparison).toBeNull()
 expect(subjectiveTrainingLoad(createDefaultState(),[],'2026-12-05').every(x=>x.value===null)).toBe(true)
})
