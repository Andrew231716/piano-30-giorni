import {test,expect} from '@playwright/test'
import {openApp,syntheticOnboardedState,isoDaysAgo} from './helpers'
test('dashboard PULZ senza overflow e anelli senza dati a 320/390 px',async({page})=>{
 await page.setViewportSize({width:320,height:760})
 await openApp(page,syntheticOnboardedState())
 const dashboard=page.locator('.pz-dashboard')
 await expect(dashboard).toBeVisible()
 await expect(dashboard.locator('.pz-ring-arc')).toHaveCount(0)
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844})
  expect(await dashboard.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2)
 }
 await page.setViewportSize({width:390,height:844})
 await page.getByRole('button',{name:'Compila diario del giorno'}).click()
 await expect(page.getByRole('dialog',{name:'Diario personale PULZ'})).toBeVisible()
 await page.getByRole('dialog').getByRole('button',{name:'Chiudi'}).click()
 await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('coach cambia contesto al cambio data e mostra dati mancanti senza percentuali errate',async({page})=>{
 const seed=syntheticOnboardedState()
 await openApp(page,{...seed,healthHistory:[{date:isoDaysAgo(1),nightMinutes:420,sources:['test']}]})
 await page.getByRole('textbox',{name:'Domanda al coach'}).fill('Come ho dormito?')
 await page.getByRole('button',{name:'Invia domanda'}).click()
 await expect(page.locator('.pz-chat-user')).toHaveCount(1)
 await page.getByRole('button',{name:'Giorno precedente'}).click()
 await expect(page.locator('.pz-chat-user')).toHaveCount(0)
 await expect(page.locator('.pz-ring').filter({hasText:'Sonno'})).toContainText('88%')
 await page.locator('.pz-ring').filter({hasText:'Attività'}).click()
 await expect(page.getByRole('dialog')).not.toContainText('dati insufficienti%')
})
