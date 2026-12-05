import {expect,test} from '@playwright/test'
import {goToTab,openApp,readStorage,syntheticOnboardedState,todayIso,isoDaysAgo} from './helpers'
test('diario libero: ricetta, consumo, persistenza e dati V2',async({page})=>{
 await openApp(page,syntheticOnboardedState({startDate:isoDaysAgo(90)}))
 await goToTab(page,'Alimentazione')
 await expect(page.getByRole('heading',{name:'Diario alimentare'})).toBeVisible()
 await page.getByRole('button',{name:'Aggiungi pasto al diario'}).click()
 await page.getByRole('checkbox',{name:/Pranzo · Soia, avena e banana/}).check()
 await page.reload()
 await goToTab(page,'Alimentazione')
 await expect(page.getByRole('checkbox',{name:/Pranzo · Soia, avena e banana/})).toBeChecked()
 const stored=await readStorage(page)
 expect((stored?.gymFoodDiary as {date:string;meals:{checked:boolean}[]}[]).find(d=>d.date===todayIso())?.meals.some(m=>m.checked)).toBe(true)
 expect(stored?.program).toBeTruthy()
})
test('archivio sedute conserva annotazioni e note',async({page})=>{
 const seed=syntheticOnboardedState()
 const session={id:'legacy',date:todayIso(),dayNumber:1,status:'interrupted',completedAt:new Date().toISOString(),discomfort:'nota fastidio',notes:'storico prova'}
 await openApp(page,{...seed,program:{mealOverridesByDate:{},mealsCompletedByDate:{},wellbeingByDate:{},workoutSessions:[session]}})
 await goToTab(page,'Progressi')
 await page.getByText('Archivio precedente · sola lettura',{exact:true}).click()
 await page.getByText('Storico sedute',{exact:true}).click()
 await expect(page.getByText('Fastidio registrato: nota fastidio')).toBeVisible()
 await expect(page.getByText('storico prova')).toBeVisible()
 await page.reload()
 const stored=await readStorage(page)
 expect((stored?.program as {workoutSessions:unknown[]}).workoutSessions).toEqual([session])
})
