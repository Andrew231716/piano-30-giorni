import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  readStorage,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

function programSeed() {
  const state = syntheticOnboardedState({ startDate: todayIso() })
  const profile = state.profile as Record<string, unknown>
  const health = profile.health as Record<string, unknown>
  health.clinicianClearedActivity = true
  health.allowedActivities = ['camminata', 'corpo libero']
  profile.schemaVersion = 3
  return {
    ...state,
    program: {
      mealOverridesByDate: {},
      mealsCompletedByDate: {},
      workoutSessions: [],
      wellbeingByDate: {},
    },
  }
}

test.describe('programma 30 giorni', () => {
  test('apre il programma del giorno e consulta una ricetta', async ({ page }) => {
    await openApp(page, programSeed())
    await expect(page.getByRole('heading', { name: /Giorno 1 di 30/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pasti del giorno' })).toBeVisible()
    await page.getByRole('button', { name: 'Ricetta' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Ingredienti' })).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Preparazione' })).toBeVisible()
  })

  test('sostituisce un pasto, completa pasti e persiste dopo refresh', async ({
    page,
  }) => {
    await openApp(page, programSeed())
    const lunchCard = page.locator('.pw-meal-card').filter({ hasText: 'Pranzo' })
    await lunchCard.getByRole('button', { name: 'Sostituisci' }).click()
    await expect(page.getByRole('dialog', { name: 'Sostituisci pasto' })).toBeVisible()
    await page
      .getByRole('dialog', { name: 'Sostituisci pasto' })
      .locator('button.pw-swap-option')
      .first()
      .click()
    await expect(lunchCard.getByText(/Sostituito/)).toBeVisible()
    await lunchCard.getByRole('button', { name: 'Segna come fatto' }).click()
    await expect(lunchCard.getByText('Completato')).toBeVisible()
    await expect(lunchCard.getByRole('button', { name: 'Annulla fatto' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { name: /Giorno 1 di 30/ })).toBeVisible()
    const lunchAfter = page.locator('.pw-meal-card').filter({ hasText: 'Pranzo' })
    await expect(lunchAfter.getByText(/Sostituito/)).toBeVisible()
    await expect(lunchAfter.getByText('Completato')).toBeVisible()

    const stored = await readStorage(page)
    const program = stored?.program as {
      mealOverridesByDate: Record<string, Record<string, string>>
      mealsCompletedByDate: Record<string, Record<string, boolean>>
    }
    expect(program.mealOverridesByDate[todayIso()]?.lunch).toBeTruthy()
    expect(program.mealsCompletedByDate[todayIso()]?.lunch).toBe(true)
  })

  test('apre attività, registra sessione con fastidio e naviga progressi', async ({
    page,
  }) => {
    await openApp(page, programSeed())
    await expect(
      page.getByRole('heading', { name: 'Allenamento di oggi' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Registra sessione' }).click()
    await page.getByLabel('Esito').selectOption('interrupted')
    await page.getByLabel(/Fastidi/).fill('fastidio lombare lieve')
    await page.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText(/Sessione registrata: interrupted/)).toBeVisible()
    await expect(page.getByText(/Fastidio: fastidio lombare lieve/)).toBeVisible()

    await goToTab(page, 'Progressi')
    await page.getByRole('button', { name: 'Report' }).click()
    await expect(page.getByText(/Sessioni interrotte o saltate/)).toBeVisible()
    await expect(page.getByText(/Programma e costanza/)).toBeVisible()

    await page.reload()
    await goToTab(page, 'Oggi')
    await expect(page.getByText(/Sessione registrata: interrupted/)).toBeVisible()
  })

  test('naviga i giorni in Alimentazione e resta compatibile con dati V2', async ({
    page,
  }) => {
    const v2 = syntheticOnboardedState({ startDate: todayIso() })
    await openApp(page, v2)
    await goToTab(page, 'Alimentazione')
    await expect(page.getByRole('heading', { name: 'Alimentazione', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Giorno successivo' }).click()
    await expect(page.getByRole('heading', { name: /Giorno 2 di 30/ })).toBeVisible()
    await page.getByRole('button', { name: 'Ricetta' }).first().click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Ingredienti' }),
    ).toBeVisible()

    const stored = await readStorage(page)
    expect(stored?.program).toBeTruthy()
  })
})
