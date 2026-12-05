import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  goToTab,
  openApp,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const OUT = join(process.cwd(), 'docs/sprint5-qa/after')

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

test.describe('Sprint 5 visual QA screenshots', () => {
  test('capture library surfaces @ 390', async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, programSeed())

    // --- Food empty ---
    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Alimenti' }).click()
    await page.screenshot({
      path: join(OUT, '01-food-library-empty.png'),
      fullPage: true,
    })

    await page.getByRole('button', { name: 'Nuovo alimento' }).click()
    const foodDialog = page.getByRole('dialog', { name: 'Nuovo alimento' })
    await foodDialog.getByLabel('Nome', { exact: true }).fill('Yogurt greco QA')
    await foodDialog.getByLabel('Categoria').selectOption('dairy')
    await foodDialog.getByLabel('Calorie / 100 g').fill('97')
    await foodDialog.getByLabel('Proteine g / 100 g').fill('9')
    await foodDialog.getByLabel('Carboidrati g / 100 g').fill('3.6')
    await foodDialog.getByLabel('Grassi g / 100 g').fill('5')
    await page.screenshot({
      path: join(OUT, '02-food-editor.png'),
      fullPage: true,
    })
    await foodDialog.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText('Yogurt greco QA')).toBeVisible()
    await page.screenshot({
      path: join(OUT, '03-food-library-with-item.png'),
      fullPage: true,
    })

    // --- Recipe ---
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.screenshot({
      path: join(OUT, '04-recipe-library-empty.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Nuova ricetta' }).click()
    const recipeDialog = page.getByRole('dialog', { name: 'Nuova ricetta' })
    await recipeDialog.getByRole('textbox', { name: 'Nome' }).first().fill('Bowl yogurt QA')
    await recipeDialog.getByLabel('Descrizione').fill('Snack demo Sprint 5')
    await recipeDialog.getByLabel('Categoria').fill('spuntino')
    await page.screenshot({
      path: join(OUT, '05a-recipe-editor-info.png'),
      fullPage: true,
    })
    await recipeDialog.getByRole('button', { name: 'Continua: Ingredienti' }).click()
    const firstIng = recipeDialog.locator('.pw-ingredient-row').first()
    await firstIng.getByLabel('Nome').fill('Yogurt greco QA')
    await firstIng.getByLabel('Quantità').fill('150 g')
    await firstIng
      .getByLabel('Alimento collegato')
      .selectOption({ label: 'Yogurt greco QA' })
    await page.screenshot({
      path: join(OUT, '05b-recipe-editor-ingredients.png'),
      fullPage: true,
    })
    await recipeDialog.getByRole('button', { name: 'Continua: Preparazione' }).click()
    await recipeDialog.getByLabel('Passo 1').fill('Mescola e servi.')
    await page.screenshot({
      path: join(OUT, '05c-recipe-editor-steps.png'),
      fullPage: true,
    })
    await recipeDialog.getByRole('button', { name: 'Vai a pubblicazione' }).click()
    const publish = recipeDialog.getByRole('button', {
      name: 'Conferma pubblicazione',
    })
    await publish.scrollIntoViewIfNeeded()
    await publish.click({ force: true })
    await expect(page.getByText('Bowl yogurt QA')).toBeVisible({ timeout: 15_000 })
    await page.screenshot({
      path: join(OUT, '06-recipe-library-with-item.png'),
      fullPage: true,
    })

    // --- Exercise ---
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await page.screenshot({
      path: join(OUT, '07-exercise-library-empty.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Nuovo esercizio' }).click()
    const exDialog = page.getByRole('dialog', { name: 'Nuovo esercizio' })
    await exDialog.getByLabel('Nome', { exact: true }).fill('Respiro seduto QA')
    await exDialog
      .getByLabel('Descrizione')
      .fill('Esercizio blando a corpo libero senza carichi.')
    await exDialog.getByLabel('Posizione iniziale').fill('Seduti')
    await exDialog.getByLabel('Passo 1').fill('Siediti senza torcere il busto.')
    await page.screenshot({
      path: join(OUT, '08-exercise-editor.png'),
      fullPage: true,
    })
    await exDialog.getByRole('button', { name: 'Salva' }).click()
    await expect(page.getByText('Respiro seduto QA')).toBeVisible()
    await page.screenshot({
      path: join(OUT, '09-exercise-library-draft.png'),
      fullPage: true,
    })

    // --- Programs ---
    await page.getByRole('tab', { name: 'Programmi' }).click()
    await page.screenshot({
      path: join(OUT, '10-program-empty.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Nuovo vuoto' }).click()
    await page.getByRole('dialog',{name:'Nuovo programma di allenamento'}).getByRole('button',{name:'Crea',exact:true}).click()
    await expect(page.getByRole('dialog', { name: /Organizza:/ })).toBeVisible()
    await page.screenshot({
      path: join(OUT, '11-program-editor.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: 'Chiudi' }).click()
    await page.screenshot({
      path: join(OUT, '12-program-library.png'),
      fullPage: true,
    })
  })
})
