import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppStateProvider } from '../context/AppStateContext'
import { createDefaultState, saveState } from '../lib/storage'
import { todayIso } from '../lib/dates'
import { Nutrition } from './Nutrition'

function seedOnboarded() {
  const state = createDefaultState()
  state.profile.onboarded = true
  state.profile.startDate = todayIso()
  saveState(state)
}

function renderNutrition() {
  return render(
    <AppStateProvider>
      <Nutrition />
    </AppStateProvider>,
  )
}

describe('Nutrition tabs a11y', () => {
  beforeEach(() => {
    localStorage.clear()
    seedOnboarded()
  })

  afterEach(() => {
    cleanup()
  })

  it('seleziona il tab iniziale con tabIndex 0 e gli altri a -1', () => {
    renderNutrition()
    const first = screen.getByRole('tab', { name: 'Programma 30 giorni' })
    const alimenti = screen.getByRole('tab', { name: 'Alimenti' })
    const ricette = screen.getByRole('tab', { name: 'Ricette' })
    const target = screen.getByRole('tab', { name: 'Target' })
    const spesa = screen.getByRole('tab', { name: 'Spesa' })

    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveAttribute('tabIndex', '0')
    expect(alimenti).toHaveAttribute('tabIndex', '-1')
    expect(ricette).toHaveAttribute('tabIndex', '-1')
    expect(target).toHaveAttribute('tabIndex', '-1')
    expect(spesa).toHaveAttribute('tabIndex', '-1')

    const tablist = screen.getByRole('tablist', { name: 'Sezioni alimentazione' })
    expect(tablist).toHaveAttribute('aria-orientation', 'horizontal')
  })

  it('associa aria-controls e aria-labelledby al pannello attivo', () => {
    renderNutrition()
    const first = screen.getByRole('tab', { name: 'Programma 30 giorni' })
    const panelId = first.getAttribute('aria-controls')
    expect(panelId).toBe('nutrition-panel-programma')
    expect(first).toHaveAttribute('id', 'nutrition-tab-programma')

    const panel = screen.getByRole('tabpanel')
    expect(panel).toHaveAttribute('id', panelId!)
    expect(panel).toHaveAttribute('aria-labelledby', 'nutrition-tab-programma')
    expect(within(panel).getByRole('heading', { name: /Giorno \d+ di 30/ })).toBeInTheDocument()
  })

  it('freccia destra/sinistra naviga e attiva il contenuto (circolare)', async () => {
    const user = userEvent.setup()
    renderNutrition()
    const first = screen.getByRole('tab', { name: 'Programma 30 giorni' })
    first.focus()

    await user.keyboard('{ArrowRight}')
    const alimenti = screen.getByRole('tab', { name: 'Alimenti' })
    expect(alimenti).toHaveAttribute('aria-selected', 'true')
    expect(alimenti).toHaveAttribute('tabIndex', '0')
    expect(alimenti).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'id',
      'nutrition-panel-alimenti',
    )
    expect(
      screen.getByRole('heading', { name: 'Alimenti personali' }),
    ).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'id',
      'nutrition-panel-programma',
    )

    // Circolare: da primo a sinistra → ultimo
    await user.keyboard('{ArrowLeft}')
    const spesa = screen.getByRole('tab', { name: 'Spesa' })
    expect(spesa).toHaveAttribute('aria-selected', 'true')
    expect(spesa).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Lista della spesa' })).toBeInTheDocument()

    // Circolare: da ultimo a destra → primo
    await user.keyboard('{ArrowRight}')
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveFocus()
  })

  it('Home e End selezionano primo e ultimo tab', async () => {
    const user = userEvent.setup()
    renderNutrition()
    screen.getByRole('tab', { name: 'Programma 30 giorni' }).focus()

    await user.keyboard('{End}')
    const spesa = screen.getByRole('tab', { name: 'Spesa' })
    expect(spesa).toHaveAttribute('aria-selected', 'true')
    expect(spesa).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'nutrition-panel-spesa')

    await user.keyboard('{Home}')
    const first = screen.getByRole('tab', { name: 'Programma 30 giorni' })
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'id',
      'nutrition-panel-programma',
    )
  })

  it('il click continua a funzionare sui tre contenuti principali', async () => {
    const user = userEvent.setup()
    renderNutrition()

    await user.click(screen.getByRole('tab', { name: 'Target' }))
    expect(screen.getByRole('tab', { name: 'Target' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByRole('heading', { name: 'Target giornaliero stimato' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'aria-labelledby',
      'nutrition-tab-target',
    )

    await user.click(screen.getByRole('tab', { name: 'Weekend e dolci' }))
    expect(
      screen.getByRole('tab', { name: 'Weekend e dolci' }),
    ).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Weekend e dolci' })).toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'id',
      'nutrition-panel-weekend',
    )

    await user.click(screen.getByRole('tab', { name: 'Programma 30 giorni' }))
    expect(
      screen.getByRole('heading', { name: /Giorno \d+ di 30/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Target giornaliero stimato' })).toBeNull()
  })
})
