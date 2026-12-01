import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppStateProvider } from '../../context/AppStateContext'
import { todayIso } from '../../lib/dates'
import { createDefaultState, saveState } from '../../lib/storage'
import { ExerciseLibraryPanel } from './ExerciseLibraryPanel'
import { FoodLibraryPanel } from './FoodLibraryPanel'
import { RecipeLibraryPanel } from './RecipeLibraryPanel'
import { WorkoutProgramPanel } from './WorkoutProgramPanel'

function seedOnboarded() {
  const state = createDefaultState()
  state.profile.onboarded = true
  state.profile.startDate = todayIso()
  saveState(state)
}

afterEach(() => cleanup())

beforeEach(() => {
  localStorage.clear()
  seedOnboarded()
})

describe('Sprint 5 — library UX panels', () => {
  it('FoodLibraryPanel: empty state e apertura editor', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <FoodLibraryPanel />
      </AppStateProvider>,
    )
    expect(
      screen.getByRole('heading', { name: 'Alimenti personali' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Nessun alimento/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crea alimento' }))
    expect(
      screen.getByRole('dialog', { name: 'Nuovo alimento' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Porzione di riferimento/i)).toBeInTheDocument()
  })

  it('RecipeLibraryPanel: stepper e campi ingredienti sempre in DOM', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <RecipeLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    expect(
      dialog.querySelector('[aria-label="Passaggi editor ricetta"]'),
    ).toBeTruthy()
    expect(dialog.querySelector('#recipe-step-ingredients')).toBeTruthy()
    await user.click(
      within(dialog).getByRole('button', { name: 'Continua: Ingredienti' }),
    )
    expect(
      within(dialog).getByLabelText('Alimento collegato'),
    ).toBeInTheDocument()
    await user.click(
      within(dialog).getByRole('button', { name: 'Continua: Preparazione' }),
    )
    expect(within(dialog).getByLabelText('Passo 1')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Vai a pubblicazione' }),
    ).toBeInTheDocument()
    await user.click(
      within(dialog).getByRole('button', { name: 'Vai a pubblicazione' }),
    )
    expect(
      within(dialog).getByRole('button', { name: 'Conferma pubblicazione' }),
    ).toBeInTheDocument()
  })

  it('ExerciseLibraryPanel: apre editor wide con campi sicurezza', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <ExerciseLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuovo esercizio' }))
    expect(
      screen.getByRole('dialog', { name: 'Nuovo esercizio' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Nome', { exact: true })).toBeInTheDocument()
    expect(screen.getByLabelText('Posizione iniziale')).toBeInTheDocument()
  })

  it('WorkoutProgramPanel: toolbar e creazione programma', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <WorkoutProgramPanel />
      </AppStateProvider>,
    )
    expect(
      screen.getByRole('heading', { name: 'Programmi di allenamento' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nuovo vuoto' }))
    expect(
      screen.getByRole('dialog', { name: 'Nuovo programma di allenamento' }),
    ).toBeInTheDocument()
  })
})
