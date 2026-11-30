import { Check } from 'lucide-react'
import type { MealRecipe, MealSlot } from '../../content/programTypes'
import { MEAL_SLOT_LABELS } from '../../content/programTypes'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { MediaImage } from '../ui/MediaImage'

type Props = {
  slot: MealSlot
  meal: MealRecipe
  done: boolean
  isOverride: boolean
  onToggleDone: (next: boolean) => void
  onOpenRecipe: () => void
  onSwap: () => void
  onRestore?: () => void
}

export function MealCard({
  slot,
  meal,
  done,
  isOverride,
  onToggleDone,
  onOpenRecipe,
  onSwap,
  onRestore,
}: Props) {
  const slotLabel = MEAL_SLOT_LABELS[slot]

  return (
    <article
      className={`pw-meal-card${done ? ' is-done' : ''}`}
      data-slot={slot}
      aria-label={`${slotLabel}: ${meal.name}`}
    >
      <div className="pw-meal-card__media">
        <MediaImage kind="recipe" id={meal.id} label={meal.name} />
      </div>

      <div className="pw-meal-card__body">
        <div className="pw-meal-card__top">
          <div style={{ minWidth: 0 }}>
            <p className="pw-meal-card__slot">{slotLabel}</p>
            <h3 className="pw-meal-card__title">{meal.name}</h3>
          </div>
          <div className="pw-meal-card__badges">
            <Badge tone={done ? 'ok' : 'neutral'}>
              {done ? (
                <>
                  <Check size={14} aria-hidden="true" /> Completato
                </>
              ) : (
                'Da fare'
              )}
            </Badge>
            {isOverride ? <Badge tone="partial">Sostituito</Badge> : null}
          </div>
        </div>

        <p className="pw-meal-card__macros muted tiny">
          ~{meal.macros.kcal} kcal · P {meal.macros.proteinG}g · C{' '}
          {meal.macros.carbsG}g · G {meal.macros.fatG}g
        </p>

        <div className="pw-meal-card__actions">
          <Button
            variant={done ? 'secondary' : 'primary'}
            onClick={() => onToggleDone(!done)}
            aria-pressed={done}
          >
            {done ? 'Annulla fatto' : 'Segna come fatto'}
          </Button>
          <Button variant="ghost" onClick={onOpenRecipe}>
            Ricetta
          </Button>
          <Button variant="secondary" onClick={onSwap}>
            Sostituisci
          </Button>
          {isOverride && onRestore ? (
            <Button variant="ghost" onClick={onRestore}>
              Ripristina
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  )
}
