import type { ReactNode } from 'react'
import { Badge } from './Badge'
import { MediaImage } from './MediaImage'

type Props = {
  title: string
  dose?: string
  status?: 'todo' | 'done' | 'skip'
  exerciseId: string
  actions?: ReactNode
  className?: string
}

/** Card esercizio per Sprint 3 Allenamento. */
export function ExerciseCard({
  title,
  dose,
  status = 'todo',
  exerciseId,
  actions,
  className = '',
}: Props) {
  const tone =
    status === 'done' ? 'ok' : status === 'skip' ? 'neutral' : 'default'
  const statusLabel =
    status === 'done' ? 'Fatto' : status === 'skip' ? 'Saltato' : 'Da fare'

  return (
    <article className={`pw-card pw-exercise-card ${className}`.trim()}>
      <div className="pw-exercise-card__thumb">
        <MediaImage kind="exercise" id={exerciseId} label={title} />
      </div>
      <div className="pw-exercise-card__body">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 className="pw-exercise-card__title">{title}</h3>
          <Badge tone={tone}>{statusLabel}</Badge>
        </div>
        {dose ? <p className="muted tiny" style={{ margin: 0 }}>{dose}</p> : null}
        {actions}
      </div>
    </article>
  )
}
