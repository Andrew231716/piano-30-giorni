import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const samplePng = path.join(__dirname, 'fixtures', 'sample-upload.png')

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

test.describe('Sprint 4 — Media Library', () => {
  test('carica foto su alimento, ricetta, esercizio; sostituisci/rimuovi; persistenza', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(
      page,
      syntheticOnboardedState({
        startDate: todayIso(),
      }),
    )

    // Force clinician cleared so exercise activation path stays untouched;
    // we only create draft exercises with images.
    await page.evaluate((key) => {
      const raw = localStorage.getItem(key)
      if (!raw) return
      const state = JSON.parse(raw) as {
        profile: { health: { clinicianClearedActivity: boolean | null } }
      }
      state.profile.health.clinicianClearedActivity = true
      localStorage.setItem(key, JSON.stringify(state))
    }, 'piano30.state.v1')
    await page.reload()

    // --- Alimento ---
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await page.getByRole('button', { name: 'Nuovo alimento' }).click()
    const foodDialog = page.getByRole('dialog', { name: 'Nuovo alimento' })
    await foodDialog.getByLabel('Nome', { exact: true }).fill('Mela media test')
    await foodDialog.getByLabel('Categoria').selectOption('fruit')
    await foodDialog.getByLabel('Calorie / 100 g').fill('52')
    await foodDialog.getByLabel('Proteine g / 100 g').fill('0.3')
    await foodDialog.getByLabel('Carboidrati g / 100 g').fill('14')
    await foodDialog.getByLabel('Grassi g / 100 g').fill('0.2')
    await foodDialog.locator('input[type="file"]').setInputFiles(samplePng)
    await expect(foodDialog.getByRole('button', { name: 'Sostituisci' })).toBeVisible({
      timeout: 15_000,
    })
    await foodDialog.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText('Mela media test')).toBeVisible()

    // --- Ricetta ---
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const recipeDialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await recipeDialog.getByRole('textbox', { name: 'Nome' }).first().fill('Snack mela media')
    await recipeDialog.getByLabel('Descrizione').fill('Con foto')
    await recipeDialog.getByLabel('Categoria').fill('spuntino')
    await recipeDialog.getByRole('button', { name: 'Continua: Ingredienti' }).click()
    const firstIng = recipeDialog.locator('.pw-ingredient-row').first()
    await firstIng.getByLabel('Nome').fill('Mela media test')
    await firstIng.getByLabel('Quantità').fill('100 g')
    await firstIng
      .getByLabel('Alimento collegato')
      .selectOption({ label: 'Mela media test' })
    await recipeDialog.getByRole('button', { name: 'Continua: Preparazione' }).click()
    await recipeDialog.getByLabel('Passo 1').fill('Taglia la mela')
    await recipeDialog.getByRole('button', { name: 'Continua: Immagine' }).click()
    await recipeDialog.locator('input[type="file"]').setInputFiles(samplePng)
    await expect(
      recipeDialog.getByRole('button', { name: 'Sostituisci' }),
    ).toBeVisible({ timeout: 15_000 })
    await recipeDialog.getByRole('button', { name: 'Vai a pubblicazione' }).click()
    const publish = recipeDialog.getByRole('button', {
      name: 'Conferma pubblicazione',
    })
    await publish.scrollIntoViewIfNeeded()
    await publish.click({ force: true })
    await expect(page.getByText('Snack mela media')).toBeVisible({ timeout: 15_000 })

    // --- Esercizio ---
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await page.getByRole('button', { name: 'Nuovo esercizio' }).click()
    const exDialog = page.getByRole('dialog', { name: 'Nuovo esercizio' })
    await exDialog.getByLabel('Nome', { exact: true }).fill('Respiro media test')
    await exDialog.getByLabel('Descrizione').fill('Con illustrazione')
    await exDialog.getByLabel('Passo 1').fill('Inspira lentamente')
    await exDialog.locator('input[type="file"]').setInputFiles(samplePng)
    await expect(exDialog.getByRole('button', { name: 'Sostituisci' })).toBeVisible({
      timeout: 15_000,
    })
    // Sostituisci + rimuovi + riaggiungi (scope sul campo media, non sulle note)
    const exMedia = exDialog.locator('.pw-media-asset-field')
    await exMedia.locator('input[type="file"]').setInputFiles(samplePng)
    await expect(exMedia.getByRole('button', { name: 'Rimuovi' })).toBeVisible()
    await exMedia.getByRole('button', { name: 'Rimuovi' }).click()
    await expect(exMedia.getByRole('button', { name: 'Aggiungi foto' })).toBeVisible()
    await exMedia.locator('input[type="file"]').setInputFiles(samplePng)
    await expect(exMedia.getByRole('button', { name: 'Sostituisci' })).toBeVisible({
      timeout: 15_000,
    })
    await exDialog.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText('Respiro media test')).toBeVisible()

    // Persistenza dopo reload
    await page.reload()
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await page.getByRole('button', { name: 'Modifica' }).first().click()
    const editFood = page.getByRole('dialog')
    await expect(editFood.getByRole('button', { name: 'Sostituisci' })).toBeVisible()
    await editFood.getByRole('button', { name: 'Annulla' }).click()

    // Export / import backup con immagini
    await goToTab(page, 'Profilo')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Esporta con immagini' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/media/)
    const exportPath = path.join(__dirname, 'fixtures', '_tmp-media-export.json')
    await download.saveAs(exportPath)

    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Importa backup' }).click()
    await page.getByLabel('File di backup JSON', { exact: true }).setInputFiles(exportPath)
    await expect(page.getByText(/Backup importato correttamente/)).toBeVisible({
      timeout: 20_000,
    })
  })

  for (const vp of VIEWPORTS) {
    test(`editor media senza overflow @ ${vp.width}px`, async ({ page }) => {
      await page.setViewportSize(vp)
      await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
      await goToTab(page, 'Alimentazione')
      await page.getByRole('tab', { name: 'Alimenti' }).click()
      await page.getByRole('button', { name: 'Nuovo alimento' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText('Foto alimento')).toBeVisible()
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      )
      expect(overflow).toBe(false)

      // Screenshot QA
      await page.screenshot({
        path: `docs/sprint4-qa/media-food-editor-${vp.width}.png`,
        fullPage: false,
      })
    })
  }
})
