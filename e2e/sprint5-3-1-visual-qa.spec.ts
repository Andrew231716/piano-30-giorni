import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const OUT = join(process.cwd(), 'docs/sprint5-3-1-qa')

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

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    const el = document.scrollingElement
    return el ? el.scrollWidth > el.clientWidth + 1 : false
  })
  expect(overflow).toBe(false)
}

test.describe('Sprint 5.3.1 — visual QA (Playwright screenshots)', () => {
  for (const vp of [
    { width: 320, height: 640, name: '320' },
    { width: 390, height: 844, name: '390' },
    { width: 1280, height: 800, name: '1280' },
  ] as const) {
    test(`surfaces @ ${vp.name}`, async ({ page }) => {
      mkdirSync(OUT, { recursive: true })
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await openApp(page, programSeed())

      await goToTab(page, 'Alimentazione')
      await page.getByRole('tab', { name: 'Alimenti' }).click()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({
        path: join(OUT, `alimenti-${vp.name}.png`),
        fullPage: true,
      })

      await page.getByRole('tab', { name: 'Ricette' }).click()
      await page.getByRole('button', { name: 'Nuova ricetta' }).click()
      const recipe = page.getByRole('dialog', { name: 'Nuova ricetta' })
      await expect(recipe).toBeVisible()
      await recipe.getByRole('textbox', { name: 'Nome' }).first().fill('QA 5.3.1')
      await page.screenshot({
        path: join(OUT, `ricetta-editor-${vp.name}.png`),
        fullPage: true,
      })
      await recipe.getByRole('button', { name: 'Chiudi' }).first().click()
      const confirm = page.getByRole('dialog', { name: 'Modifiche non salvate' })
      await expect(confirm).toBeVisible()
      await page.screenshot({
        path: join(OUT, `dirty-close-${vp.name}.png`),
        fullPage: true,
      })
      await confirm.getByRole('button', { name: 'Scarta modifiche' }).click()

      await goToTab(page, 'Allenamento')
      await page.getByRole('tab', { name: 'Esercizi' }).click()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({
        path: join(OUT, `esercizi-${vp.name}.png`),
        fullPage: true,
      })

      await page.getByRole('tab', { name: 'Programmi' }).click()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({
        path: join(OUT, `programmi-${vp.name}.png`),
        fullPage: true,
      })
    })
  }
})
