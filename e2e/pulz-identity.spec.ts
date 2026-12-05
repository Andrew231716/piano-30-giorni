import {test,expect} from '@playwright/test'
import {openApp,syntheticOnboardedState} from './helpers'
test('marchio senza riquadro e identità coerente nelle sei sezioni mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await openApp(page,syntheticOnboardedState())
 const logo=page.locator('.daily-cover img.pulz-wordmark')
 await expect(logo).toBeVisible()
 await expect(logo).toHaveAttribute('src','/pulz-integrated.webp')
 await expect(logo).toHaveCSS('background-color','rgba(0, 0, 0, 0)')
 await expect(logo).toHaveCSS('border-top-width','0px')
 expect(await logo.evaluate((img:HTMLImageElement)=>img.decode().then(()=>img.naturalWidth))).toBe(880)
 await expect(page.locator('.app-shell')).toHaveAttribute('data-pulz-theme','sport')
 for(const label of ['Benessere','Alimentazione','Allenamento','Progressi','Profilo']){
  await page.locator('.bottom-nav').getByRole('button',{name:label,exact:true}).click()
  await expect(page.locator('.pulz-mobile-masthead img')).toBeVisible()
  await expect(page.locator('.pulz-mobile-masthead')).toContainText(label)
  await expect(page.locator('.bottom-nav').getByRole('button',{name:label,exact:true})).toHaveAttribute('aria-current','page')
 }
})
test('tema chiaro resta disponibile e leggibile',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await openApp(page,{...syntheticOnboardedState(),pulzPreferences:{sleepGoalMinutes:480,stepGoal:8000,exerciseGoalMinutes:30,theme:'light'}})
 await expect(page.locator('.app-shell')).toHaveAttribute('data-pulz-theme','light')
 await expect(page.locator('.pz-overview')).toBeVisible()
 await expect(page.locator('.pz-overview')).toHaveCSS('color','rgb(25, 57, 45)')
})
