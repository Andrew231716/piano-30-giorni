import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEAL_BY_ID } from '../../content/mealLibrary'
import { MealCard } from './MealCard'

afterEach(() => cleanup())

describe('MealCard', () => {
  const meal = MEAL_BY_ID['bf-yogurt-avena']!

  it('mostra slot, nome, macros e azioni', () => {
    render(
      <MealCard
        slot="breakfast"
        meal={meal}
        done={false}
        isOverride={false}
        onToggleDone={() => {}}
        onOpenRecipe={() => {}}
        onSwap={() => {}}
      />,
    )
    expect(screen.getByText('Colazione')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: meal.name })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`${meal.macros.kcal} kcal`))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Segna come fatto' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ricetta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sostituisci' })).toBeInTheDocument()
  })

  it('completa e annulla con feedback testuale non solo colore', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    const { rerender } = render(
      <MealCard
        slot="breakfast"
        meal={meal}
        done={false}
        isOverride={false}
        onToggleDone={onToggle}
        onOpenRecipe={() => {}}
        onSwap={() => {}}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Segna come fatto' }))
    expect(onToggle).toHaveBeenCalledWith(true)

    rerender(
      <MealCard
        slot="breakfast"
        meal={meal}
        done
        isOverride
        onToggleDone={onToggle}
        onOpenRecipe={() => {}}
        onSwap={() => {}}
        onRestore={() => {}}
      />,
    )
    expect(screen.getByText('Completato')).toBeInTheDocument()
    expect(screen.getByText('Sostituito')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Annulla fatto' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ripristina' })).toBeInTheDocument()
  })
})
