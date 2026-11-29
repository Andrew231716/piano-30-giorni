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
    await expect(page.getByRole('heading', { name: 'Alimentazione del giorno' })).toBeVisible()
    await page.getByRole('button', { name: 'Ricetta' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog').getByText('Ingredienti')).toBeVisible()
    await expect(page.getByRole('dialog').getByText('Procedimento')).toBeVisible()
  })

  test('sostituisce un pasto, completa pasti e persiste dopo refresh', async ({
    page,
  }) => {
    await openApp(page, programSeed())
    const lunchCard = page.locator('li.metric').filter({ hasText: 'Pranzo' })
    await lunchCard.getByRole('button', { name: 'Sostituisci' }).click()
    await expect(page.getByRole('dialog', { name: 'Sostituisci pasto' })).toBeVisible()
    await page.getByRole('dialog', { name: 'Sostituisci pasto' }).locator('button.btn-secondary').first().click()
    await expect(lunchCard.getByText(/sostituito/)).toBeVisible()
    await lunchCard.getByLabel('Fatto').check()
    await expect(lunchCard.getByLabel('Fatto')).toBeChecked()

    await page.reload()
    await expect(page.getByRole('heading', { name: /Giorno 1 di 30/ })).toBeVisible()
    const lunchAfter = page.locator('li.metric').filter({ hasText: 'Pranzo' })
    await expect(lunchAfter.getByText(/sostituito/)).toBeVisible()
    await expect(lunchAfter.getByLabel('Fatto')).toBeChecked()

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
    await expect(page.getByRole('heading', { name: 'Attività fisica' })).toBeVisible()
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
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Ingredienti' })).toBeVisible()

    const stored = await readStorage(page)
    expect(stored?.program).toBeTruthy()
  })
})
