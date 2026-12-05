import { expect, test } from '@playwright/test'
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

test.describe('Sprint 5.2.3 — release readiness', () => {
  test('journal write failure: messaggio solo-in-memoria, no falso recupero', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()
    await page.getByRole('button', { name: 'Nuovo vuoto' }).click()
    await page.getByRole('dialog',{name:'Nuovo programma di allenamento'}).getByRole('button',{name:'Crea',exact:true}).click()
    const dialog = page.getByRole('dialog', { name: /Organizza:/ })
    await expect(dialog).toBeVisible()

    await page.evaluate(() => {
      const original = window.localStorage.setItem.bind(window.localStorage)
      window.localStorage.setItem = (key: string, value: string) => {
        if (key === 'piano30.programAutosaveJournal.v1') {
          const err = new Error('Quota exceeded')
          err.name = 'QuotaExceededError'
          throw err
        }
        return original(key, value)
      }
    })

    await dialog.getByLabel('Titolo giorno').fill('Solo memoria e2e')
    await expect(
      dialog.getByText(/Modifica solo in memoria/i),
    ).toBeVisible({ timeout: 5000 })
    await expect(dialog.getByText(/recuperate modifiche/i)).toHaveCount(0)

    const journalRaw = await page.evaluate(() =>
      window.localStorage.getItem('piano30.programAutosaveJournal.v1'),
    )
    expect(journalRaw).toBeNull()
  })

  test('dirty-close ricetta + viewport 320 senza overflow Programmi', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await openApp(page, programSeed())
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const dialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await dialog.getByRole('textbox', { name: 'Nome' }).first().fill('QA 320')
    await dialog.getByRole('button', { name: 'Chiudi' }).first().click()
    const confirm = page.getByRole('dialog', { name: 'Modifiche non salvate' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Continua a modificare' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Chiudi' }).first().click()
    await page
      .getByRole('dialog', { name: 'Modifiche non salvate' })
      .getByRole('button', { name: 'Scarta modifiche' })
      .click()
    await expect(dialog).toHaveCount(0)

    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()
    const overflow = await page.evaluate(() => {
      const el = document.scrollingElement
      return el ? el.scrollWidth > el.clientWidth + 1 : false
    })
    expect(overflow).toBe(false)
  })
})
