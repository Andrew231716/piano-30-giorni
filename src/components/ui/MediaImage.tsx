import { useEffect, useState } from 'react'
import {
  mediaAlt,
  resolveMediaSrc,
  type MediaKind,
  type MediaRef,
} from '../../lib/media'
import { isIndexedDbAvailable } from '../../lib/mediaLibrary/mediaDatabase'
import {
  releaseMediaObjectUrl,
  retainMediaObjectUrl,
} from '../../lib/mediaLibrary/mediaObjectUrl'
import { getMediaAsset } from '../../lib/mediaLibrary/mediaRepository'
import { isMediaAssetId } from '../../lib/mediaLibrary/mediaTypes'

type BuiltinProps = {
  mode?: 'builtin'
  kind: MediaKind
  id: string
  label: string
  className?: string
  lazy?: boolean
  fallback?: string
  ext?: MediaRef['ext']
}

type AssetProps = {
  mode: 'asset'
  /** MediaAsset id (IndexedDB). */
  assetId: string | null | undefined
  label: string
  className?: string
  lazy?: boolean
  fallback?: string
  /** Preferisci thumbnail se presente. */
  preferThumb?: boolean
}

type Props = BuiltinProps | AssetProps

function BuiltinMediaImage({
  kind,
  id,
  label,
  className = '',
  lazy = true,
  fallback,
  ext,
}: BuiltinProps) {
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

function AssetMediaImage({
  assetId,
  label,
  className = '',
  lazy = true,
  fallback,
  preferThumb = false,
}: AssetProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(Boolean(assetId))
  const fallbackText = fallback ?? label
  const alt = label

  useEffect(() => {
    let cancelled = false
    let retainedId: string | null = null

    async function load() {
      setFailed(false)
      setSrc(null)
      if (!assetId || !isMediaAssetId(assetId)) {
        setLoading(false)
        return
      }
      if (!isIndexedDbAvailable()) {
        setLoading(false)
        setFailed(true)
        return
      }
      setLoading(true)
      try {
        const asset = await getMediaAsset(assetId)
        if (cancelled) return
        if (!asset) {
          setFailed(true)
          setLoading(false)
          return
        }
        const blob =
          preferThumb && asset.thumbnailBlob ? asset.thumbnailBlob : asset.blob
        const url = retainMediaObjectUrl(assetId, blob)
        retainedId = assetId
        setSrc(url)
        setLoading(false)
      } catch {
        if (!cancelled) {
          setFailed(true)
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
      if (retainedId) releaseMediaObjectUrl(retainedId)
    }
  }, [assetId, preferThumb])

  const showImg = Boolean(src) && !failed

  return (
    <div
      className={`pw-media-frame ${className}`.trim()}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 'inherit' }}
      data-media-loading={loading ? 'true' : 'false'}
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
          <span aria-hidden="true">
            {loading ? '…' : fallbackText}
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * Immagine locale: built-in (`/media/`) oppure asset personale IndexedDB.
 * Non blocca il rendering se IndexedDB non è disponibile.
 */
export function MediaImage(props: Props) {
  if (props.mode === 'asset') {
    return <AssetMediaImage {...props} />
  }
  return <BuiltinMediaImage {...props} />
}
