import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

test.describe('Sprint 5.2 — dirty close & program flush', () => {
  test('ricetta: Chiudi con modifiche chiede conferma; scarta', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const dialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await dialog.getByRole('textbox', { name: 'Nome' }).first().fill('Dirty e2e')
    await dialog.getByRole('button', { name: 'Chiudi' }).first().click()
    const confirm = page.getByRole('dialog', { name: 'Modifiche non salvate' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Scarta modifiche' }).click()
    await expect(dialog).toHaveCount(0)
  })

  test('esercizio: Escape con modifiche → continua a modificare', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await page.getByRole('button', { name: 'Nuovo esercizio' }).click()
    const dialog = page.getByRole('dialog', { name: 'Nuovo esercizio' })
    await dialog.getByLabel('Nome', { exact: true }).fill('Escape dirty')
    await page.keyboard.press('Escape')
    const confirm = page.getByRole('dialog', { name: 'Modifiche non salvate' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Continua a modificare' }).click()
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('Nome', { exact: true })).toHaveValue(
      'Escape dirty',
    )
  })
})
