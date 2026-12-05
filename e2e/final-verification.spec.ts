import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  goToTab,
  openApp,
  readStorage,
  syntheticOnboardedState,
  todayIso,
} from './helpers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixtures = path.join(__dirname, 'fixtures')

const TS = '2026-12-01T09:00:00.000Z'
const ALL = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
] as const

function richPersonalizationSeed() {
  const start = todayIso()
  const base = syntheticOnboardedState({ startDate: start })
  const profile = base.profile as Record<string, unknown>
  const health = profile.health as Record<string, unknown>
  health.clinicianClearedActivity = true
  health.allowedActivities = ['camminata', 'corpo libero']
  profile.schemaVersion = 4

  const foodA = {
    id: 'user-food-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Petto e2e A',
    category: 'protein',
    caloriesPer100g: 110,
    proteinPer100g: 23,
    carbsPer100g: 0,
    fatPer100g: 1.2,
    createdAt: TS,
    updatedAt: TS,
  }
  const foodB = {
    id: 'user-food-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'Yogurt e2e B',
    category: 'dairy',
    caloriesPer100g: 60,
    proteinPer100g: 10,
    carbsPer100g: 4,
    fatPer100g: 1,
    createdAt: TS,
    updatedAt: TS,
  }
  const recipeActive = {
    id: 'user-recipe-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Bowl e2e attiva',
    description: 'ricetta e2e',
    ingredients: [
      { name: 'Petto e2e A', amount: '100 g', foodItemId: foodA.id },
    ],
    servings: 1,
    steps: ['Cuoci'],
    prepMinutes: 10,
    macros: { kcal: 110, proteinG: 23, carbsG: 0, fatG: 1.2 },
    category: 'pranzo',
    status: 'active',
    createdAt: TS,
    updatedAt: TS,
  }
  const recipeDraft = {
    id: 'user-recipe-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'Bowl e2e bozza',
    description: 'bozza',
    ingredients: [
      { name: 'Yogurt e2e B', amount: '150 g', foodItemId: foodB.id },
    ],
    servings: 1,
    steps: ['Mescola'],
    prepMinutes: 5,
    macros: { kcal: 90, proteinG: 15, carbsG: 6, fatG: 1.5 },
    category: 'spuntino',
    status: 'draft',
    createdAt: TS,
    updatedAt: TS,
  }
  const exActive = {
    id: 'user-ex-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Respiro e2e active',
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: [
      'Siediti con la schiena al muro senza torcere.',
      'Respira lentamente senza salti né corsa.',
    ],
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL],
    safetyNotes: [
      'Niente salti, carichi, torsioni, crunch o corsa.',
      'Solo corpo libero; fermati al minimo fastidio.',
    ],
    status: 'active',
    category: 'respirazione',
    createdAt: TS,
    updatedAt: TS,
  }
  const exDraft = {
    id: 'user-ex-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'Respiro e2e draft',
    description: 'Esercizio blando a corpo libero senza carichi.',
    instructions: ['Respira senza salti.'],
    equipment: 'nessuna',
    difficulty: 'facile',
    constraintsRespected: [...ALL],
    safetyNotes: ['Niente salti né carichi.'],
    status: 'draft',
    category: 'respirazione',
    createdAt: TS,
    updatedAt: TS,
  }

  // Built-in workout duplicate as active program (pre-validated structure).
  const trainingDays = Array.from({ length: 30 }, (_, i) => ({
    dayNumber: i + 1,
    kind: i % 7 === 6 ? 'recovery' : 'activity',
    title: `Giorno ${i + 1} custom`,
    durationMinutes: 20,
    focus: 'verifica',
    cooldownNote: 'Recupera con calma.',
    blocks: [
      {
        exercise: { source: 'builtin', id: 'walk-easy' },
        durationMinutes: 10,
      },
    ],
  }))

  const activeProgram = {
    id: 'user-prog-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Piano e2e attivo',
    description: 'copia verifica',
    type: 'training',
    status: 'active',
    durationDays: 30,
    nutritionDays: [],
    trainingDays,
    source: { kind: 'builtin-workout-plan', id: 'WORKOUT_PLAN_30' },
    createdAt: TS,
    updatedAt: TS,
  }
  const draftProgram = {
    id: 'user-prog-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'Piano e2e draft',
    description: '',
    type: 'training',
    status: 'draft',
    durationDays: 30,
    nutritionDays: [],
    trainingDays: [],
    source: { kind: 'blank' },
    createdAt: TS,
    updatedAt: TS,
  }

  const day2 = (() => {
    const d = new Date(`${start}T12:00:00`)
    d.setDate(d.getDate() + 1)
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d)
  })()

  return {
    ...base,
    profile,
    userFoodLibrary: [foodA, foodB],
    userRecipeLibrary: [recipeActive, recipeDraft],
    userExerciseLibrary: [exActive, exDraft],
    customPrograms: [activeProgram, draftProgram],
    program: {
      mealOverridesByDate: {
        [start]: { lunch: recipeActive.id },
      },
      mealsCompletedByDate: {
        [start]: { lunch: true },
      },
      workoutSessions: [
        {
          id: 'ws-e2e-done',
          date: start,
          dayNumber: 1,
          status: 'completed',
          completedAt: TS,
          discomfort: 'nessuno',
          notes: 'sessione storica e2e',
        },
        {
          id: 'ws-e2e-stop',
          date: day2,
          dayNumber: 2,
          status: 'interrupted',
          completedAt: TS,
          notes: 'interrotta e2e',
        },
      ],
      wellbeingByDate: {},
    },
  }
}

test.describe('Sprint 3.2 — verifica finale pre-merge', () => {
  test('Backup V4: esportazione e ripristino librerie personali', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, richPersonalizationSeed())

    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await expect(page.getByText('Bowl e2e attiva')).toBeVisible()

    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(page.getByText('Respiro e2e active')).toBeVisible()
    await expect(page.locator('.pw-badge', { hasText: 'Bozza' })).toBeVisible()

    await goToTab(page, 'Profilo')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Esporta JSON' }).click()
    const download = await downloadPromise
    const exportPath = path.join(fixtures, '_tmp-v4-final.json')
    await download.saveAs(exportPath)

    const exported = JSON.parse(readFileSync(exportPath, 'utf8')) as {
      userFoodLibrary: unknown[]
      userRecipeLibrary: unknown[]
      userExerciseLibrary: { name: string; status: string }[]
      customPrograms: unknown[]
      profile: { schemaVersion: number }
      program: { workoutSessions: { notes?: string }[] }
    }
    expect(exported.profile.schemaVersion).toBe(4)
    expect(exported.userFoodLibrary).toHaveLength(2)
    expect(exported.userRecipeLibrary).toHaveLength(2)
    expect(exported.userExerciseLibrary).toHaveLength(2)
    expect(exported.customPrograms).toHaveLength(2)
    expect(
      exported.userExerciseLibrary.find((e) => e.name === 'Respiro e2e draft')
        ?.status,
    ).toBe('draft')

    // Re-seed minimal onboarded then import file (sostituzione atomica).
    await openApp(page, syntheticOnboardedState({ startDate: todayIso() }))
    await goToTab(page, 'Profilo')
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Importa backup' }).click()
    await page.getByLabel('File di backup JSON').setInputFiles(exportPath)
    await expect(
      page.getByText('Backup importato correttamente.'),
    ).toBeVisible()

    const stored = await readStorage(page)
    expect(stored?.userFoodLibrary).toHaveLength(2)
    expect(stored?.userRecipeLibrary).toHaveLength(2)
    expect(stored?.userExerciseLibrary).toHaveLength(2)
    expect(stored?.customPrograms).toHaveLength(2)
    const exercises = stored?.userExerciseLibrary as {
      name: string
      status: string
    }[]
    expect(
      exercises.find((e) => e.name === 'Respiro e2e draft')?.status,
    ).toBe('draft')
    expect(
      exercises.find((e) => e.name === 'Respiro e2e active')?.status,
    ).toBe('active')
    const program = stored?.program as
      | { workoutSessions: { notes?: string }[] }
      | undefined
    expect(
      program?.workoutSessions.some((s) => s.notes === 'sessione storica e2e'),
    ).toBe(true)

    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await expect(page.getByText('Bowl e2e attiva')).toBeVisible()

    // Import fallito non altera
    await goToTab(page, 'Profilo')
    const before = await readStorage(page)
    const beforeFoods = (before?.userFoodLibrary as unknown[] | undefined) ?? []
    await page.getByRole('button', { name: 'Importa backup' }).click()
    await page
      .getByLabel('File di backup JSON')
      .setInputFiles(path.join(fixtures, 'invalid-backup.json'))
    await expect(page.getByText(/non sono stati modificati/)).toBeVisible()
    const afterBad = await readStorage(page)
    expect((afterBad?.userFoodLibrary as unknown[] | undefined)?.length).toBe(
      beforeFoods.length,
    )
  })

  test('Archiviazione: blocco riferimenti ricetta/esercizio e stati non eseguibili', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, richPersonalizationSeed())

    await goToTab(page, 'Alimentazione')
    await page.getByRole('tab', { name: 'Ricette' }).click()
    await page.getByRole('button', { name: 'Archivia' }).first().click()
    await expect(
      page.getByText(/Impossibile archiviare|referenziata/i),
    ).toBeVisible()
    await expect(page.getByText('Bowl e2e attiva')).toBeVisible()

    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Programmi' }).click()
    // Collega esercizio draft non deve risultare active in sessione: resta bozza in libreria.
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(
      page.getByText(/completa i metadati di sicurezza|Bozza/i).first(),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Attiva' })).toHaveCount(0)

    // Archivia esercizio non referenziato (draft)
    const draftRow = page.locator('.pw-library-card', {
      hasText: 'Respiro e2e draft',
    })
    await draftRow.getByRole('button', { name: 'Archivia' }).click()
    await expect(
      page.locator('.pw-badge', { hasText: 'Archiviato' }),
    ).toBeVisible()

    await page.reload()
    await goToTab(page, 'Allenamento')
    await page.getByRole('tab', { name: 'Esercizi' }).click()
    await expect(page.getByText('Respiro e2e draft')).toBeVisible()
    await expect(
      page.locator('.pw-badge', { hasText: 'Archiviato' }),
    ).toBeVisible()
  })

  test('Storico: sessione precedente invariata dopo cambio programma', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    // Seed without active custom program: builtin + historical session
    const start = todayIso()
    const seed = syntheticOnboardedState({ startDate: start })
    const profile = seed.profile as Record<string, unknown>
    const health = profile.health as Record<string, unknown>
    health.clinicianClearedActivity = true
    health.allowedActivities = ['camminata']
    profile.schemaVersion = 4
    const state = {
      ...seed,
      profile,
      userFoodLibrary: [],
      userRecipeLibrary: [],
      userExerciseLibrary: [],
      customPrograms: [],
      program: {
        mealOverridesByDate: {},
        mealsCompletedByDate: {},
        workoutSessions: [
          {
            id: 'ws-hist',
            date: start,
            dayNumber: 1,
            status: 'completed',
            completedAt: TS,
            discomfort: 'lieve storico',
            notes: 'sotto built-in',
          },
        ],
        wellbeingByDate: {},
      },
    }
    await openApp(page, state)

    await goToTab(page, 'Allenamento')
    await expect(page.getByText(/Sessione registrata: completed/)).toBeVisible()
    await expect(page.getByText(/lieve storico/)).toBeVisible()
    await expect(
      page.getByText(/non riscrive lo storico/i),
    ).toBeVisible()

    await page.getByRole('tab', { name: 'Programmi' }).click()
    await page.getByRole('button', { name: 'Duplica built-in' }).click()
    await page.getByRole('button', { name: 'Chiudi' }).click()
    await page.getByRole('button', { name: 'Attiva' }).click()
    await expect(page.getByText(/Programma attivato/)).toBeVisible()

    await page.getByRole('tab', { name: 'Programma 30 giorni' }).click()
    await expect(page.getByText(/Sessione registrata: completed/)).toBeVisible()
    await expect(page.getByText(/lieve storico/)).toBeVisible()
    await expect(page.getByText(/sotto built-in/)).toBeVisible()
    await expect(
      page.getByText(/non riscrive lo storico/i),
    ).toBeVisible()

    const stored = await readStorage(page)
    const sessions =
      (
        stored?.program as
          | {
              workoutSessions: {
                status: string
                discomfort?: string
                notes?: string
              }[]
            }
          | undefined
      )?.workoutSessions ?? []
    expect(sessions).toHaveLength(1)
    expect(sessions[0]?.status).toBe('completed')
    expect(sessions[0]?.discomfort).toBe('lieve storico')
    expect(sessions[0]?.notes).toBe('sotto built-in')

    await goToTab(page, 'Progressi')
    await page.getByRole('button', { name: 'Report' }).click()
    await expect(
      page.getByText(/non viene riscritto quando cambi programma/i),
    ).toBeVisible()
    await expect(
      page.getByText(/Sessioni attività completate:\s*1/),
    ).toBeVisible()
  })
})
