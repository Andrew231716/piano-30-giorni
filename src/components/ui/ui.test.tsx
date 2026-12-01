import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Badge } from './Badge'
import { CircularIndicator } from './CircularIndicator'
import { CompletionFeedback } from './CompletionFeedback'
import { EmptyState } from './EmptyState'
import { Expandable } from './Expandable'
import { LibraryMediaCard } from './LibraryMediaCard'
import { MediaImage } from './MediaImage'
import { ProgressBar } from './ProgressBar'
import { SectionHeader } from './SectionHeader'
import { Skeleton } from './Skeleton'

afterEach(() => cleanup())

describe('Premium Wellness UI primitives', () => {
  it('renderizza SectionHeader, Badge e ProgressBar', () => {
    render(
      <>
        <SectionHeader title="Alimentazione" eyebrow="Oggi" meta="Giorno 1" />
        <Badge tone="ok">Completata</Badge>
        <ProgressBar value={10} max={30} label="Giorni" valueLabel="10/30" />
      </>,
    )
    expect(screen.getByRole('heading', { name: 'Alimentazione' })).toBeInTheDocument()
    expect(screen.getByText('Completata')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Giorni' })).toHaveAttribute(
      'aria-valuenow',
      '10',
    )
  })

  it('CircularIndicator espone label accessibile', () => {
    render(<CircularIndicator value={3} max={30} label="3/30" />)
    expect(screen.getByRole('img', { name: '3/30' })).toBeInTheDocument()
  })

  it('MediaImage mostra fallback accessibile senza registry', () => {
    render(<MediaImage kind="recipe" id="assente" label="Piatto demo" />)
    expect(
      screen.getByRole('img', { name: /Piatto demo/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('Piatto demo')).toBeInTheDocument()
  })

  it('Expandable espone region collegata al trigger', async () => {
    const user = userEvent.setup()
    render(
      <Expandable title="Sicurezza">
        <p>Nota di sicurezza</p>
      </Expandable>,
    )
    const trigger = screen.getByRole('button', { name: 'Sicurezza' })
    await user.click(trigger)
    const region = screen.getByRole('region', { name: 'Sicurezza' })
    expect(region).toBeInTheDocument()
    expect(screen.getByText('Nota di sicurezza')).toBeInTheDocument()
  })

  it('Expandable apre e chiude il pannello', async () => {
    const user = userEvent.setup()
    render(
      <Expandable title="Dettagli">
        <p>Contenuto nascosto</p>
      </Expandable>,
    )
    const trigger = screen.getByRole('button', { name: 'Dettagli' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Contenuto nascosto')).toBeNull()
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Contenuto nascosto')).toBeInTheDocument()
  })

  it('EmptyState, CompletionFeedback e Skeleton sono accessibili', () => {
    render(
      <>
        <EmptyState title="Nessun dato" text="Inizia il percorso" />
        <CompletionFeedback message="Pasto completato" />
        <Skeleton label="Caricamento scheda" />
      </>,
    )
    expect(screen.getByText('Nessun dato')).toBeInTheDocument()
    expect(screen.getByText('Pasto completato')).toBeInTheDocument()
    expect(screen.getByLabelText('Caricamento scheda')).toBeInTheDocument()
  })

  it('LibraryMediaCard mostra placeholder e azioni', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(
      <LibraryMediaCard
        title="Petto pollo"
        subtitle="Proteine"
        meta="110 kcal / 100 g"
        onOpen={onOpen}
        actions={<button type="button">Modifica</button>}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Petto pollo' })).toBeInTheDocument()
    expect(screen.getByText('Proteine')).toBeInTheDocument()
    expect(screen.getByText('110 kcal / 100 g')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Apri Petto pollo' }))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Modifica' })).toBeInTheDocument()
  })
})
