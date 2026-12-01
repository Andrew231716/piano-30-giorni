import { useMemo, useState } from 'react'
import { createMediaFromFile } from '../../lib/mediaLibrary/mediaRepository'
import { classifyStorageError } from '../../lib/mediaLibrary/mediaQuota'
import {
  assessLocalImageGenCapability,
  composeLocalContentImage,
  describeAiGenerationAvailability,
} from '../../lib/localImageGen'
import type { FoodCategory } from '../../lib/personalization/types'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { MediaImage } from '../ui/MediaImage'

type Props = {
  kind: 'food' | 'recipe'
  title: string
  description: string
  category?: FoodCategory | string
  ingredients?: string[]
  mediaAssetId: string | undefined
  /** True se l’utente ha già una foto (upload o piatto). */
  hasManualOrPlateImage?: boolean
  onChange: (mediaAssetId: string | undefined) => void
}

/**
 * Generazione/associazione immagini: composizione Premium locale,
 * mai overwrite silenzioso di foto utente/piatto.
 */
export function ContentImageAssist({
  kind,
  title,
  description,
  category,
  ingredients,
  mediaAssetId,
  hasManualOrPlateImage = false,
  onChange,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState(false)

  const capability = useMemo(() => assessLocalImageGenCapability(), [])
  const aiInfo = useMemo(() => describeAiGenerationAvailability(), [])

  async function generateCompose(replace: boolean) {
    if (mediaAssetId && !replace && !pendingConfirm) {
      setPendingConfirm(true)
      setInfo(
        'C’è già un’immagine. Conferma se vuoi sostituirla con una composizione Premium locale.',
      )
      return
    }
    if (hasManualOrPlateImage && !replace && !pendingConfirm) {
      setPendingConfirm(true)
      setInfo(
        'Priorità: foto originale/manuale. Conferma solo se vuoi sostituirla.',
      )
      return
    }
    setBusy(true)
    setError(null)
    setInfo('Creazione composizione Premium locale…')
    try {
      const result = await composeLocalContentImage({
        kind,
        title,
        description,
        category,
        ingredients,
      })
      if (!result.ok) {
        setError(result.error)
        setInfo(null)
        return
      }
      const file = new File([result.blob], result.fileName, {
        type: 'image/jpeg',
      })
      const record = await createMediaFromFile(file, {
        source: 'generated',
        replaceId: replace || pendingConfirm ? mediaAssetId : undefined,
      })
      onChange(record.id)
      setPendingConfirm(false)
      setInfo(
        'Immagine composta localmente (non foto AI) e salvata in Media Library.',
      )
    } catch (e) {
      setError(classifyStorageError(e).message)
      setInfo(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="food-smart-assist food-smart-assist--compact">
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <strong>Immagine contenuto</strong>
        <Badge tone="neutral">
          {mediaAssetId ? 'Associata' : 'Nessuna'}
        </Badge>
      </div>
      <p className="muted tiny" style={{ margin: '6px 0' }}>
        Priorità: foto piatto originale → upload manuale → composizione Premium
        locale. La composizione non è una fotografia AI.
      </p>
      {mediaAssetId ? (
        <div style={{ marginBottom: 8 }}>
          <MediaImage
            mode="asset"
            assetId={mediaAssetId}
            label={title || 'Anteprima'}
            preferThumb
          />
        </div>
      ) : null}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button
          type="button"
          variant="secondary"
          disabled={busy || title.trim().length < 2}
          onClick={() => void generateCompose(false)}
        >
          {busy ? 'Generazione…' : 'Crea composizione Premium'}
        </Button>
        {pendingConfirm ? (
          <Button
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() => void generateCompose(true)}
          >
            Conferma sostituzione
          </Button>
        ) : null}
      </div>
      <p className="muted tiny" style={{ marginTop: 8 }}>
        {capability.canAttemptAiGeneration
          ? aiInfo.message
          : capability.reasonIfBlocked}
      </p>
      {error ? (
        <p className="field error" role="alert">
          {error}
        </p>
      ) : null}
      {info ? <p className="muted tiny">{info}</p> : null}
    </div>
  )
}
