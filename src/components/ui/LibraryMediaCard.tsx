import type { ReactNode } from 'react'
import { MediaImage } from './MediaImage'

type Props = {
  title: string
  subtitle?: ReactNode
  /** Asset IndexedDB opzionale. */
  mediaAssetId?: string
  /** Fallback letterale nel placeholder. */
  placeholder?: string
  badge?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  className?: string
  onOpen?: () => void
}

/**
 * Card libreria personale: thumb da Media Library o placeholder premium.
 */
export function LibraryMediaCard({
  title,
  subtitle,
  mediaAssetId,
  placeholder,
  badge,
  meta,
  actions,
  className = '',
  onOpen,
}: Props) {
  const initial = (placeholder ?? title).trim().slice(0, 1).toUpperCase() || '·'

  return (
    <article className={`pw-library-card ${className}`.trim()}>
      <button
        type="button"
        className="pw-library-card__media"
        onClick={onOpen}
        aria-label={onOpen ? `Apri ${title}` : title}
        disabled={!onOpen}
      >
        {mediaAssetId ? (
          <MediaImage
            mode="asset"
            assetId={mediaAssetId}
            label={title}
            preferThumb
            fallback={initial}
          />
        ) : (
          <div className="pw-library-card__placeholder" aria-hidden="true">
            <span>{initial}</span>
          </div>
        )}
      </button>
      <div className="pw-library-card__body">
        <div className="pw-library-card__top">
          <h3 className="pw-library-card__title">{title}</h3>
          {badge}
        </div>
        {subtitle != null ? (
          <div className="pw-library-card__subtitle muted tiny">{subtitle}</div>
        ) : null}
        {meta != null ? (
          <div className="pw-library-card__meta muted tiny">{meta}</div>
        ) : null}
        {actions ? (
          <div className="pw-library-card__actions btn-row">{actions}</div>
        ) : null}
      </div>
    </article>
  )
}
