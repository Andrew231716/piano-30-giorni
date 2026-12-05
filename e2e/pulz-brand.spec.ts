import {test,expect} from '@playwright/test'
import {completeOnboarding} from './helpers'
test('PULZ mostra il marchio approvato, la spiegazione e le icone PWA',async({page,request})=>{
 await page.goto('/')
 const intro=page.locator('.hero-visual img.pulz-wordmark')
 await expect(intro).toBeVisible()
 await expect(intro).toHaveJSProperty('complete',true)
 expect(await intro.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0)
 await expect(page.getByText(/PULZ nasce dalla parola inglese pulse/)).toBeVisible()
 await completeOnboarding(page)
 await expect(page.locator('.daily-cover img.pulz-wordmark')).toBeVisible()
 await page.getByRole('button',{name:'Profilo',exact:true}).filter({visible:true}).click()
 await expect(page.getByRole('heading',{name:'Perché PULZ?'})).toBeVisible()
 await expect(page.locator('.pulz-about img')).toBeVisible()
 const manifest=await (await request.get('/site.webmanifest')).json()
 expect(manifest.name).toBe('PULZ')
 for(const item of manifest.icons){const response=await request.get(item.src);expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toContain('image/png')}
})
