import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  readStorage,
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

function programSeed() {
  const state = syntheticOnboardedState({ startDate: todayIso() })
  const profile = state.profile as Record<string, unknown>
  const health = profile.health as Record<string, unknown>
  health.clinicianClearedActivity = true
  health.allowedActivities = ['camminata', 'corpo libero']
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

test.describe('Sprint 3 — personalizzazione allenamento', () => {
  test('CRUD esercizio: draft → revisione → attiva + spiegazione stato', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())
    await goToTab(page, 'Allenamento')

    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(
      page.getByRole('heading', { name: 'Esercizi personali' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Nuovo esercizio' }).click()

    const dialog = page.getByRole('dialog', { name: 'Nuovo esercizio' })
    await dialog.getByLabel('Nome', { exact: true }).fill('Respiro al muro e2e')
    await dialog
      .getByLabel('Descrizione')
      .fill('Esercizio blando a corpo libero senza carichi.')
    await dialog.getByLabel('Posizione iniziale').fill('Seduti, schiena al muro')
    await dialog.getByLabel('Passo 1').fill('Siediti senza torcere il busto.')
    await dialog.getByRole('button', { name: 'Aggiungi passo' }).click()
    await dialog.getByLabel('Passo 2').fill('Respira lentamente senza salti.')
    await dialog.getByLabel('Durata (min)').fill('5')
    await dialog.getByLabel('Serie').fill('2')
    await dialog.getByLabel('Ripetizioni').fill('8')
    await dialog.getByLabel('Attrezzatura').fill('nessuna')
    await dialog
      .getByLabel('Nota sicurezza 1')
      .fill('Niente salti, carichi, torsioni, crunch o corsa.')
    await dialog.getByRole('button', { name: 'Aggiungi nota' }).click()
    await dialog
      .getByLabel('Nota sicurezza 2')
      .fill('Solo corpo libero; fermati al minimo fastidio.')
    await dialog.getByRole('button', { name: 'Salva' }).click()

    await expect(page.getByText('Respiro al muro e2e')).toBeVisible()
    await expect(
      page.locator('.pw-badge', { hasText: 'Bozza' }),
    ).toBeVisible()
    await expect(
      page.getByText(/completa i metadati di sicurezza/i).first(),
    ).toBeVisible()

    await page
      .getByRole('button', { name: 'Invia in revisione' })
      .first()
      .click()
    await expect(
      page.locator('.pw-badge', { hasText: 'In revisione' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Attiva' }).first().click()
    await expect(
      page.locator('.pw-badge', { hasText: 'Attivo' }),
    ).toBeVisible()
    await expect(
      page.getByText(/Eseguibile nella sessione guidata/).first(),
    ).toBeVisible()

    await page.reload()
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(page.getByText('Respiro al muro e2e')).toBeVisible()
    const stored = await readStorage(page)
    const lib = stored?.userExerciseLibrary as { name: string; status: string }[]
    expect(lib.some((e) => e.name === 'Respiro al muro e2e' && e.status === 'active')).toBe(
      true,
    )
  })

  test('duplica built-in, organizza giorno, attiva programma', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()

    await page.getByRole('button', { name: 'Duplica built-in' }).click()
    await expect(
      page.getByRole('dialog', { name: /Organizza:/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Chiudi' }).click()

    await expect(
      page.getByText('Il mio piano allenamento (copia)'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Attiva' }).click()
    await expect(page.getByText(/Programma attivato/)).toBeVisible()
    await expect(
      page.locator('.pw-badge', { hasText: 'Attivo' }),
    ).toBeVisible()

    await page.getByRole('tab', { name: 'Programma 30 giorni' }).click()
    await expect(
      page.getByText('Il mio piano allenamento (copia)').first(),
    ).toBeVisible()
    await expect(page.getByText('Camminata tranquilla')).toBeVisible()
  })

  for (const vp of VIEWPORTS) {
    test(`nessun overflow orizzontale Training @ ${vp.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(vp)
      await openApp(page, programSeed())
      await goToTab(page, 'Allenamento')
      for (const name of [
        'Programma 30 giorni',
        'Esercizi',
        'Programmi',
      ] as const) {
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
