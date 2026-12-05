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
    window.sessionStorage.setItem(
      '__piano30_autosave_fail__',
      JSON.stringify(c),
    )
  }, cfg)
}

async function clearAutosaveFail(page: Page) {
  await page.evaluate(() => {
    delete window.__piano30AutosaveFail
    window.sessionStorage.removeItem('__piano30_autosave_fail__')
  })
}

async function installFailPersistence(page: Page) {
  await page.addInitScript(() => {
    try {
      const raw = window.sessionStorage.getItem('__piano30_autosave_fail__')
      if (raw) {
        window.__piano30AutosaveFail = JSON.parse(raw)
      }
    } catch {
      // ignore
    }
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

async function journalHasTitle(page: Page, title: string) {
  return page.evaluate((t) => {
    const raw = window.localStorage.getItem('piano30.programAutosaveJournal.v1')
    return Boolean(raw && raw.includes(t))
  }, title)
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

test.describe('Sprint 5.2.2 — crash recovery journal', () => {
  test('giorno: fail → reload → recovery → retry ok', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await installFailPersistence(page)
    await openApp(page, programSeed())
    const dialog = await openProgramEditor(page)

    await setAutosaveFail(page, {
      day: true,
      message: 'Crash recovery day fail (e2e)',
    })
    await dialog.getByLabel('Titolo giorno').fill('Titolo recuperabile e2e')
    await expect(
      dialog.getByText('Crash recovery day fail (e2e)'),
    ).toBeVisible({ timeout: 5000 })
    expect((await flushProgramAutosaveFromPage(page)).ok).toBe(false)
    await expect
      .poll(async () => journalHasTitle(page, 'Titolo recuperabile e2e'))
      .toBe(true)

    await page.reload()
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()

    const recovered = page.getByRole('dialog', { name: /Organizza:/ })
    await expect(recovered).toBeVisible({ timeout: 5000 })
    await expect(
      recovered.getByText(/recuperate modifiche al programma/i),
    ).toBeVisible()
    await expect(recovered.getByLabel('Titolo giorno')).toHaveValue(
      'Titolo recuperabile e2e',
    )
    await expect(
      recovered.getByRole('button', { name: 'Riprova salvataggio' }),
    ).toBeVisible()

    await clearAutosaveFail(page)
    await recovered.getByRole('button', { name: 'Riprova salvataggio' }).click()
    await expect
      .poll(async () => (await flushProgramAutosaveFromPage(page)).ok)
      .toBe(true)
    await expect
      .poll(async () => journalHasTitle(page, 'Titolo recuperabile e2e'))
      .toBe(false)

    await recovered.getByRole('button', { name: 'Chiudi' }).click()
    await expect(recovered).toHaveCount(0)
    await page.getByRole('button', { name: 'Organizza' }).first().click()
    const again = page.getByRole('dialog', { name: /Organizza:/ })
    await expect(again.getByLabel('Titolo giorno')).toHaveValue(
      'Titolo recuperabile e2e',
    )
  })

  test('rinomina: fail → reload → recovery → retry ok', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await installFailPersistence(page)
    await openApp(page, programSeed())
    const dialog = await openProgramEditor(page)

    await setAutosaveFail(page, {
      rename: true,
      message: 'Crash recovery rename fail (e2e)',
    })
    await dialog.getByLabel('Nome programma').fill('Nome recuperabile e2e')
    await expect(
      dialog.getByText('Crash recovery rename fail (e2e)'),
    ).toBeVisible({ timeout: 5000 })
    expect((await flushProgramAutosaveFromPage(page)).ok).toBe(false)
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = window.localStorage.getItem(
            'piano30.programAutosaveJournal.v1',
          )
          return Boolean(raw && raw.includes('Nome recuperabile e2e'))
        }),
      )
      .toBe(true)

    await page.reload()
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()

    const recovered = page.getByRole('dialog', { name: /Organizza:/ })
    await expect(recovered).toBeVisible({ timeout: 5000 })
    await expect(
      recovered.getByText(/recuperate modifiche al programma/i),
    ).toBeVisible()
    await expect(recovered.getByLabel('Nome programma')).toHaveValue(
      'Nome recuperabile e2e',
    )

    await clearAutosaveFail(page)
    await recovered.getByRole('button', { name: 'Riprova salvataggio' }).click()
    await expect
      .poll(async () => (await flushProgramAutosaveFromPage(page)).ok)
      .toBe(true)

    await recovered.getByRole('button', { name: 'Chiudi' }).click()
    await expect(
      page.getByRole('heading', { name: 'Nome recuperabile e2e' }),
    ).toBeVisible()
  })
})
