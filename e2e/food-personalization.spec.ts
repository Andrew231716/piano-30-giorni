import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

test.describe('Sprint 2 — personalizzazione alimenti/ricette', () => {
  test('CRUD alimento e ricetta + sostituzione pasto persistente', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Alimentazione')

    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await expect(
      page.getByRole('heading', { name: 'Alimenti personali' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Nuovo alimento' }).click()

    const foodDialog = page.getByRole('dialog', { name: 'Nuovo alimento' })
    await foodDialog.getByLabel('Nome', { exact: true }).fill('Petto pollo test')
    await foodDialog.getByLabel('Categoria').selectOption('protein')
    await foodDialog.getByLabel('Calorie / 100 g').fill('110')
    await foodDialog.getByLabel('Proteine g / 100 g').fill('23')
    await foodDialog.getByLabel('Carboidrati g / 100 g').fill('0')
    await foodDialog.getByLabel('Grassi g / 100 g').fill('1.2')
    await foodDialog.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText('Petto pollo test')).toBeVisible()

    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const recipeDialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await recipeDialog.getByRole('textbox', { name: 'Nome' }).first().fill('Bowl pollo test')
    await recipeDialog.getByLabel('Descrizione').fill('Ricetta e2e')
    await recipeDialog.getByLabel('Categoria').fill('pranzo')
    await recipeDialog.getByRole('button', { name: 'Continua: Ingredienti' }).click()
    const firstIng = recipeDialog.locator('.pw-ingredient-row').first()
    await firstIng.getByLabel('Nome').fill('Petto pollo test')
    await firstIng.getByLabel('Quantità').fill('150 g')
    await firstIng
      .getByLabel('Alimento collegato')
      .selectOption({ label: 'Petto pollo test' })
    await recipeDialog.getByRole('button', { name: 'Continua: Preparazione' }).click()
    await recipeDialog.getByLabel('Passo 1').fill('Cuoci il pollo')
    // Con alimento collegato e quantità in g il calcolo è completo → Pubblica.
    await recipeDialog.getByRole('button', { name: 'Vai a pubblicazione' }).click()
    const publish = recipeDialog.getByRole('button', {
      name: 'Conferma pubblicazione',
    })
    await publish.scrollIntoViewIfNeeded()
    await publish.click({ force: true })
    await expect(page.getByText('Bowl pollo test')).toBeVisible({ timeout: 15_000 })

    await page.getByRole('tab', { name: 'Programma 30 giorni' }).click()
    await page.getByRole('button', { name: 'Sostituisci' }).first().click()
    const swap = page.getByRole('dialog', { name: 'Sostituisci pasto' })
    await swap.getByPlaceholder('Nome ricetta').fill('Bowl pollo')
    await swap.getByRole('button', { name: /Bowl pollo test/ }).click()
    await expect(page.getByText('Ricetta personale').first()).toBeVisible()

    await page.reload()
    await goToTab(page, 'Alimentazione')
    await expect(page.getByText('Bowl pollo test').first()).toBeVisible()
    await expect(page.getByText('Sostituito').first()).toBeVisible()
  })

  for (const vp of VIEWPORTS) {
    test(`nessun overflow orizzontale @ ${vp.width}px`, async ({ page }) => {
      await page.setViewportSize(vp)
      await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
      await goToTab(page, 'Alimentazione')
      for (const name of ['Programma 30 giorni', 'Alimenti', 'Ricette'] as const) {
        await page.getByRole('tab', { name }).click()
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 1,
        )
        expect(overflow, `overflow on ${name} @ ${vp.width}`).toBe(false)
      }
    })
  }
})
