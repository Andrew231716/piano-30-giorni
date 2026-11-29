import { expect, test, type Page } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

async function assertNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    scrollWidth,
    `scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`,
  ).toBeLessThanOrEqual(innerWidth + 1)
}

const VIEWPORTS = [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]

for (const vp of VIEWPORTS) {
  test(`Alimentazione senza overflow orizzontale @ ${vp.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(vp)
    await openApp(
      page,
      syntheticOnboardedState({
        startDate: todayIso(),
      }),
    )
    await goToTab(page, 'Alimentazione')

    await expect(
      page.getByRole('heading', { name: 'Alimentazione', exact: true }),
    ).toBeVisible()
    await expect(page.getByText(/30 giornate diverse/)).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Programma 30 giorni' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Target' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Weekend e dolci' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Spesa' })).toBeVisible()

    await expect(page.getByRole('heading', { name: /Giorno \d+ di 30/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Giorno precedente' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Giorno successivo' })).toBeVisible()

    const dayButtons = page.locator('.day-picker-grid .day-picker-cell')
    await expect(dayButtons).toHaveCount(30)
    await expect(dayButtons.first()).toBeVisible()
    await expect(dayButtons.nth(29)).toBeVisible()

    await assertNoHorizontalOverflow(page)

    await page.getByRole('button', { name: 'Giorno successivo' }).click()
    await expect(page.getByRole('heading', { name: /Giorno 2 di 30/ })).toBeVisible()
    await assertNoHorizontalOverflow(page)

    await page.getByRole('tab', { name: 'Target' }).click()
    await expect(page.getByRole('heading', { name: 'Target giornaliero stimato' })).toBeVisible()
    await assertNoHorizontalOverflow(page)
  })
}

test('Alimentazione layout desktop senza regressione overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
  await goToTab(page, 'Alimentazione')
  await expect(page.getByRole('heading', { name: 'Alimentazione', exact: true })).toBeVisible()
  await expect(page.locator('.day-picker-grid .day-picker-cell')).toHaveCount(30)
  await assertNoHorizontalOverflow(page)
})
