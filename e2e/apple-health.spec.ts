import { test, expect } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { goToTab, openApp, syntheticOnboardedState, todayIso } from './helpers'

test('PULZ importa ZIP e XML senza duplicare i giorni e conserva i dati dopo il ricaricamento', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openApp(page, syntheticOnboardedState())
  const date = todayIso()
  const xml = '<HealthData><Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Test Watch" unit="count/min" value="62" startDate="' + date + ' 09:00:00 +0100" endDate="' + date + ' 09:00:00 +0100"/></HealthData>'
  await expect(page).toHaveTitle('PULZ')
  for (const zip of [true, false]) {
    await goToTab(page, 'Profilo')
    await page.getByLabel('Esportazione Apple Salute').setInputFiles({
      name: zip ? 'export.zip' : 'export.xml', mimeType: zip ? 'application/zip' : 'text/xml',
      buffer: Buffer.from(zip ? zipSync({ 'apple_health_export/export.xml': strToU8(xml) }) : strToU8(xml)),
    })
    await page.getByRole('button', { name: 'Conferma importazione' }).click()
    await expect(page.getByText('Importazione completata. Giorni disponibili nello storico: 1.')).toBeVisible()
    await page.reload()
    await expect(page.locator('section').filter({has:page.getByRole('heading',{name:'Misure da Apple Salute',exact:true})}).getByText('62 bpm',{exact:true})).toBeVisible()
  }
  await page.getByRole('button', { name: 'Storico', exact: true }).click()
  await expect(page.getByLabel('Giorno importato')).toHaveValue(date)
  await expect(page.getByText('Fonti del giorno · Test Watch')).toBeVisible()
})

test('il registro macchine conserva le serie e mostra il carico della seduta precedente', async ({ page }) => {
  await openApp(page, syntheticOnboardedState())
  await goToTab(page, 'Allenamento')
  await page.getByLabel('Macchina', { exact: true }).fill('Pressa')
  await page.getByLabel('Data della seduta').fill('2025-01-20')
  await page.getByLabel('Carico (kg)').fill('60')
  await page.getByLabel('Ripetizioni eseguite').fill('12')
  await page.getByRole('button', { name: 'Registra serie' }).click()
  await page.getByLabel('Data della seduta').fill(todayIso())
  await expect(page.getByText(/Ultima seduta.*60 kg × 12/)).toBeVisible()
  await page.reload()
  await goToTab(page, 'Allenamento')
  await page.getByLabel('Macchina', { exact: true }).fill('pressa')
  await expect(page.getByText(/Ultima seduta.*60 kg × 12/)).toBeVisible()
})
