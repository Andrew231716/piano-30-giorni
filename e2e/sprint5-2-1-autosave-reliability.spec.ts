import { expect, test, type Page } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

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

async function setAutosaveFail(
  page: Page,
  cfg: { day?: boolean | number; rename?: boolean | number; message?: string },
) {
  await page.evaluate((c) => {
    window.__piano30AutosaveFail = c
  }, cfg)
}

async function clearAutosaveFail(page: Page) {
  await page.evaluate(() => {
    delete window.__piano30AutosaveFail
  })
}

async function flushProgramAutosaveFromPage(page: Page) {
  return page.evaluate(() => {
    const fn = window.__piano30FlushProgramAutosave
    if (!fn) {
      return {
        ok: false,
        errors: ['flush hook assente'],
        hadPending: false,
        hasUnresolved: true,
      }
    }
    return fn()
  })
}

async function openProgramEditor(page: Page) {
  await goToTab(page, 'Allenamento')
  await page.getByRole('tab', { name: 'Programmi' }).click()
  await page.getByRole('button', { name: 'Nuovo vuoto' }).click()
    await page.getByRole('dialog',{name:'Nuovo programma di allenamento'}).getByRole('button',{name:'Crea',exact:true}).click()
  const dialog = page.getByRole('dialog', { name: /Organizza:/ })
  await expect(dialog).toBeVisible()
  await expect
    .poll(async () =>
      page.evaluate(
        () => typeof window.__piano30FlushProgramAutosave === 'function',
      ),
    )
    .toBe(true)
  return dialog
}

test.describe('Sprint 5.2.1 — autosave reliability', () => {
  test('fallimento salvataggio giorno blocca tab; retry consente navigazione', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())
    const dialog = await openProgramEditor(page)

    await setAutosaveFail(page, {
      day: true,
      message: 'Salvataggio giorno fallito (e2e)',
    })

    await dialog.getByLabel('Titolo giorno').fill('Giorno e2e bloccato')
    // Attende il debounce autosave (timer) oltre al flush esplicito.
    await expect(
      dialog.getByText('Salvataggio giorno fallito (e2e)'),
    ).toBeVisible({ timeout: 5000 })
    await expect(
      dialog.getByRole('button', { name: 'Riprova salvataggio' }),
    ).toBeVisible()

    const blockedNav = await flushProgramAutosaveFromPage(page)
    expect(blockedNav.ok).toBe(false)
    expect(blockedNav.hasUnresolved).toBe(true)

    // Tentativo UI: tab resta su Programmi (force: modal copre i tab).
    await page.getByRole('tab', { name: 'Esercizi' }).click({ force: true })
    await expect(page.getByRole('tab', { name: 'Programmi' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    // Secondo tentativo ancora fallito
    await dialog.getByRole('button', { name: 'Riprova salvataggio' }).click()
    await expect(
      dialog.getByText('Salvataggio giorno fallito (e2e)'),
    ).toBeVisible()
    const stillBlocked = await flushProgramAutosaveFromPage(page)
    expect(stillBlocked.ok).toBe(false)

    // Sblocca e riprova
    await clearAutosaveFail(page)
    await dialog.getByRole('button', { name: 'Riprova salvataggio' }).click()
    await expect
      .poll(async () => (await flushProgramAutosaveFromPage(page)).ok)
      .toBe(true)
    await expect(
      dialog.getByRole('button', { name: 'Riprova salvataggio' }),
    ).toHaveCount(0)

    // Chiudi editor (salvataggio già ok) poi cambia tab.
    await dialog.getByRole('button', { name: 'Chiudi' }).click()
    await expect(dialog).toHaveCount(0)
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(page.getByRole('tab', { name: 'Esercizi' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('fallimento rinomina blocca navigazione layout finché retry ok', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())
    const dialog = await openProgramEditor(page)

    await setAutosaveFail(page, {
      rename: true,
      message: 'Rinomina fallita (e2e)',
    })

    await dialog.getByLabel('Nome programma').fill('Nome bloccato e2e')
    await expect(dialog.getByText('Rinomina fallita (e2e)')).toBeVisible({
      timeout: 5000,
    })

    const blocked = await flushProgramAutosaveFromPage(page)
    expect(blocked.ok).toBe(false)
    expect(blocked.hasUnresolved).toBe(true)

    // Navigazione principale bloccata (force: modal su bottom-nav).
    await page
      .locator('.bottom-nav')
      .getByRole('button', { name: 'Alimentazione' })
      .click({ force: true })
    await expect(
      page.getByRole('heading', { name: 'Allenamento', exact: true }),
    ).toBeVisible()
    await expect(dialog.getByText('Rinomina fallita (e2e)')).toBeVisible()

    await clearAutosaveFail(page)
    await dialog.getByRole('button', { name: 'Riprova salvataggio' }).click()
    await expect
      .poll(async () => (await flushProgramAutosaveFromPage(page)).ok)
      .toBe(true)
    await expect(
      dialog.getByRole('button', { name: 'Riprova salvataggio' }),
    ).toHaveCount(0)

    await dialog.getByRole('button', { name: 'Chiudi' }).click()
    await expect(dialog).toHaveCount(0)

    await page
      .locator('.bottom-nav')
      .getByRole('button', { name: 'Alimentazione' })
      .click()
    await expect(
      page.locator('.pw-section-header__title', { hasText: 'Alimentazione' }),
    ).toBeVisible({ timeout: 5000 })
  })
})

