import { useMemo, useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { createMediaFromFile } from '../../lib/mediaLibrary/mediaRepository'
import { classifyStorageError } from '../../lib/mediaLibrary/mediaQuota'
import {
  FOOD_CATEGORIES,
  type FoodCategory,
  type FoodItem,
} from '../../lib/personalization/types'
import { MediaAssetField } from '../media/MediaAssetField'
import { Modal } from '../Modal'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { Badge } from '../ui/Badge'
import { LibraryMediaCard } from '../ui/LibraryMediaCard'
import { SectionHeader } from '../ui/SectionHeader'
import { ContentImageAssist } from './ContentImageAssist'
import { FoodSmartAssist } from './FoodSmartAssist'

const CATEGORY_LABELS: Record<FoodCategory, string> = {
  protein: 'Proteine',
  carb: 'Carboidrati',
  vegetable: 'Verdura',
  fruit: 'Frutta',
  dairy: 'Latticini',
  fat: 'Grassi',
  other: 'Altro',
}

type Draft = {
  id?: string
  name: string
  category: FoodCategory
  description: string
  caloriesPer100g: string
  proteinPer100g: string
  carbsPer100g: string
  fatPer100g: string
  mediaAssetId?: string
}

const emptyDraft = (): Draft => ({
  name: '',
  category: 'other',
  description: '',
  caloriesPer100g: '',
  proteinPer100g: '',
  carbsPer100g: '',
  fatPer100g: '',
  mediaAssetId: undefined,
})

function foodToDraft(f: FoodItem): Draft {
  return {
    id: f.id,
    name: f.name,
    category: f.category,
    description: f.description ?? '',
    caloriesPer100g: String(f.caloriesPer100g),
    proteinPer100g: String(f.proteinPer100g),
    carbsPer100g: String(f.carbsPer100g),
    fatPer100g: String(f.fatPer100g),
    mediaAssetId: f.mediaAssetId,
  }
}

export function FoodLibraryPanel() {
  const { state, upsertFoodItem, deleteFoodItem } = useAppState()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FoodCategory | 'all'>('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [errors, setErrors] = useState<string[]>([])
  const [success, setSuccess] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [plateLockedMedia, setPlateLockedMedia] = useState(false)

  const foods = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.userFoodLibrary
      .filter((f) => (category === 'all' ? true : f.category === category))
      .filter((f) => (q ? f.name.toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'))
  }, [state.userFoodLibrary, query, category])

  function openCreate() {
    setDraft(emptyDraft())
    setErrors([])
    setSuccess(null)
    setPlateLockedMedia(false)
    setEditorOpen(true)
  }

  function openEdit(f: FoodItem) {
    setDraft(foodToDraft(f))
    setErrors([])
    setSuccess(null)
    setPlateLockedMedia(Boolean(f.mediaAssetId))
    setEditorOpen(true)
  }

  function saveDraft() {
    const num = (s: string) => Number(s.replace(',', '.'))
    const result = upsertFoodItem({
      id: draft.id,
      name: draft.name,
      category: draft.category,
      description: draft.description.trim() || undefined,
      caloriesPer100g: num(draft.caloriesPer100g),
      proteinPer100g: num(draft.proteinPer100g),
      carbsPer100g: num(draft.carbsPer100g),
      fatPer100g: num(draft.fatPer100g),
      mediaAssetId: draft.mediaAssetId,
    })
    if (!result.ok) {
      setErrors(result.errors)
      setSuccess(null)
      return
    }
    setErrors([])
    setSuccess(draft.id ? 'Alimento aggiornato.' : 'Alimento creato.')
    setEditorOpen(false)
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const result = deleteFoodItem(deleteTarget.id)
    if (!result.ok) {
      const names = result.referencedBy.map((r) => r.name).join(', ')
      setDeleteError(
        `${result.errors[0]} Rimuovi o aggiorna prima: ${names}.`,
      )
      return
    }
    setDeleteTarget(null)
    setDeleteError(null)
    setSuccess('Alimento eliminato.')
  }

  return (
    <div className="stack">
      <section className="pw-card">
        <SectionHeader
          title="Alimenti personali"
          eyebrow="La tua libreria"
          meta={`${state.userFoodLibrary.length} elementi`}
        />
        <p className="lede">
          Puoi inserire i valori a mano oppure usare stima gratuita, barcode
          Open Food Facts e foto piatto on-device. Le stime vanno sempre
          verificate.
        </p>

        <div className="pw-library-toolbar">
          <label className="field">
            <span className="sr-only">Cerca alimento</span>
            <input
              type="search"
              placeholder="Cerca per nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cerca alimento per nome"
            />
          </label>
          <label className="field" style={{ flex: '0 1 140px' }}>
            <span className="sr-only">Filtra per categoria</span>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as FoodCategory | 'all')
              }
              aria-label="Filtra per categoria"
            >
              <option value="all">Tutte le categorie</option>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <Button variant="primary" onClick={openCreate}>
            Nuovo alimento
          </Button>
        </div>

        {success ? (
          <p className="ok tiny" role="status">
            {success}
          </p>
        ) : null}

        {foods.length === 0 ? (
          <EmptyState
            title="Nessun alimento"
            text={
              state.userFoodLibrary.length === 0
                ? 'Crea il primo alimento per usarlo nelle ricette personali.'
                : 'Nessun risultato con i filtri attuali.'
            }
            action={
              state.userFoodLibrary.length === 0 ? (
                <Button variant="primary" onClick={openCreate}>
                  Crea alimento
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="pw-library-grid">
            {foods.map((f) => (
              <li key={f.id}>
                <LibraryMediaCard
                  title={f.name}
                  mediaAssetId={f.mediaAssetId}
                  subtitle={CATEGORY_LABELS[f.category]}
                  meta={`${f.caloriesPer100g} kcal / 100 g · P ${f.proteinPer100g}g · C ${f.carbsPer100g}g · G ${f.fatPer100g}g`}
                  badge={
                    !f.mediaAssetId ? (
                      <Badge tone="partial">Senza foto</Badge>
                    ) : !f.description?.trim() ? (
                      <Badge tone="neutral">Senza note</Badge>
                    ) : undefined
                  }
                  onOpen={() => openEdit(f)}
                  actions={
                    <div className="pw-library-card__actions-split">
                      <Button variant="primary" onClick={() => openEdit(f)}>
                        Modifica
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setDeleteTarget(f)
                          setDeleteError(null)
                        }}
                      >
                        Elimina
                      </Button>
                    </div>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={editorOpen}
        title={draft.id ? 'Modifica alimento' : 'Nuovo alimento'}
        onClose={() => setEditorOpen(false)}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            saveDraft()
          }}
        >
          <label className="field">
            Nome
            <input
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              autoComplete="off"
            />
          </label>
          <label className="field">
            Categoria
            <select
              value={draft.category}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  category: e.target.value as FoodCategory,
                })
              }
            >
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Descrizione (facoltativa)
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </label>
          <p className="muted tiny" style={{ margin: 0 }}>
            Porzione di riferimento: valori nutrizionali per 100 g.
          </p>
          <FoodSmartAssist
            mode="food"
            onApply={(patch) => {
              setDraft((d) => ({
                ...d,
                name: patch.name || d.name,
                category: patch.category,
                description: patch.description,
                caloriesPer100g: patch.caloriesPer100g,
                proteinPer100g: patch.proteinPer100g,
                carbsPer100g: patch.carbsPer100g,
                fatPer100g: patch.fatPer100g,
              }))
              if (patch.plateImageFile) {
                void (async () => {
                  try {
                    const record = await createMediaFromFile(
                      patch.plateImageFile!,
                      {
                        source: 'upload',
                        replaceId: draft.mediaAssetId,
                      },
                    )
                    setDraft((d) => ({ ...d, mediaAssetId: record.id }))
                    setPlateLockedMedia(true)
                    setSuccess(
                      'Foto piatto originale associata come immagine alimento.',
                    )
                  } catch (e) {
                    setErrors([classifyStorageError(e).message])
                  }
                })()
              }
            }}
          />
          <ContentImageAssist
            kind="food"
            title={draft.name}
            description={draft.description}
            category={draft.category}
            mediaAssetId={draft.mediaAssetId}
            hasManualOrPlateImage={plateLockedMedia}
            onChange={(mediaAssetId) => {
              setDraft((d) => ({ ...d, mediaAssetId }))
              if (!mediaAssetId) setPlateLockedMedia(false)
            }}
          />
          <MediaAssetField
            label="Foto alimento (upload manuale)"
            mediaAssetId={draft.mediaAssetId}
            onChange={(mediaAssetId) => {
              setDraft({ ...draft, mediaAssetId })
              setPlateLockedMedia(Boolean(mediaAssetId))
            }}
          />
          <div className="grid-2">
            {(
              [
                ['caloriesPer100g', 'Calorie / 100 g'],
                ['proteinPer100g', 'Proteine g / 100 g'],
                ['carbsPer100g', 'Carboidrati g / 100 g'],
                ['fatPer100g', 'Grassi g / 100 g'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="field">
                {label}
                <input
                  inputMode="decimal"
                  required
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          {errors.length > 0 ? (
            <ul className="field error" role="alert">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          ) : null}
          <div className="row" style={{ gap: 8 }}>
            <Button type="submit" variant="primary">
              Salva
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditorOpen(false)}
            >
              Annulla
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteTarget != null}
        title="Eliminare l’alimento?"
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget ? (
          <div className="stack">
            <p className="lede">
              Stai per eliminare «{deleteTarget.name}». L’azione non è
              annullabile.
            </p>
            {deleteError ? (
              <p className="field error" role="alert">
                {deleteError}
              </p>
            ) : null}
            <div className="row" style={{ gap: 8 }}>
              <Button variant="danger" onClick={confirmDelete}>
                Elimina
              </Button>
              <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
                Annulla
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
