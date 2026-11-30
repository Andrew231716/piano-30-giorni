import { expect, test } from '@playwright/test'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

test('Alimentazione: pattern ARIA tabs e tastiera', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
  await goToTab(page, 'Alimentazione')

  const tablist = page.getByRole('tablist', { name: 'Sezioni alimentazione' })
  await expect(tablist).toHaveAttribute('aria-orientation', 'horizontal')

  const programma = page.getByRole('tab', { name: 'Programma 30 giorni' })
  const alimenti = page.getByRole('tab', { name: 'Alimenti' })
  const ricette = page.getByRole('tab', { name: 'Ricette' })
  const target = page.getByRole('tab', { name: 'Target' })
  const weekend = page.getByRole('tab', { name: 'Weekend e dolci' })
  const spesa = page.getByRole('tab', { name: 'Spesa' })

  await expect(programma).toHaveAttribute('aria-selected', 'true')
  await expect(programma).toHaveAttribute('tabindex', '0')
  await expect(alimenti).toHaveAttribute('tabindex', '-1')
  await expect(ricette).toHaveAttribute('tabindex', '-1')
  await expect(target).toHaveAttribute('tabindex', '-1')
  await expect(weekend).toHaveAttribute('tabindex', '-1')
  await expect(spesa).toHaveAttribute('tabindex', '-1')

  await expect(programma).toHaveAttribute('aria-controls', 'nutrition-panel-programma')
  const panel = page.getByRole('tabpanel')
  await expect(panel).toHaveAttribute('id', 'nutrition-panel-programma')
  await expect(panel).toHaveAttribute('aria-labelledby', 'nutrition-tab-programma')
  await expect(page.getByRole('heading', { name: /Giorno \d+ di 30/ })).toBeVisible()

  await programma.focus()
  await page.keyboard.press('ArrowRight')
  await expect(alimenti).toHaveAttribute('aria-selected', 'true')
  await expect(alimenti).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Alimenti personali' })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toHaveAttribute(
    'aria-labelledby',
    'nutrition-tab-alimenti',
  )

  await page.keyboard.press('ArrowLeft')
  await expect(programma).toHaveAttribute('aria-selected', 'true')
  await expect(programma).toBeFocused()

  await page.keyboard.press('End')
  await expect(spesa).toHaveAttribute('aria-selected', 'true')
  await expect(spesa).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Lista della spesa' })).toBeVisible()

  await page.keyboard.press('Home')
  await expect(programma).toHaveAttribute('aria-selected', 'true')
  await expect(programma).toBeFocused()

  // Circolare
  await page.keyboard.press('ArrowLeft')
  await expect(spesa).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(programma).toHaveAttribute('aria-selected', 'true')

  // Click
  await weekend.click()
  await expect(weekend).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Weekend e dolci' })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toHaveAttribute(
    'id',
    'nutrition-panel-weekend',
  )
})
