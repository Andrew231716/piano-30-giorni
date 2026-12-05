import {expect,it} from 'vitest'
import {mergeCloudDays} from './cloud'
const base={date:'2026-12-04',nightMinutes:480,coreMinutes:300,deepMinutes:100,remMinutes:80,hrvMs:40,sources:['test']}
it('non combina fasi vecchie con una nuova notte',()=>{
 const [changed]=mergeCloudDays([base],[{date:base.date,nightMinutes:300,coreMinutes:200,sources:['new']}])
 expect(changed.deepMinutes).toBeUndefined()
 expect(changed.remMinutes).toBeUndefined()
 expect(changed.hrvMs).toBe(40)
})
it('conserva le fasi quando viene aggiornato solo il battito e rimuove fasi in conflitto',()=>{
 const [updated]=mergeCloudDays([base],[{date:base.date,restingBpm:60,sources:['new']}])
 expect(updated.coreMinutes).toBe(300)
 const [conflict]=mergeCloudDays([base],[{date:base.date,nightMinutes:480,sleepStagesConflict:true,sources:['new']}])
 expect(conflict.coreMinutes).toBeUndefined()
 expect(conflict.sleepStagesConflict).toBe(true)
})
