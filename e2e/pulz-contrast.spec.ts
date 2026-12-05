import {test,expect,type Page} from '@playwright/test'
import {openApp,goToTab,syntheticOnboardedState} from './helpers'
const legacy='.metric,.check-item,.status-pill,.pw-badge,.field input:not([type=checkbox]):not([type=radio]),.field select,.field textarea,.night-times input,.list-plain li,.archive-item,.pw-section-tab,.tabs-inline button,.pw-library-card,.pw-program-card,.pw-expandable'
async function checkContrast(page:Page){
 const failures=await page.locator(legacy).evaluateAll(roots=>{
  function rgba(c:string){const parts=c.match(/[\d.]+/g)?.map(Number);return parts&&parts.length>=3?[parts[0],parts[1],parts[2],parts[3]??1]:null}
  function lum(c:number[]){return c.slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0)}
  function bg(el:Element){for(let n:Element|null=el;n;n=n.parentElement){const s=getComputedStyle(n);if(s.backgroundImage!=='none')return null;const c=rgba(s.backgroundColor);if(c&&c[3]>=.999)return c;if(c&&c[3]>0)return null}return null}
  const out:string[]=[]
  for(const root of roots){for(const el of [root,...root.querySelectorAll('*')]){
   if(el.closest('svg')||el.closest(':disabled')||el.closest('[aria-disabled=true]')||el.closest('[hidden]')||!el.getClientRects().length)continue
   const style=getComputedStyle(el)
   if(style.visibility==='hidden'||style.display==='none')continue
   const label=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()
   const isField=el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement
   if(!label&&!isField)continue
   const foreground=rgba(style.color),background=bg(el)
   if(!foreground||!background||foreground[3]!==1)continue
   const a=lum(foreground),b=lum(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
   if(ratio<4.5)out.push((label||el.getAttribute('aria-label')||el.tagName).slice(0,70)+' ['+el.className+'] '+ratio.toFixed(2)+' : '+style.color+' / '+background.join(','))
  }}
  return [...new Set(out)].slice(0,20)
 })
 expect(failures).toEqual([])
}
for(const theme of ['sport','dark','light'] as const){
 test('contrasto leggibile in tutte le sezioni · '+theme,async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await openApp(page,{...syntheticOnboardedState({withLogs:true,withArchives:true}),pulzPreferences:{theme,sleepGoalMinutes:480,stepGoal:8000,exerciseGoalMinutes:30}})
  await expect(page.locator('.app-shell')).toHaveAttribute('data-pulz-theme',theme)
  await expect(page.locator('.metric').first()).toBeVisible()
  const alias=await page.locator('.app-shell').evaluate(el=>{const s=getComputedStyle(el);return [s.getPropertyValue('--surface-solid').trim(),s.getPropertyValue('--card').trim(),s.getPropertyValue('--paper-2').trim(),s.getPropertyValue('--ivory-deep').trim()]})
  expect(alias[0]).toBe(alias[1]);expect(alias[2]).toBe(alias[3])
  await checkContrast(page)
  const habit=page.locator('.check-item').first()
  await habit.click();await checkContrast(page);await habit.click()
  await page.getByRole('button',{name:'Registra peso',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Registra peso'})).toBeVisible()
  await checkContrast(page)
  await page.getByRole('dialog').getByRole('button',{name:'Chiudi',exact:true}).click()
  for(const label of ['Benessere','Alimentazione','Allenamento','Progressi','Profilo']){
   await goToTab(page,label)
   await expect(page.getByRole('heading',{name:label,exact:true})).toBeVisible()
   await checkContrast(page)
   if(label==='Alimentazione'||label==='Allenamento'){
    const tabs=page.locator('.pw-section-tabs').getByRole('tab')
    for(let i=0;i<await tabs.count();i++){await tabs.nth(i).click();await checkContrast(page)}
   }
   if(label==='Progressi'){await page.getByRole('button',{name:'Misurazioni',exact:true}).click();await checkContrast(page)}
  }
 })
}
