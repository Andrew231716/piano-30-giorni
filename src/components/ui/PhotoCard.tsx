import type { ReactNode } from 'react'
import { MediaImage } from './MediaImage'

type Props = {
  title: string
  subtitle?: ReactNode
  mediaId: string
  mediaKind?: 'recipe' | 'decor'
  footer?: ReactNode
  className?: string
}

/** Card fotografica per ricette / mood (Sprint 2+). */
export function PhotoCard({
  title,
  subtitle,
  mediaId,
  mediaKind = 'recipe',
  footer,
  className = '',
}: Props) {
  return (
    <article className={`pw-card pw-photo-card ${className}`.trim()}>
      <div className="pw-photo-card__media">
        <MediaImage kind={mediaKind} id={mediaId} label={title} />
      </div>
      <div className="pw-photo-card__body">
        <h3 className="pw-photo-card__title">{title}</h3>
        {subtitle != null ? <div className="muted tiny">{subtitle}</div> : null}
        {footer}
      </div>
    </article>
  )
}
