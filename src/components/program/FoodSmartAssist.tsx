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
}

type Props = {
  onApply: (patch: FoodDraftPatch) => void
  /** Se true, permette di applicare più suggerimenti (es. ricetta). */
  onApplyMany?: (items: FoodDraftPatch[]) => void
  compact?: boolean
}

function suggestionToPatch(s: FoodSuggestion): FoodDraftPatch {
  return {
    name: s.name,
    category: s.category,
    description: s.provenanceNote,
    caloriesPer100g: String(s.caloriesPer100g),
    proteinPer100g: String(s.proteinPer100g),
    carbsPer100g: String(s.carbsPer100g),
    fatPer100g: String(s.fatPer100g),
  }
}

function sourceLabel(source: FoodSuggestion['source']): string {
  switch (source) {
    case 'local_estimate':
      return 'Stima locale'
    case 'open_food_facts':
      return 'Open Food Facts'
    case 'barcode':
      return 'Barcode OFF'
    case 'plate_vision':
      return 'Foto piatto'
    default:
      return source
  }
}

export function FoodSmartAssist({ onApply, onApplyMany, compact }: Props) {
  const [tab, setTab] = useState<'search' | 'barcode' | 'plate'>('search')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [results, setResults] = useState<FoodSuggestion[]>([])
  const [barcode, setBarcode] = useState('')
  const [liveOn, setLiveOn] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const stopLiveRef = useRef<(() => void) | null>(null)
  const [platePreview, setPlatePreview] = useState<string | null>(null)
  const [detections, setDetections] = useState<PlateDetection[]>([])
  const [pickedKeys, setPickedKeys] = useState<Set<string>>(new Set())

  useEffect(() => {
    return () => {
      stopLiveRef.current?.()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (platePreview) URL.revokeObjectURL(platePreview)
    }
  }, [platePreview])

  async function runSearch() {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const { suggestions, remoteError } = await searchFoodSuggestions(query)
      setResults(suggestions)
      if (suggestions.length === 0) {
        setInfo('Nessun risultato. Prova un altro nome o il barcode.')
      } else if (remoteError) {
        setInfo(`Catalogo locale ok. Rete OFF: ${remoteError}`)
      }
    } finally {
      setBusy(false)
    }
  }

  async function runBarcodeLookup(code: string) {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const result = await lookupBarcode(code)
      if (!result.ok) {
        setError(result.error)
        setResults([])
        return
      }
      setResults([result.suggestion])
      setInfo('Prodotto trovato. Controlla i valori e applica.')
    } finally {
      setBusy(false)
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
    setBusy(true)
    setError(null)
    setInfo('Analisi on-device in corso (gratis, senza account)…')
    setDetections([])
    setPickedKeys(new Set())
    try {
      const result = await analyzePlateImage(file)
      if (!result.ok) {
        setError(result.error)
        setInfo(
          'Puoi comunque selezionare gli alimenti dal catalogo qui sotto mentre guardi la foto.',
        )
        setResults(listCatalogSuggestions(12))
        return
      }
      setDetections(result.detections)
      const fromVision = result.detections
        .map((d) => d.suggestion)
        .filter((s): s is FoodSuggestion => s != null)
      setResults(
        fromVision.length > 0 ? fromVision : listCatalogSuggestions(12),
      )
      setPickedKeys(new Set(fromVision.map((s) => s.key)))
      setInfo(
        result.detections.length === 0
          ? 'Nessun alimento riconosciuto con certezza. Seleziona dal catalogo guardando la foto.'
          : 'Stime dal riconoscimento. Spunta cosa c’è nel piatto e applica.',
      )
    } finally {
      setBusy(false)
    }
  }

  function togglePick(key: string) {
    setPickedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function applyOne(s: FoodSuggestion) {
    onApply(suggestionToPatch(s))
    setInfo(`Applicato: ${s.name} (${sourceLabel(s.source)}). Verifica i numeri.`)
  }

  function applyPicked() {
    const items = results.filter((r) => pickedKeys.has(r.key))
    if (items.length === 0) {
      setError('Seleziona almeno un alimento.')
      return
    }
    if (onApplyMany) {
      onApplyMany(items.map(suggestionToPatch))
      setInfo(`Applicati ${items.length} alimenti (stime).`)
      return
    }
    applyOne(items[0]!)
  }

  return (
    <div className={`food-smart-assist${compact ? ' food-smart-assist--compact' : ''}`}>
      <div className="food-smart-assist__tabs" role="tablist" aria-label="Inserimento assistito">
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
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="muted tiny" style={{ margin: '8px 0' }}>
        Tutto gratuito: catalogo locale, Open Food Facts e riconoscimento on-device.
        I valori sono stime o dati community — non una certificazione.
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
            Codice a barre
            <input
              inputMode="numeric"
              value={barcode}
              placeholder="EAN / UPC"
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
              disabled={busy || barcode.replace(/\D/g, '').length < 8}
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
                onChange={(e) => void onBarcodeFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {isBarcodeDetectorAvailable() ? (
              <Button type="button" variant="ghost" onClick={() => void toggleLiveScan()}>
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
          <label className="btn btn-secondary" style={{ cursor: 'pointer', width: 'fit-content' }}>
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
              alt="Anteprima piatto"
              className="food-smart-assist__plate"
            />
          ) : null}
          {detections.length > 0 ? (
            <ul className="list-plain tiny">
              {detections.map((d) => (
                <li key={d.labelEn}>
                  {d.labelIt}{' '}
                  <span className="muted">
                    ({Math.round(d.confidence * 100)}%)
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
            const multi = tab === 'plate' || Boolean(onApplyMany)
            const checked = pickedKeys.has(s.key)
            return (
              <li key={s.key} className="food-smart-assist__result">
                <div className="food-smart-assist__result-main">
                  {multi ? (
                    <label className="food-smart-assist__check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePick(s.key)}
                      />
                      <span>
                        <strong>{s.name}</strong>
                        <br />
                        <span className="muted tiny">
                          {s.caloriesPer100g} kcal · P {s.proteinPer100g} · C{' '}
                          {s.carbsPer100g} · G {s.fatPer100g} / 100 g
                        </span>
                      </span>
                    </label>
                  ) : (
                    <div>
                      <strong>{s.name}</strong>
                      <br />
                      <span className="muted tiny">
                        {s.caloriesPer100g} kcal · P {s.proteinPer100g} · C{' '}
                        {s.carbsPer100g} · G {s.fatPer100g} / 100 g
                      </span>
                    </div>
                  )}
                  <Badge tone="neutral">{sourceLabel(s.source)}</Badge>
                </div>
                {!multi ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => applyOne(s)}
                  >
                    Usa questi valori
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}

      {(tab === 'plate' || onApplyMany) && results.length > 0 ? (
        <Button
          type="button"
          variant="primary"
          disabled={busy || pickedKeys.size === 0}
          onClick={applyPicked}
        >
          Applica selezionati ({pickedKeys.size})
        </Button>
      ) : null}
    </div>
  )
}
