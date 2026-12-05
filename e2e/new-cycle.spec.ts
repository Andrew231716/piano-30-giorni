import {test,expect} from '@playwright/test'
import {completedCycleState,goToTab,openApp,readStorage} from './helpers'
test('i vecchi cicli completati restano disponibili senza azzeramento',async({page})=>{
 const seed=completedCycleState()
 await openApp(page,seed)
 await expect(page.getByRole('heading',{name:'Il tuo benessere, ogni giorno'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Nuovo ciclo',exact:true})).toHaveCount(0)
 const before=await readStorage(page)
 expect(before?.dailyLogs).toEqual(seed.dailyLogs)
 await goToTab(page,'Progressi')
 await page.getByText('Archivio precedente · sola lettura',{exact:true}).click()
 await expect(page.getByText(/giornate registrate/)).toBeVisible()
 await page.reload()
 const after=await readStorage(page)
 expect(after?.dailyLogs).toEqual(before?.dailyLogs)
 expect(after?.cycleArchives).toEqual(before?.cycleArchives)
 expect(after?.weightEntries).toEqual(before?.weightEntries)
})
