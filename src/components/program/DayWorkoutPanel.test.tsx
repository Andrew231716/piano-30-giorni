import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getActiveExercises } from '../../content/exerciseCatalog'
import { listPendingReviewExercises } from '../../content/exerciseSafety'
import { AppStateProvider } from '../../context/AppStateContext'
import { STORAGE_KEY } from '../../types'
import { DayWorkoutPanel } from './DayWorkoutPanel'

afterEach(() => cleanup())

function seedCleared() {
  const raw = {
    profile: {
      schemaVersion: 3,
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
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(raw))
}

describe('DayWorkoutPanel Sprint 3', () => {
  beforeEach(() => {
    window.localStorage.clear()
    seedCleared()
  })

  it('renderizza card degli esercizi attivi del giorno 1', () => {
    render(
      <AppStateProvider>
        <DayWorkoutPanel date="2026-11-30" dayNumber={1} />
      </AppStateProvider>,
    )
    expect(screen.getByText('Camminata tranquilla')).toBeInTheDocument()
    expect(screen.getByText('Circonduzioni spalle')).toBeInTheDocument()
    expect(screen.getByText('Scivolamenti del tallone')).toBeInTheDocument()
    for (const pending of listPendingReviewExercises()) {
      expect(screen.queryByText(pending.name)).not.toBeInTheDocument()
    }
  })

  it('apre i dettagli esercizio', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <DayWorkoutPanel date="2026-11-30" dayNumber={1} />
      </AppStateProvider>,
    )
    await user.click(screen.getAllByRole('button', { name: /Dettagli/ })[0]!)
    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText(/Camminata a passo confortevole/),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Istruzioni' }),
    ).toBeInTheDocument()
  })

  it('avvia sessione guidata e consente avanti/indietro', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <DayWorkoutPanel date="2026-11-30" dayNumber={1} />
      </AppStateProvider>,
    )
    await user.click(
      screen.getByRole('button', { name: 'Avvia sessione guidata' }),
    )
    expect(
      screen.getByRole('heading', { name: 'Sessione guidata' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Inizia' }))
    expect(screen.getByText(/Esercizio 1 di 3/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Completa e avanti' }))
    expect(screen.getByText(/Esercizio 2 di 3/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Precedente' }))
    expect(screen.getByText(/Esercizio 1 di 3/)).toBeInTheDocument()
  })

  it('non espone esercizi pending_review come eseguibili', () => {
    const activeIds = new Set(getActiveExercises().map((e) => e.id))
    for (const pending of listPendingReviewExercises()) {
      expect(activeIds.has(pending.id)).toBe(false)
    }
    expect(listPendingReviewExercises()).toHaveLength(7)
    expect(getActiveExercises()).toHaveLength(7)
  })

  it('persiste la sessione dal form di registrazione', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <DayWorkoutPanel date="2026-11-30" dayNumber={1} />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Registra sessione' }))
    await user.selectOptions(screen.getByLabelText('Esito'), 'interrupted')
    await user.type(
      screen.getByLabelText(/Fastidi/),
      'fastidio lombare lieve',
    )
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(
      screen.getByText(/Sessione registrata: interrupted/),
    ).toBeInTheDocument()
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)
    expect(stored.program.workoutSessions[0].status).toBe('interrupted')
    expect(stored.program.workoutSessions[0].discomfort).toBe(
      'fastidio lombare lieve',
    )
  })
})
