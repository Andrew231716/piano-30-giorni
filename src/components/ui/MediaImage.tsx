import { useState } from 'react'
import {
  mediaAlt,
  resolveMediaSrc,
  type MediaKind,
  type MediaRef,
} from '../../lib/media'

type Props = {
  kind: MediaKind
  id: string
  label: string
  className?: string
  lazy?: boolean
  fallback?: string
  ext?: MediaRef['ext']
}

/**
 * Immagine locale con lazy loading e fallback testuale.
 * Se l’asset non è nel registry (o fallisce il load), mostra il fallback.
 */
export function MediaImage({
  kind,
  id,
  label,
  className = '',
  lazy = true,
  fallback,
  ext,
}: Props) {
  const src = resolveMediaSrc({ kind, id, ext })
  const [failed, setFailed] = useState(false)
  const showImg = Boolean(src) && !failed
  const fallbackText = fallback ?? label
  const alt = mediaAlt(kind, label)

  return (
    <div
      className={`pw-media-frame ${className}`.trim()}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 'inherit' }}
    >
      {showImg ? (
        <img
          src={src!}
          alt={alt}
          loading={lazy ? 'lazy' : 'eager'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="pw-photo-card__fallback" role="img" aria-label={alt}>
          <span aria-hidden="true">{fallbackText}</span>
        </div>
      )}
    </div>
  )
}
