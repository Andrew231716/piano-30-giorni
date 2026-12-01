import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppStateProvider } from '../../context/AppStateContext'
import { todayIso } from '../../lib/dates'
import { createDefaultState, saveState } from '../../lib/storage'
import { ExerciseLibraryPanel } from './ExerciseLibraryPanel'
import { RecipeLibraryPanel } from './RecipeLibraryPanel'

function seedOnboarded() {
  const state = createDefaultState()
  state.profile.onboarded = true
  state.profile.startDate = todayIso()
  saveState(state)
}

function clickHeaderClose(dialog: HTMLElement) {
  const closes = within(dialog).getAllByRole('button', { name: 'Chiudi' })
  return closes[0]!
}

afterEach(() => cleanup())
beforeEach(() => {
  localStorage.clear()
  seedOnboarded()
})

describe('Sprint 5.2 — dirty close ricette', () => {
  it('chiude senza conferma se non ci sono modifiche', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <RecipeLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    await user.click(clickHeaderClose(dialog))
    expect(
      screen.queryByRole('dialog', { name: 'Nuova ricetta' }),
    ).toBeNull()
    expect(
      screen.queryByRole('dialog', { name: 'Modifiche non salvate' }),
    ).toBeNull()
  })

  it('chiede conferma su Chiudi con modifiche e permette di continuare', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <RecipeLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Bowl dirty',
    )
    await user.click(clickHeaderClose(dialog))
    const confirm = await screen.findByRole('dialog', {
      name: 'Modifiche non salvate',
    })
    await user.click(
      within(confirm).getByRole('button', { name: 'Continua a modificare' }),
    )
    expect(
      screen.getByRole('dialog', { name: 'Nuova ricetta' }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('dialog', { name: 'Nuova ricetta' })).getByDisplayValue(
        /Bowl dirty/,
      ),
    ).toBeInTheDocument()
  })

  it('scarta le modifiche dopo conferma e non le ripristina', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <RecipeLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    let dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Temporanea',
    )
    await user.click(clickHeaderClose(dialog))
    const confirm = await screen.findByRole('dialog', {
      name: 'Modifiche non salvate',
    })
    await user.click(
      within(confirm).getByRole('button', { name: 'Scarta modifiche' }),
    )
    expect(screen.queryByRole('dialog', { name: 'Nuova ricetta' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    expect(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
    ).toHaveValue('')
  })

  it('navigazione step non apre la conferma', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <RecipeLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuova ricetta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuova ricetta' })
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Step ok',
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Continua: Ingredienti' }),
    )
    expect(
      screen.queryByRole('dialog', { name: 'Modifiche non salvate' }),
    ).toBeNull()
    expect(within(dialog).getByLabelText('Alimento collegato')).toBeInTheDocument()
  })
})

describe('Sprint 5.2 — dirty close esercizi', () => {
  it('Escape con modifiche apre conferma; scarta chiude', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <ExerciseLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuovo esercizio' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuovo esercizio' })
    await user.type(
      within(dialog).getByLabelText('Nome', { exact: true }),
      'Respiro dirty',
    )
    await user.keyboard('{Escape}')
    const confirm = await screen.findByRole('dialog', {
      name: 'Modifiche non salvate',
    })
    await user.click(
      within(confirm).getByRole('button', { name: 'Scarta modifiche' }),
    )
    expect(
      screen.queryByRole('dialog', { name: 'Nuovo esercizio' }),
    ).toBeNull()
  })

  it('modifica e ripristino del nome non richiede conferma', async () => {
    const user = userEvent.setup()
    render(
      <AppStateProvider>
        <ExerciseLibraryPanel />
      </AppStateProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Nuovo esercizio' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuovo esercizio' })
    const name = within(dialog).getByLabelText('Nome', { exact: true })
    await user.clear(name)
    await user.type(name, 'Temp')
    await user.clear(name)
    // baseline emptyDraft name is ''
    await user.click(within(dialog).getByRole('button', { name: 'Annulla' }))
    expect(
      screen.queryByRole('dialog', { name: 'Modifiche non salvate' }),
    ).toBeNull()
    expect(
      screen.queryByRole('dialog', { name: 'Nuovo esercizio' }),
    ).toBeNull()
  })
})
