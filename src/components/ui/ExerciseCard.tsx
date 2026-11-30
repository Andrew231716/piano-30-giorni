import type { ReactNode } from 'react'
import { Badge } from './Badge'
import { MediaImage } from './MediaImage'

export type ExerciseCardStatus = 'todo' | 'active' | 'done' | 'blocked'

type Props = {
  title: string
  dose?: string
  description?: string
  status?: ExerciseCardStatus
  exerciseId: string
  actions?: ReactNode
  className?: string
  onOpenDetail?: () => void
}

const STATUS_LABEL: Record<ExerciseCardStatus, string> = {
  todo: 'Da completare',
  active: 'In corso',
  done: 'Completato',
  blocked: 'Non disponibile',
}

const STATUS_TONE: Record<
  ExerciseCardStatus,
  'default' | 'ok' | 'partial' | 'neutral' | 'danger'
> = {
  todo: 'default',
  active: 'partial',
  done: 'ok',
  blocked: 'neutral',
}

/** Card esercizio Premium Wellness Editorial (Sprint 3.1). */
export function ExerciseCard({
  title,
  dose,
  description,
  status = 'todo',
  exerciseId,
  actions,
  className = '',
  onOpenDetail,
}: Props) {
  return (
    <article
      className={`pw-exercise-card pw-exercise-card--editorial is-${status} ${className}`.trim()}
      data-status={status}
    >
      <div className="pw-exercise-card__media">
        <MediaImage
          kind="exercise"
          id={exerciseId}
          label={title}
          ext="svg"
          fallback={title.slice(0, 1)}
        />
      </div>
      <div className="pw-exercise-card__body">
        <div className="pw-exercise-card__top">
          <h3 className="pw-exercise-card__title">{title}</h3>
          <Badge tone={STATUS_TONE[status]}>
            <span className="pw-exercise-card__status-mark" aria-hidden="true">
              {status === 'done'
                ? '✓'
                : status === 'active'
                  ? '●'
                  : status === 'blocked'
                    ? '–'
                    : '○'}
            </span>
            {STATUS_LABEL[status]}
          </Badge>
        </div>
        {dose ? <p className="pw-exercise-card__dose">{dose}</p> : null}
        {description ? (
          <p className="pw-exercise-card__desc muted">{description}</p>
        ) : null}
        <div className="pw-exercise-card__actions">
          {onOpenDetail ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onOpenDetail}
              aria-label={`Dettagli: ${title}`}
            >
              Apri dettagli
            </button>
          ) : null}
          {actions}
        </div>
      </div>
    </article>
  )
}
