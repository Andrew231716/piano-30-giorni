import { expect, test } from '@playwright/test'
import { openApp, syntheticOnboardedState, todayIso } from './helpers'

test('diario nativo Gym & Food: aggiunta pasto, consumo e persistenza senza iframe', async ({page}) => {
  await openApp(page,syntheticOnboardedState({startDate:todayIso()}))
  await expect(page.getByRole('heading',{name:'Gym & Food · PULZ'})).toBeVisible()
  await page.getByText('Diario personale · pasti, acqua e passi',{exact:true}).click()
  await page.getByRole('button',{name:'Aggiungi pasto al diario'}).click()
  const meal=page.getByRole('checkbox',{name:/Pranzo · Soia, avena e banana/})
  await meal.check()
  await expect(page.locator('details').filter({has:page.getByText('Diario personale · pasti, acqua e passi',{exact:true})}).getByText(/360 kcal registrate/)).toBeVisible()
  await page.reload()
  await page.getByText('Diario personale · pasti, acqua e passi',{exact:true}).click()
  await expect(page.getByRole('checkbox',{name:/Pranzo · Soia, avena e banana/})).toBeChecked()
  await expect(page.locator('iframe[title="Area Gym & Food"]')).toHaveCount(0)
})
