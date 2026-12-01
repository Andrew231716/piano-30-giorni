import { useEffect, useRef, useState } from 'react'
import {
  mediaAlt,
  resolveMediaSrc,
  type MediaKind,
  type MediaRef,
} from '../../lib/media'
import { isIndexedDbAvailable } from '../../lib/mediaLibrary/mediaDatabase'
import {
  mediaObjectCacheKey,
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
  const loadGen = useRef(0)

  useEffect(() => {
    const gen = ++loadGen.current
    let retainedKey: string | null = null
    let cancelled = false

    async function load() {
      setFailed(false)
      if (!assetId || !isMediaAssetId(assetId)) {
        setSrc(null)
        setLoading(false)
        return
      }
      if (!isIndexedDbAvailable()) {
        setSrc(null)
        setLoading(false)
        setFailed(true)
        return
      }
      setLoading(true)
      try {
        const asset = await getMediaAsset(assetId)
        if (cancelled || gen !== loadGen.current) return
        if (!asset) {
          setSrc(null)
          setFailed(true)
          setLoading(false)
          return
        }
        const useThumb = preferThumb && Boolean(asset.thumbnailBlob)
        const blob = useThumb ? asset.thumbnailBlob! : asset.blob
        const cacheKey = mediaObjectCacheKey(
          asset.id,
          asset.updatedAt,
          useThumb ? 'thumb' : 'full',
        )
        const url = retainMediaObjectUrl(cacheKey, blob)
        retainedKey = cacheKey
        setSrc(url)
        setLoading(false)
      } catch {
        if (!cancelled && gen === loadGen.current) {
          setSrc(null)
          setFailed(true)
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
      if (retainedKey) releaseMediaObjectUrl(retainedKey)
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
        <div
          className="pw-photo-card__fallback"
          role="img"
          aria-label={loading ? `${alt}: caricamento` : failed ? `${alt}: non disponibile` : alt}
        >
          <span aria-hidden="true">
            {loading ? 'Caricamento…' : failed ? 'Anteprima non disponibile' : fallbackText}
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
