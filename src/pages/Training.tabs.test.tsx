import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppStateProvider } from '../context/AppStateContext'
import { STORAGE_KEY } from '../types'
import { Training } from './Training'

afterEach(() => cleanup())

function seedCleared() {
  const raw = {
    profile: {
      schemaVersion: 4,
      onboarded: true,
      age: 30,
      sexForFormula: 'unspecified',
      heightCm: 175,
      startWeightKg: 80,
      goalWeightKg: 75,
      startDate: '2026-11-30',
      calorieTargetKcal: 1900,
      proteinTargetG: 120,
      carbsTargetG: 200,
      fatTargetG: 60,
      lunchRoutine: 'home',
      weekendMealsOut: 1,
      sweetsPreference: false,
      health: {
        lumbarDiscHernia: false,
        radiatingLegPain: false,
        previousInguinalHerniaRepair: false,
        clinicianClearedActivity: true,
        allowedActivities: ['camminata'],
        restrictedMovements: [],
      },
    },
    weightEntries: [],
    waistEntries: [],
    dailyLogs: [],
    cycleArchives: [],
    program: {
      mealOverridesByDate: {},
      mealsCompletedByDate: {},
      workoutSessions: [],
      wellbeingByDate: {},
    },
    userFoodLibrary: [],
    userRecipeLibrary: [],
    userExerciseLibrary: [],
    customPrograms: [],
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(raw))
}

describe('Training tabs Sprint 3', () => {
  beforeEach(() => {
    window.localStorage.clear()
    seedCleared()
  })

  it('espone tab Programma / Esercizi / Programmi accessibili', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <Training />
      </AppStateProvider>,
    )
    const programma = screen.getByRole('tab', { name: 'Programma 30 giorni' })
    expect(programma).toHaveAttribute('id', 'training-tab-programma')
    expect(programma).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('tab', { name: 'Esercizi' }))
    expect(screen.getByRole('heading', { name: 'Esercizi personali' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Esercizi' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await user.click(screen.getByRole('tab', { name: 'Programmi' }))
    expect(
      screen.getByRole('heading', { name: 'Programmi di allenamento' }),
    ).toBeInTheDocument()
  })

  it('crea esercizio come draft dalla libreria', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <Training />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('tab', { name: 'Esercizi' }))
    await user.click(screen.getByRole('button', { name: 'Nuovo esercizio' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nome'), 'Test mobilità')
    await user.type(
      screen.getByLabelText('Descrizione'),
      'Descrizione sicura senza carichi.',
    )
    await user.type(
      screen.getByLabelText('Passo 1'),
      'Muovi lentamente senza salti.',
    )
    await user.type(
      screen.getByLabelText('Nota sicurezza 1'),
      'Niente salti né carichi.',
    )
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(screen.getByText('Test mobilità')).toBeInTheDocument()
    expect(screen.getAllByText('Bozza').length).toBeGreaterThan(0)
  })
})
