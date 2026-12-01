import { useId, useRef, useState } from 'react'
import { createMediaFromFile } from '../../lib/mediaLibrary/mediaRepository'
import { classifyStorageError } from '../../lib/mediaLibrary/mediaQuota'
import { MEDIA_LIMITS } from '../../lib/mediaLibrary/mediaTypes'
import { Button } from '../ui/Button'
import { MediaImage } from '../ui/MediaImage'

type Props = {
  label?: string
  mediaAssetId: string | undefined
  onChange: (nextId: string | undefined) => void
  disabled?: boolean
}

/**
 * Campo editor: anteprima / carica / sostituisci / rimuovi immagine personale.
 * La rimozione del riferimento NON cancella l’asset da IndexedDB.
 */
export function MediaAssetField({
  label = 'Immagine',
  mediaAssetId,
  onChange,
  disabled = false,
}: Props) {
  const inputId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewName, setPreviewName] = useState<string | null>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    setPreviewName(file.name)
    try {
      const record = await createMediaFromFile(file, {
        replaceId: mediaAssetId,
        source: 'upload',
      })
      onChange(record.id)
    } catch (err) {
      setError(classifyStorageError(err).message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="field pw-media-asset-field">
      <span className="pw-media-asset-field__label">{label}</span>
      <div
        className="pw-media-asset-field__preview"
        style={{
          width: '100%',
          maxWidth: 220,
          aspectRatio: '4 / 3',
          borderRadius: 12,
          overflow: 'hidden',
          background:
            'linear-gradient(145deg, color-mix(in srgb, var(--pw-sage, #8fa88a) 18%, transparent), var(--pw-ivory, #f7f4ef))',
        }}
      >
        <MediaImage
          mode="asset"
          assetId={mediaAssetId}
          label={previewName ?? label}
          fallback="Nessuna immagine"
          preferThumb
        />
      </div>
      <p className="muted tiny" style={{ marginTop: 6 }}>
        JPEG, PNG o WebP · max {Math.round(MEDIA_LIMITS.maxUploadBytes / (1024 * 1024))}{' '}
        MB · opzionale
      </p>
      {error ? (
        <p className="err tiny" role="alert">
          {error}
        </p>
      ) : null}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || busy}
          onClick={() => fileRef.current?.click()}
        >
          {mediaAssetId ? 'Sostituisci' : 'Aggiungi foto'}
        </Button>
        {mediaAssetId ? (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled || busy}
            onClick={() => {
              onChange(undefined)
              setPreviewName(null)
              setError(null)
            }}
          >
            Rimuovi
          </Button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        disabled={disabled || busy}
        aria-label={label}
        onChange={(e) => {
          void handleFile(e.target.files?.[0])
        }}
      />
      {busy ? (
        <p className="muted tiny" role="status">
          Elaborazione immagine…
        </p>
      ) : null}
    </div>
  )
}
