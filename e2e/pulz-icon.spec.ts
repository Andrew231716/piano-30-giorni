import {test,expect} from '@playwright/test'
test('icone PULZ verdi, manifest e icona iPhone coerenti',async({page,request})=>{
 await page.goto('/')
 await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href','/pulz-green-apple-touch-icon.png')
 const manifest=await (await request.get('/site.webmanifest')).json()
 expect(manifest.id).toBe('/')
 expect(manifest.theme_color).toBe('#082c29')
 for(const item of manifest.icons){expect(item.src).toContain('/pulz-green-');const response=await request.get(item.src);expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toContain('image/png');const body=await response.body();expect(body.readUInt32BE(16)).toBe(Number(item.sizes.split('x')[0]));expect(body.readUInt32BE(20)).toBe(Number(item.sizes.split('x')[1]))}
})
