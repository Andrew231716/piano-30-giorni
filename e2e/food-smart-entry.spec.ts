import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

test.describe('Food Smart Entry Sprint 1.1', () => {
  test('H1 copy: foto non misura nutrizione; selezione singola alimento', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await page.getByRole('button', { name: 'Nuovo alimento' }).click()
    const dialog = page.getByRole('dialog', { name: 'Nuovo alimento' })
    await expect(
      dialog.getByText(/non misura nutrizione|candidati ImageNet/i).first(),
    ).toBeVisible()
    await dialog.getByRole('tab', { name: 'Foto piatto' }).click()
    await expect(
      dialog.getByText(/foto non misura|non misura calorie|candidati ImageNet/i).first(),
    ).toBeVisible()
    await dialog.getByRole('tab', { name: 'Stima / cerca' }).click()
    await dialog.getByPlaceholder(/petto di pollo/i).fill('pollo')
    await dialog.getByRole('button', { name: /cerca stime gratis/i }).click()
    await expect(dialog.getByText(/petto di pollo/i).first()).toBeVisible({
      timeout: 10_000,
    })
    await expect(dialog.getByRole('radio').first()).toBeVisible()
    await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  })

  test('H4: annulla ricetta dopo staging non crea FoodItem in libreria', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const recipeDialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await recipeDialog.getByRole('textbox', { name: 'Nome' }).first().fill(
      'Ricetta staging test',
    )
    await recipeDialog.getByRole('button', { name: 'Continua: Ingredienti' }).click()
    await recipeDialog.getByRole('tab', { name: 'Stima / cerca' }).click()
    await recipeDialog.getByPlaceholder(/petto di pollo/i).fill('mandorle')
    await recipeDialog.getByRole('button', { name: /cerca stime gratis/i }).click()
    await expect(recipeDialog.getByText(/^Mandorle$/i).first()).toBeVisible({
      timeout: 10_000,
    })
    await recipeDialog.getByRole('checkbox').first().check()
    await recipeDialog.getByRole('button', { name: /aggiungi selezionati/i }).click()
    await expect(recipeDialog.getByText(/in staging/i).first()).toBeVisible()

    await recipeDialog.getByRole('button', { name: 'Chiudi' }).first().click()
    const discard = page.getByRole('button', {
      name: /Scarta modifiche|Scarta|Esci senza salvare/i,
    })
    await expect(discard.first()).toBeVisible({ timeout: 5_000 })
    await discard.first().click()
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await expect(page.getByText(/^Mandorle$/)).toHaveCount(0)
  })
})
