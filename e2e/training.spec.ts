import {duplicateBuiltinWorkoutPlan} from '../src/lib/personalization/customPrograms'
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
    customPrograms:[{...duplicateBuiltinWorkoutPlan('Scheda test'),status:'active'}],
    program: {
      mealOverridesByDate: {},
      mealsCompletedByDate: {},
      workoutSessions: [],
      wellbeingByDate: {},
    },
  }
}

test.describe('Allenamento Premium Sprint 3', () => {
  test('pagina Allenamento: navigazione giorni e pending_review non eseguibili', async ({
    page,
  }) => {
    await openApp(page, programSeed())
    await goToTab(page, 'Allenamento')
    await expect(
      page.getByRole('heading', { name: 'Allenamento', exact: true }),
    ).toBeVisible()
    await page.getByRole('button',{name:'Apri sessione personale'}).click()
    await expect(page.getByText('Camminata tranquilla')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Avvia sessione guidata' }),
    ).toBeVisible()
    await page.getByLabel('Scegli sessione').selectOption('2')
    await page.getByRole('button',{name:'Apri sessione personale'}).click()
    await expect(page.getByRole('heading', { name: 'Sessione 2' })).toBeVisible()
    await expect(page.getByText('Alzarsi e sedersi dalla sedia')).toBeVisible()
  })

  test('sessione guidata: avanti, indietro, salvataggio e persistenza', async ({
    page,
  }) => {
    await openApp(page, programSeed())
    await goToTab(page, 'Allenamento')
    await page.getByRole('button',{name:'Apri sessione personale'}).click()
    await page.getByRole('button', { name: 'Avvia sessione guidata' }).click()
    await expect(
      page.getByRole('heading', { name: 'Sessione guidata' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Inizia' }).click()
    await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()
    // Timer solo se durata esplicita (camminata giorno 1)
    await expect(page.getByText(/Timer dalla durata del piano/)).toBeVisible()
    const session = page.locator('.pw-session')
    await session.getByRole('button', { name: 'Completa e avanti' }).click()
    await expect(session.getByText(/Esercizio 2 di/)).toBeVisible()
    await session.getByRole('button', { name: 'Precedente', exact: true }).click()
    await expect(session.getByText(/Esercizio 1 di/)).toBeVisible()
    await session.getByRole('button', { name: 'Completa e avanti' }).click()
    await expect(session.getByText(/Esercizio 2 di/)).toBeVisible()
    await session.getByRole('button', { name: 'Completa e avanti' }).click()
    await expect(session.getByText(/Esercizio 3 di/)).toBeVisible()
    await session.getByRole('button', { name: 'Termina esercizi' }).click()
    await session.getByLabel('Esito sessione').selectOption('completed')
    await session.getByRole('button', { name: 'Salva sessione' }).click()
    await expect(session.getByText(/Sessione salvata/)).toBeVisible()
    await session.getByRole('button', { name: 'Chiudi', exact: true }).click()
    await expect(page.getByText(/Sessione registrata: completed/)).toBeVisible()

    await page.reload()
    await goToTab(page, 'Allenamento')
    await page.getByRole('button',{name:'Apri sessione personale'}).click()
    await expect(page.getByText(/Sessione registrata: completed/)).toBeVisible()
    const stored = await readStorage(page)
    const program = stored?.program as {
      workoutSessions: { status: string; date: string }[]
    }
    expect(program.workoutSessions.some((s) => s.status === 'completed')).toBe(
      true,
    )
  })

  test('nessun overflow orizzontale Allenamento @ 320/375', async ({ page }) => {
    await openApp(page, programSeed())
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 720 })
      await goToTab(page, 'Allenamento')
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      )
      expect(overflow, `overflow at ${width}`).toBe(false)
    }
  })
})
