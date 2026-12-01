import { useEffect, useRef, useState } from 'react'
import {
  analyzePlateImage,
  detectBarcodeFromFile,
  isBarcodeDetectorAvailable,
  listCatalogSuggestions,
  lookupBarcode,
  searchFoodSuggestions,
  startLiveBarcodeScan,
  type FoodSuggestion,
  type PlateDetection,
} from '../../lib/foodAssist'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'

export type FoodDraftPatch = {
  name: string
  category: FoodSuggestion['category']
  description: string
  caloriesPer100g: string
  proteinPer100g: string
  carbsPer100g: string
  fatPer100g: string
  /** Foto piatto originale da salvare in Media Library (opzionale). */
  plateImageFile?: File
  amount?: string
  nutritionBasis?: FoodSuggestion['nutritionBasis']
  isEstimate?: boolean
}

type Props = {
  onApply: (patch: FoodDraftPatch) => void
  /** Flusso ricetta: multi-selezione e staging (niente persist immediata). */
  onApplyMany?: (items: FoodDraftPatch[]) => void
  mode?: 'food' | 'recipe'
  compact?: boolean
}

function suggestionToPatch(
  s: FoodSuggestion,
  amount = '100 g',
): FoodDraftPatch {
  return {
    name: s.name,
    category: s.category,
    description: s.provenanceNote,
    caloriesPer100g: String(s.caloriesPer100g),
    proteinPer100g: String(s.proteinPer100g),
    carbsPer100g: String(s.carbsPer100g),
    fatPer100g: String(s.fatPer100g),
    plateImageFile: s.plateImageFile,
    amount,
    nutritionBasis: s.nutritionBasis,
    isEstimate:
      s.isEstimate ??
      (s.source === 'local_estimate' || s.source === 'plate_vision'),
  }
}

function sourceLabel(source: FoodSuggestion['source']): string {
  switch (source) {
    case 'local_estimate':
      return 'Stima catalogo'
    case 'open_food_facts':
      return 'Open Food Facts'
    case 'barcode':
      return 'Barcode OFF'
    case 'plate_vision':
      return 'Candidato da foto'
    default:
      return source
  }
}

function basisLabel(s: FoodSuggestion): string {
  if (s.nutritionBasis === 'per_100ml') return 'per 100 ml'
  return 'per 100 g'
}

export function FoodSmartAssist({
  onApply,
  onApplyMany,
  mode = onApplyMany ? 'recipe' : 'food',
  compact,
}: Props) {
  const multi = mode === 'recipe'
  const [tab, setTab] = useState<'search' | 'barcode' | 'plate'>('search')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [results, setResults] = useState<FoodSuggestion[]>([])
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [pickedKeys, setPickedKeys] = useState<Set<string>>(new Set())
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [barcode, setBarcode] = useState('')
  const [liveOn, setLiveOn] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const stopLiveRef = useRef<(() => void) | null>(null)
  const [platePreview, setPlatePreview] = useState<string | null>(null)
  const [plateFile, setPlateFile] = useState<File | null>(null)
  const [detections, setDetections] = useState<PlateDetection[]>([])
  const searchAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      stopLiveRef.current?.()
      searchAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (platePreview) URL.revokeObjectURL(platePreview)
    }
  }, [platePreview])

  async function runSearch() {
    searchAbortRef.current?.abort()
    const ac = new AbortController()
    searchAbortRef.current = ac
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const { suggestions, remoteError } = await searchFoodSuggestions(query, {
        signal: ac.signal,
      })
      if (ac.signal.aborted) return
      setResults(suggestions)
      setSelectedKey(null)
      setPickedKeys(new Set())
      if (suggestions.length === 0) {
        setInfo('Nessun risultato. Prova un altro nome o il barcode.')
      } else if (remoteError) {
        setInfo(`Catalogo locale ok. Rete OFF: ${remoteError}`)
      } else {
        setInfo(
          'Stime catalogo e/o dati community OFF. Controlla i valori prima di applicare.',
        )
      }
    } finally {
      if (!ac.signal.aborted) setBusy(false)
    }
  }

  async function runBarcodeLookup(code: string) {
    searchAbortRef.current?.abort()
    const ac = new AbortController()
    searchAbortRef.current = ac
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const result = await lookupBarcode(code, { signal: ac.signal })
      if (ac.signal.aborted) return
      if (!result.ok) {
        setError(result.error)
        setResults([])
        return
      }
      setResults([result.suggestion])
      setSelectedKey(result.suggestion.key)
      setInfo(
        `Prodotto OFF (${basisLabel(result.suggestion)}). Verifica i numeri prima di salvare.`,
      )
    } finally {
      if (!ac.signal.aborted) setBusy(false)
    }
  }

  async function onBarcodeFile(file: File | null) {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const detected = await detectBarcodeFromFile(file)
      if (!detected.ok) {
        setError(detected.error)
        return
      }
      setBarcode(detected.code)
      await runBarcodeLookup(detected.code)
    } finally {
      setBusy(false)
    }
  }

  async function toggleLiveScan() {
    if (liveOn) {
      stopLiveRef.current?.()
      stopLiveRef.current = null
      setLiveOn(false)
      return
    }
    if (!videoRef.current) return
    setError(null)
    const handle = await startLiveBarcodeScan({
      video: videoRef.current,
      onCode: (code) => {
        setBarcode(code)
        setLiveOn(false)
        void runBarcodeLookup(code)
      },
      onError: (message) => setError(message),
    })
    stopLiveRef.current = handle.stop
    setLiveOn(true)
  }

  async function onPlateFile(file: File | null) {
    if (!file) return
    if (platePreview) URL.revokeObjectURL(platePreview)
    const url = URL.createObjectURL(file)
    setPlatePreview(url)
    setPlateFile(file)
    setBusy(true)
    setError(null)
    setInfo(
      'Analisi on-device: solo candidati ImageNet. La foto non misura calorie/macro/grammi.',
    )
    setDetections([])
    setPickedKeys(new Set())
    setSelectedKey(null)
    try {
      const result = await analyzePlateImage(file)
      if (!result.ok) {
        setError(result.error)
        setInfo(
          'Seleziona candidati dal catalogo. Se confermi un alimento, potremo usare questa foto originale come immagine.',
        )
        const catalog = listCatalogSuggestions(12).map((s) => ({
          ...s,
          plateImageFile: file,
        }))
        setResults(catalog)
        return
      }
      setDetections(result.detections)
      const fromVision: FoodSuggestion[] = []
      for (const d of result.detections) {
        if (!d.suggestion) continue
        fromVision.push({ ...d.suggestion, plateImageFile: file })
      }
      const next: FoodSuggestion[] =
        fromVision.length > 0
          ? fromVision
          : listCatalogSuggestions(12).map((s) => ({
              ...s,
              plateImageFile: file,
            }))
      setResults(next)
      // H1: nessuna selezione automatica
      setPickedKeys(new Set())
      setSelectedKey(null)
      setInfo(
        fromVision.length === 0
          ? 'Nessun candidato affidabile. Scegli dal catalogo; la foto resta disponibile come immagine originale.'
          : 'Candidati da confermare. I macro sono stime catalogo per 100 g, non letture dalla foto. Imposta i grammi prima di applicare.',
      )
    } finally {
      setBusy(false)
    }
  }

  function togglePick(key: string) {
    if (!multi) {
      setSelectedKey(key)
      return
    }
    setPickedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function applyOne(s: FoodSuggestion) {
    const amount = amounts[s.key] ?? '100 g'
    const patch = suggestionToPatch(
      plateFile ? { ...s, plateImageFile: s.plateImageFile ?? plateFile } : s,
      amount,
    )
    onApply(patch)
    setInfo(
      `Pronto: ${s.name} (${sourceLabel(s.source)}, ${basisLabel(s)}). Controlla i campi e salva.`,
    )
  }

  function applySelection() {
    if (!multi) {
      const s = results.find((r) => r.key === selectedKey)
      if (!s) {
        setError('Seleziona un alimento.')
        return
      }
      applyOne(s)
      return
    }
    const items = results.filter((r) => pickedKeys.has(r.key))
    if (items.length === 0) {
      setError('Seleziona almeno un alimento.')
      return
    }
    if (!onApplyMany) {
      applyOne(items[0]!)
      return
    }
    const patches = items.map((s) =>
      suggestionToPatch(
        plateFile ? { ...s, plateImageFile: s.plateImageFile ?? plateFile } : s,
        amounts[s.key] ?? '100 g',
      ),
    )
    onApplyMany(patches)
    setInfo(
      `Aggiunti in staging ${patches.length} alimenti (non salvati finché non salvi la ricetta).`,
    )
  }

  return (
    <div
      className={`food-smart-assist${compact ? ' food-smart-assist--compact' : ''}`}
    >
      <div
        className="food-smart-assist__tabs"
        role="tablist"
        aria-label="Inserimento assistito"
      >
        {(
          [
            ['search', 'Stima / cerca'],
            ['barcode', 'Barcode'],
            ['plate', 'Foto piatto'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`food-smart-assist__tab${tab === id ? ' active' : ''}`}
            onClick={() => {
              setTab(id)
              setError(null)
              searchAbortRef.current?.abort()
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="muted tiny" style={{ margin: '8px 0' }}>
        Assistenza gratuita. Catalogo = stime tipiche; Open Food Facts =
        community/etichetta; foto = solo candidati ImageNet (non misura
        nutrizione). Tutto modificabile prima del salvataggio.
      </p>

      {tab === 'search' ? (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field">
            Cerca alimento o prodotto
            <input
              type="search"
              value={query}
              placeholder="es. petto di pollo, yogurt…"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void runSearch()
                }
              }}
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={busy || query.trim().length < 2}
            onClick={() => void runSearch()}
          >
            {busy ? 'Cerco…' : 'Cerca stime gratis'}
          </Button>
        </div>
      ) : null}

      {tab === 'barcode' ? (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field">
            Codice a barre (EAN-8 / UPC / EAN-13)
            <input
              inputMode="numeric"
              value={barcode}
              placeholder="Solo cifre"
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void runBarcodeLookup(barcode)
                }
              }}
            />
          </label>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void runBarcodeLookup(barcode)}
            >
              Cerca su Open Food Facts
            </Button>
            <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
              Foto etichetta
              <input
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) =>
                  void onBarcodeFile(e.target.files?.[0] ?? null)
                }
              />
            </label>
            {isBarcodeDetectorAvailable() ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => void toggleLiveScan()}
              >
                {liveOn ? 'Stop fotocamera' : 'Scansiona live'}
              </Button>
            ) : null}
          </div>
          <video
            ref={videoRef}
            className="food-smart-assist__video"
            muted
            playsInline
            hidden={!liveOn}
          />
        </div>
      ) : null}

      {tab === 'plate' ? (
        <div className="stack" style={{ gap: 8 }}>
          <p className="muted tiny" style={{ margin: 0 }}>
            La fotografia resta sul dispositivo. Se confermi un alimento, useremo
            questa stessa foto come immagine (niente AI al posto della foto).
          </p>
          <label
            className="btn btn-secondary"
            style={{ cursor: 'pointer', width: 'fit-content' }}
          >
            Scatta / carica foto piatto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => void onPlateFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {platePreview ? (
            <img
              src={platePreview}
              alt="Anteprima piatto originale"
              className="food-smart-assist__plate"
            />
          ) : null}
          {detections.length > 0 ? (
            <ul className="list-plain tiny">
              {detections.map((d) => (
                <li key={d.labelEn}>
                  Etichetta: {d.labelIt}{' '}
                  <span className="muted">
                    ({Math.round(d.confidence * 100)}%)
                    {d.suggestion ? '' : ' · nessun match catalogo'}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="field error" role="alert" style={{ marginTop: 8 }}>
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="muted tiny" style={{ marginTop: 8 }}>
          {info}
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul className="food-smart-assist__results">
          {results.map((s) => {
            const checked = multi
              ? pickedKeys.has(s.key)
              : selectedKey === s.key
            return (
              <li key={s.key} className="food-smart-assist__result">
                <div className="food-smart-assist__result-main">
                  <label className="food-smart-assist__check">
                    <input
                      type={multi ? 'checkbox' : 'radio'}
                      name={multi ? undefined : 'food-smart-single'}
                      checked={checked}
                      onChange={() => togglePick(s.key)}
                    />
                    <span>
                      <strong>{s.name}</strong>
                      <br />
                      <span className="muted tiny">
                        {s.caloriesPer100g} kcal · P {s.proteinPer100g} · C{' '}
                        {s.carbsPer100g} · G {s.fatPer100g} {basisLabel(s)}
                        {s.isEstimate || s.source === 'plate_vision'
                          ? ' · stima'
                          : ''}
                      </span>
                    </span>
                  </label>
                  <Badge tone="neutral">{sourceLabel(s.source)}</Badge>
                </div>
                {multi ? (
                  <label className="field">
                    Quantità
                    <input
                      value={amounts[s.key] ?? '100 g'}
                      onChange={(e) =>
                        setAmounts((prev) => ({
                          ...prev,
                          [s.key]: e.target.value,
                        }))
                      }
                    />
                  </label>
                ) : (
                  <label className="field">
                    Quantità di riferimento (informativa)
                    <input
                      value={amounts[s.key] ?? '100 g'}
                      onChange={(e) =>
                        setAmounts((prev) => ({
                          ...prev,
                          [s.key]: e.target.value,
                        }))
                      }
                    />
                  </label>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}

      {results.length > 0 ? (
        <Button
          type="button"
          variant="primary"
          disabled={
            busy ||
            (multi ? pickedKeys.size === 0 : !selectedKey)
          }
          onClick={applySelection}
        >
          {multi
            ? `Aggiungi selezionati (${pickedKeys.size})`
            : 'Usa alimento selezionato'}
        </Button>
      ) : null}
    </div>
  )
}
