import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  goToTab,
  openApp,
  readStorage,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const samplePng = path.join(__dirname, 'fixtures', 'sample-upload.png')
const invalidBackup = path.join(__dirname, 'fixtures', 'invalid-backup.json')

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

test.describe('Sprint 4.1 — Media reliability', () => {
  test('backup multi-asset, restore su storage vuoto, persistenza, errore import', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))

    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()

    // Crea 3 alimenti con foto (sostituzione ripetuta sull’ultimo)
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Nuovo alimento' }).click()
      const dialog = page.getByRole('dialog', { name: 'Nuovo alimento' })
      await dialog.getByLabel('Nome', { exact: true }).fill(`Foto food ${i}`)
      await dialog.getByLabel('Categoria').selectOption('fruit')
      await dialog.getByLabel('Calorie / 100 g').fill('50')
      await dialog.getByLabel('Proteine g / 100 g').fill('0')
      await dialog.getByLabel('Carboidrati g / 100 g').fill('12')
      await dialog.getByLabel('Grassi g / 100 g').fill('0')
      const media = dialog.locator('.pw-media-asset-field')
      await media.locator('input[type="file"]').setInputFiles(samplePng)
      await expect(media.getByRole('button', { name: 'Sostituisci' })).toBeVisible({
        timeout: 15_000,
      })
      if (i === 2) {
        await media.locator('input[type="file"]').setInputFiles(samplePng)
        await expect(media.getByRole('button', { name: 'Rimuovi' })).toBeVisible()
        await media.getByRole('button', { name: 'Rimuovi' }).click()
        await media.locator('input[type="file"]').setInputFiles(samplePng)
        await expect(media.getByRole('button', { name: 'Sostituisci' })).toBeVisible({
          timeout: 15_000,
        })
      }
      await dialog.getByRole('button', { name: 'Salva' }).click()
      await expect(page.getByText(`Foto food ${i}`)).toBeVisible()
    }

    await goToTab(page, 'Profilo')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Esporta con immagini' }).click()
    const download = await downloadPromise
    const exportPath = path.join(__dirname, 'fixtures', '_tmp-rel-media.json')
    await download.saveAs(exportPath)

    // Errore import: dati precedenti conservati
    await page.getByRole('button', { name: 'Importa backup' }).click()
    await page.getByLabel('File di backup JSON', { exact: true }).setInputFiles(invalidBackup)
    await expect(page.getByText(/non è un JSON valido/)).toBeVisible()
    await expect(page.getByText(/non sono stati modificati/)).toBeVisible()
    const afterBad = await readStorage(page)
    expect(
      (afterBad?.userFoodLibrary as { name: string }[] | undefined)?.some(
        (f) => f.name === 'Foto food 0',
      ),
    ).toBe(true)

    // Device B: wipe + onboarded vuoto senza re-seed e2e al reload successivo
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Cancella tutti i dati' }).click()
    await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible()

    const emptyOnboarded = syntheticOnboardedState({ startDate: todayIso() })
    await page.evaluate(
      ({ key, state }) => {
        window.sessionStorage.setItem('__piano30_e2e_seed__', 'locked-after-wipe')
        window.localStorage.setItem(key, JSON.stringify(state))
      },
      { key: 'piano30.state.v1', state: emptyOnboarded },
    )
    await page.goto('/')
    await goToTab(page, 'Profilo')
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Importa backup' }).click()
    await page.getByLabel('File di backup JSON', { exact: true }).setInputFiles(exportPath)
    await expect(page.getByText(/Backup importato correttamente/)).toBeVisible({
      timeout: 20_000,
    })

    await page.reload()
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await expect(page.getByText('Foto food 0')).toBeVisible()
    await expect(page.getByText('Foto food 2')).toBeVisible()
    await page.getByRole('button', { name: 'Modifica' }).first().click()
    await expect(
      page.getByRole('dialog').locator('.pw-media-asset-field').getByRole('button', {
        name: 'Sostituisci',
      }),
    ).toBeVisible()
  })

  test('UI quota: messaggio non tecnico se IndexedDB assente (simulate)', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', {
        configurable: true,
        get() {
          return undefined
        },
      })
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await page.getByRole('button', { name: 'Nuovo alimento' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Nome', { exact: true }).fill('No IDB')
    await dialog.getByLabel('Calorie / 100 g').fill('1')
    await dialog.getByLabel('Proteine g / 100 g').fill('0')
    await dialog.getByLabel('Carboidrati g / 100 g').fill('0')
    await dialog.getByLabel('Grassi g / 100 g').fill('0')
    await dialog
      .locator('.pw-media-asset-field input[type="file"]')
      .setInputFiles(samplePng)
    await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByRole('alert')).toContainText(/non disponibile|spazio|Archivio/i)
  })

  for (const vp of VIEWPORTS) {
    test(`viewport media reliability @ ${vp.width}`, async ({ page }) => {
      await page.setViewportSize(vp)
      await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
      await goToTab(page, 'Profilo')
      await expect(page.getByRole('button', { name: 'Esporta con immagini' })).toBeVisible()
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      )
      expect(overflow).toBe(false)
      await page.screenshot({
        path: `docs/sprint4-1-qa/profile-media-${vp.width}.png`,
        fullPage: false,
      })
    })
  }
})
