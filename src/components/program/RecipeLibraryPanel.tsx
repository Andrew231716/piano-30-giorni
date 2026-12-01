import { useMemo, useRef, useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import {
  computeRecipeNutritionFromFoods,
} from '../../lib/personalization/foodNutrition'
import type {
  UserRecipe,
  UserRecipeIngredient,
  UserRecipeStatus,
} from '../../lib/personalization/types'
import {
  captureBaseline,
  isDirtyAgainstBaseline,
} from '../../lib/ux/dirtySnapshot'
import { MediaAssetField } from '../media/MediaAssetField'
import { Modal } from '../Modal'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { Expandable } from '../ui/Expandable'
import { LibraryMediaCard } from '../ui/LibraryMediaCard'
import { SectionHeader } from '../ui/SectionHeader'
import { UnsavedChangesDialog } from '../ui/UnsavedChangesDialog'
import { createMediaFromFile } from '../../lib/mediaLibrary/mediaRepository'
import { classifyStorageError } from '../../lib/mediaLibrary/mediaQuota'
import {
  mergeStagedFoods,
  resolveStagedAgainstLibrary,
  suggestionToStaged,
} from '../../lib/foodAssist/recipeStaging'
import type { StagedFoodDraft } from '../../lib/foodAssist/types'
import type { FoodDraftPatch } from './FoodSmartAssist'
import { ContentImageAssist } from './ContentImageAssist'
import { FoodSmartAssist } from './FoodSmartAssist'

const EDITOR_STEPS = [
  { id: 'info', label: 'Generale' },
  { id: 'ingredients', label: 'Ingredienti' },
  { id: 'steps', label: 'Preparazione' },
  { id: 'media', label: 'Immagine' },
  { id: 'publish', label: 'Riepilogo' },
] as const

type EditorStepId = (typeof EDITOR_STEPS)[number]['id']

const COMPLETENESS_IT: Record<string, string> = {
  complete: 'Dati completi',
  partial: 'Dati parziali',
  missing: 'Dati non disponibili',
  incomplete: 'Dati incompleti',
}

type Draft = {
  id?: string
  name: string
  description: string
  category: string
  servings: string
  prepMinutes: string
  ingredients: UserRecipeIngredient[]
  steps: string[]
  status: UserRecipeStatus
  mediaAssetId?: string
  /** Macro dichiarati manualmente (usati se calcolo incompleto / bozza). */
  macrosKcal: string
  macrosProtein: string
  macrosCarbs: string
  macrosFat: string
  useComputedMacros: boolean
}

const emptyDraft = (): Draft => ({
  name: '',
  description: '',
  category: 'personale',
  servings: '1',
  prepMinutes: '10',
  ingredients: [{ name: '', amount: '100 g' }],
  steps: [''],
  status: 'draft',
  mediaAssetId: undefined,
  macrosKcal: '',
  macrosProtein: '',
  macrosCarbs: '',
  macrosFat: '',
  useComputedMacros: true,
})

function recipeToDraft(r: UserRecipe): Draft {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    category: r.category,
    servings: String(r.servings),
    prepMinutes: String(r.prepMinutes),
    ingredients: r.ingredients.map((i) => ({ ...i })),
    steps: [...r.steps],
    status: r.status,
    mediaAssetId: r.mediaAssetId,
    macrosKcal: String(r.macros.kcal),
    macrosProtein: String(r.macros.proteinG),
    macrosCarbs: String(r.macros.carbsG),
    macrosFat: String(r.macros.fatG),
    useComputedMacros: false,
  }
}

const STATUS_LABEL: Record<UserRecipeStatus, string> = {
  draft: 'Bozza',
  active: 'Pubblicata',
  archived: 'Archiviata',
}

export function RecipeLibraryPanel() {
  const {
    state,
    upsertUserRecipe,
    duplicateUserRecipe,
    setUserRecipeStatus,
    upsertFoodItem,
  } = useAppState()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<UserRecipeStatus | 'all'>(
    'all',
  )
  const [editorOpen, setEditorOpen] = useState(false)
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false)
  const [editorStep, setEditorStep] = useState<EditorStepId>('info')
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [errors, setErrors] = useState<string[]>([])
  const [success, setSuccess] = useState<string | null>(null)
  const [stagedFoods, setStagedFoods] = useState<StagedFoodDraft[]>([])
  const [plateImageFile, setPlateImageFile] = useState<File | null>(null)
  const [plateMediaLocked, setPlateMediaLocked] = useState(false)
  const draftBaselineRef = useRef('')

  const foodsById = useMemo(
    () => new Map(state.userFoodLibrary.map((f) => [f.id, f])),
    [state.userFoodLibrary],
  )

  const nutrition = useMemo(
    () =>
      computeRecipeNutritionFromFoods(
        draft.ingredients.filter((i) => i.name.trim()),
        foodsById,
        Number(draft.servings) || 1,
      ),
    [draft.ingredients, draft.servings, foodsById],
  )

  const recipes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.userRecipeLibrary
      .filter((r) =>
        statusFilter === 'all' ? true : r.status === statusFilter,
      )
      .filter((r) => (q ? r.name.toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'))
  }, [state.userRecipeLibrary, query, statusFilter])

  function openCreate() {
    const next = emptyDraft()
    setDraft(next)
    draftBaselineRef.current = captureBaseline(next)
    setErrors([])
    setStagedFoods([])
    setPlateImageFile(null)
    setPlateMediaLocked(false)
    setConfirmCloseOpen(false)
    setEditorStep('info')
    setEditorOpen(true)
  }

  function openEdit(r: UserRecipe) {
    const next = recipeToDraft(r)
    setDraft(next)
    draftBaselineRef.current = captureBaseline(next)
    setErrors([])
    setStagedFoods([])
    setPlateImageFile(null)
    setPlateMediaLocked(Boolean(r.mediaAssetId))
    setConfirmCloseOpen(false)
    setEditorStep('info')
    setEditorOpen(true)
  }

  function isEditorDirty(): boolean {
    return isDirtyAgainstBaseline(draft, draftBaselineRef.current)
  }

  function requestCloseEditor() {
    if (!editorOpen) return
    if (!isEditorDirty()) {
      discardEditor()
      return
    }
    setConfirmCloseOpen(true)
  }

  function discardEditor() {
    setConfirmCloseOpen(false)
    setEditorOpen(false)
    setDraft(emptyDraft())
    draftBaselineRef.current = ''
    setErrors([])
    setStagedFoods([])
    setPlateImageFile(null)
    setPlateMediaLocked(false)
    setEditorStep('info')
  }

  function stagePatches(patches: FoodDraftPatch[]) {
    const incoming = patches.map((p) =>
      suggestionToStaged(
        {
          key: `patch:${p.name}`,
          name: p.name,
          category: p.category,
          caloriesPer100g: Number(p.caloriesPer100g.replace(',', '.')),
          proteinPer100g: Number(p.proteinPer100g.replace(',', '.')),
          carbsPer100g: Number(p.carbsPer100g.replace(',', '.')),
          fatPer100g: Number(p.fatPer100g.replace(',', '.')),
          source: 'local_estimate',
          provenanceNote: p.description,
          plateImageFile: p.plateImageFile,
          isEstimate: p.isEstimate,
          nutritionBasis: p.nutritionBasis,
        },
        p.amount ?? '100 g',
      ),
    )
    const plate = patches.find((p) => p.plateImageFile)?.plateImageFile
    if (plate) setPlateImageFile(plate)
    setStagedFoods((prev) => mergeStagedFoods(prev, incoming))
    setDraft((d) => {
      const existingNames = new Set(
        d.ingredients.map((i) => i.name.trim().toLowerCase()).filter(Boolean),
      )
      const added = incoming
        .filter((s) => !existingNames.has(s.name.trim().toLowerCase()))
        .map((s) => ({
          name: s.name,
          amount: s.amount,
          // Collegamento reale solo al salvataggio ricetta (H4).
          foodItemId: undefined,
        }))
      return {
        ...d,
        ingredients: [
          ...d.ingredients.filter((i) => i.name.trim() || i.foodItemId),
          ...added,
        ],
      }
    })
    setErrors([])
    setSuccess(
      `In staging: ${incoming.length} alimenti. Verranno creati solo al salvataggio della ricetta.`,
    )
  }

  const completenessLabel =
    COMPLETENESS_IT[nutrition.completeness] ??
    `Stato nutrizionale: ${nutrition.completeness}`

  function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
    const next = [...list]
    const j = index + dir
    if (j < 0 || j >= next.length) return list
    const tmp = next[index]
    next[index] = next[j]
    next[j] = tmp
    return next
  }

  function buildMacros() {
    if (draft.useComputedMacros && nutrition.completeness === 'complete') {
      // Persisti per porzione: i totali giornalieri trattano meal.macros come dose.
      return nutrition.perServing
    }
    return {
      kcal: Number(draft.macrosKcal.replace(',', '.')),
      proteinG: Number(draft.macrosProtein.replace(',', '.')),
      carbsG: Number(draft.macrosCarbs.replace(',', '.')),
      fatG: Number(draft.macrosFat.replace(',', '.')),
    }
  }

  async function save(status: UserRecipeStatus) {
    const errs: string[] = []
    let mediaAssetId = draft.mediaAssetId
    let sharedPlateMediaId: string | undefined

    // Foto piatto originale → Media Library (riuso stesso asset).
    if (plateImageFile && !mediaAssetId) {
      try {
        const record = await createMediaFromFile(plateImageFile, {
          source: 'upload',
        })
        mediaAssetId = record.id
        sharedPlateMediaId = record.id
        setPlateMediaLocked(true)
      } catch (e) {
        errs.push(classifyStorageError(e).message)
      }
    }

    const resolved = resolveStagedAgainstLibrary(
      stagedFoods,
      state.userFoodLibrary,
    )
    const idByName = new Map<string, string>()
    for (const s of resolved) {
      const key = s.name.trim().toLowerCase()
      if (s.existingFoodItemId) {
        idByName.set(key, s.existingFoodItemId)
        continue
      }
      let foodMedia = sharedPlateMediaId
      if (!foodMedia && s.plateImageFile) {
        try {
          const record = await createMediaFromFile(s.plateImageFile, {
            source: 'upload',
          })
          foodMedia = record.id
          sharedPlateMediaId = record.id
          if (!mediaAssetId) mediaAssetId = record.id
        } catch (e) {
          errs.push(classifyStorageError(e).message)
        }
      }
      const created = upsertFoodItem({
        name: s.name,
        category: s.category,
        description: s.description,
        caloriesPer100g: s.caloriesPer100g,
        proteinPer100g: s.proteinPer100g,
        carbsPer100g: s.carbsPer100g,
        fatPer100g: s.fatPer100g,
        mediaAssetId: foodMedia,
      })
      if (!created.ok) {
        errs.push(...created.errors)
        continue
      }
      idByName.set(key, created.value.id)
    }

    const linkedIngredients = draft.ingredients
      .filter((i) => i.name.trim())
      .map((i) => {
        const key = i.name.trim().toLowerCase()
        return {
          name: i.name.trim(),
          amount: i.amount.trim(),
          foodItemId: i.foodItemId ?? idByName.get(key),
        }
      })

    // Ricalcolo completezza con id appena creati non è nel memo: per active richiedi link.
    const allLinked = linkedIngredients.every((i) => i.foodItemId)
    if (
      draft.useComputedMacros &&
      !allLinked &&
      nutrition.completeness !== 'complete'
    ) {
      setErrors([
        'Calcolo da alimenti incompleto: collega tutti gli ingredienti a un FoodItem con quantità in grammi, oppure inserisci i macro dichiarati e disattiva il calcolo automatico.',
        ...errs,
      ])
      return
    }
    if (status === 'active' && !allLinked) {
      setErrors([
        'Una ricetta attiva richiede calcolo nutrizionale completo da alimenti collegati (nessun dato inventato). Completa i collegamenti oppure lascia la ricetta in bozza.',
        ...errs,
      ])
      return
    }
    if (errs.length && status === 'active') {
      setErrors(errs)
      return
    }

    const macros = buildMacros()
    const result = upsertUserRecipe({
      id: draft.id,
      name: draft.name,
      description: draft.description,
      category: draft.category,
      servings: Number(draft.servings),
      prepMinutes: Number(draft.prepMinutes),
      ingredients: linkedIngredients,
      steps: draft.steps.map((s) => s.trim()).filter(Boolean),
      macros,
      status,
      mediaAssetId,
    })
    if (!result.ok) {
      setErrors([...errs, ...result.errors])
      return
    }
    setErrors(errs)
    setStagedFoods([])
    setPlateImageFile(null)
    setDraft((d) => ({ ...d, mediaAssetId, ingredients: linkedIngredients }))
    setSuccess(
      status === 'draft'
        ? 'Bozza salvata.'
        : status === 'active'
          ? 'Ricetta pubblicata.'
          : 'Ricetta aggiornata.',
    )
    draftBaselineRef.current = captureBaseline({
      ...draft,
      mediaAssetId,
      ingredients: linkedIngredients,
    })
    setConfirmCloseOpen(false)
    setEditorOpen(false)
    setDraft(emptyDraft())
    draftBaselineRef.current = ''
    setEditorStep('info')
  }

  return (
    <div className="stack">
      <section className="pw-card">
        <SectionHeader
          title="Ricette personali"
          eyebrow="La tua cucina"
          meta={`${state.userRecipeLibrary.length} ricette`}
        />
        <p className="lede">
          Crea ricette con ingredienti dalla libreria alimenti. I valori
          nutrizionali si calcolano solo da dati verificati.
        </p>

        <div className="pw-library-toolbar">
          <label className="field">
            <span className="sr-only">Cerca ricetta</span>
            <input
              type="search"
              placeholder="Cerca per nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cerca ricetta per nome"
            />
          </label>
          <label className="field" style={{ flex: '0 1 140px' }}>
            <span className="sr-only">Stato</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as UserRecipeStatus | 'all')
              }
              aria-label="Filtra per stato"
            >
              <option value="all">Tutti gli stati</option>
              <option value="draft">Bozze</option>
              <option value="active">Pubblicate</option>
              <option value="archived">Archiviate</option>
            </select>
          </label>
          <Button variant="primary" onClick={openCreate}>
            Nuova ricetta
          </Button>
        </div>

        {success ? (
          <p className="ok tiny" role="status">
            {success}
          </p>
        ) : null}

        {recipes.length === 0 ? (
          <EmptyState
            title="Nessuna ricetta"
            text={
              state.userRecipeLibrary.length === 0
                ? 'Crea una ricetta personale da usare nei pasti del giorno.'
                : 'Nessun risultato con i filtri attuali.'
            }
            action={
              state.userRecipeLibrary.length === 0 ? (
                <Button variant="primary" onClick={openCreate}>
                  Crea ricetta
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="pw-library-grid">
            {recipes.map((r) => (
              <li key={r.id}>
                <LibraryMediaCard
                  title={r.name}
                  mediaAssetId={r.mediaAssetId}
                  subtitle={`${r.category} · ${r.servings} porz. · ${r.prepMinutes} min`}
                  meta={
                    r.status === 'active'
                      ? `~${r.macros.kcal} kcal (dichiarate/calcolate)`
                      : 'Macro non presentati come verificati al 100% in bozza'
                  }
                  badge={
                    <Badge
                      tone={
                        r.status === 'active'
                          ? 'ok'
                          : r.status === 'draft'
                            ? 'partial'
                            : 'neutral'
                      }
                    >
                      {STATUS_LABEL[r.status]}
                    </Badge>
                  }
                  onOpen={() => openEdit(r)}
                  actions={
                    <>
                      <Button variant="primary" onClick={() => openEdit(r)}>
                        Modifica
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          const res = duplicateUserRecipe(r.id)
                          setSuccess(
                            res.ok ? 'Copia creata come bozza.' : res.errors[0],
                          )
                        }}
                      >
                        Duplica
                      </Button>
                      {r.status !== 'archived' ? (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            const res = setUserRecipeStatus(r.id, 'archived')
                            setSuccess(
                              res.ok ? 'Ricetta archiviata.' : res.errors[0],
                            )
                          }}
                        >
                          Archivia
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            const res = setUserRecipeStatus(r.id, 'draft')
                            setSuccess(
                              res.ok
                                ? 'Ripristinata come bozza.'
                                : res.errors[0],
                            )
                          }}
                        >
                          Ripristina
                        </Button>
                      )}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={editorOpen}
        title={draft.id ? 'Modifica ricetta' : 'Nuova ricetta'}
        onClose={confirmCloseOpen ? () => undefined : requestCloseEditor}
        size="wide"
      >
        <div className="stack">
          <div className="pw-stepper-progress" aria-live="polite">
            Passo{' '}
            {EDITOR_STEPS.findIndex((s) => s.id === editorStep) + 1} di{' '}
            {EDITOR_STEPS.length}
          </div>
          <ol className="pw-stepper" aria-label="Passaggi editor ricetta">
            {EDITOR_STEPS.map((step) => (
              <li key={step.id}>
                <button
                  type="button"
                  className={`pw-stepper__btn${editorStep === step.id ? ' is-active' : ''}`}
                  aria-current={editorStep === step.id ? 'step' : undefined}
                  onClick={() => setEditorStep(step.id)}
                >
                  {step.label}
                </button>
              </li>
            ))}
          </ol>

          <div
            className="stack"
            id="recipe-step-info"
            hidden={editorStep !== 'info'}
          >
          <label className="field">
            Nome
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              required
            />
          </label>
          <label className="field">
            Descrizione
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </label>
          <div className="grid-2">
            <label className="field">
              Categoria
              <input
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value })
                }
              />
            </label>
            <label className="field">
              Porzioni
              <input
                inputMode="numeric"
                value={draft.servings}
                onChange={(e) =>
                  setDraft({ ...draft, servings: e.target.value })
                }
              />
            </label>
            <label className="field">
              Durata (min)
              <input
                inputMode="numeric"
                value={draft.prepMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, prepMinutes: e.target.value })
                }
              />
            </label>
          </div>
            <Button variant="secondary" onClick={() => setEditorStep('ingredients')}>
              Continua: Ingredienti
            </Button>
            </div>

          <fieldset
            className="pw-fieldset"
            id="recipe-step-ingredients"
            hidden={editorStep !== 'ingredients'}
          >
            <legend>Ingredienti</legend>
            {draft.ingredients.map((ing, index) => (
              <div key={index} className="pw-ingredient-row">
                <label className="field">
                  Nome
                  <input
                    value={ing.name}
                    onChange={(e) => {
                      const ingredients = [...draft.ingredients]
                      ingredients[index] = {
                        ...ing,
                        name: e.target.value,
                      }
                      setDraft({ ...draft, ingredients })
                    }}
                  />
                </label>
                <label className="field">
                  Quantità
                  <input
                    value={ing.amount}
                    placeholder="es. 150 g"
                    onChange={(e) => {
                      const ingredients = [...draft.ingredients]
                      ingredients[index] = {
                        ...ing,
                        amount: e.target.value,
                      }
                      setDraft({ ...draft, ingredients })
                    }}
                  />
                </label>
                <label className="field">
                  Alimento collegato
                  <select
                    value={ing.foodItemId ?? ''}
                    onChange={(e) => {
                      const foodItemId = e.target.value || undefined
                      const food = foodItemId
                        ? foodsById.get(foodItemId)
                        : undefined
                      const ingredients = [...draft.ingredients]
                      ingredients[index] = {
                        ...ing,
                        foodItemId,
                        name: food?.name ?? ing.name,
                      }
                      setDraft({ ...draft, ingredients })
                    }}
                  >
                    <option value="">— Nessuno (non verificato) —</option>
                    {state.userFoodLibrary.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="row" style={{ gap: 4 }}>
                  <Button
                    variant="ghost"
                    aria-label="Sposta su"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        ingredients: moveItem(draft.ingredients, index, -1),
                      })
                    }
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label="Sposta giù"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        ingredients: moveItem(draft.ingredients, index, 1),
                      })
                    }
                  >
                    ↓
                  </Button>
                  <Button
                    variant="danger"
                    aria-label="Rimuovi ingrediente"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        ingredients: draft.ingredients.filter(
                          (_, i) => i !== index,
                        ),
                      })
                    }
                  >
                    ×
                  </Button>
                </div>
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                setDraft({
                  ...draft,
                  ingredients: [
                    ...draft.ingredients,
                    { name: '', amount: '100 g' },
                  ],
                })
              }
            >
              Aggiungi ingrediente
            </Button>

            <div className="pw-card pw-card--quiet" style={{ marginTop: 12 }}>
              <p className="muted tiny" style={{ marginTop: 0 }}>
                Assistenza gratuita in staging: gli alimenti vengono creati solo
                al salvataggio della ricetta. Annullando non restano orfani.
                Regola le quantità (default 100 g).
              </p>
              {stagedFoods.length > 0 ? (
                <p className="muted tiny">
                  In staging: {stagedFoods.map((s) => s.name).join(', ')}
                </p>
              ) : null}
              <FoodSmartAssist
                compact
                mode="recipe"
                onApply={(patch) => stagePatches([patch])}
                onApplyMany={(patches) => stagePatches(patches)}
              />
            </div>

            <div className="btn-row" style={{ marginTop: 10 }}>
              <Button variant="ghost" onClick={() => setEditorStep('info')}>
                Indietro
              </Button>
              <Button variant="secondary" onClick={() => setEditorStep('steps')}>
                Continua: Preparazione
              </Button>
            </div>
          </fieldset>

          <fieldset
            className="pw-fieldset"
            id="recipe-step-steps"
            hidden={editorStep !== 'steps'}
          >
            <legend>Preparazione</legend>
            {draft.steps.map((step, index) => (
              <div key={index} className="row" style={{ gap: 6, alignItems: 'flex-start' }}>
                <label className="field" style={{ flex: 1 }}>
                  Passo {index + 1}
                  <textarea
                    rows={2}
                    value={step}
                    onChange={(e) => {
                      const steps = [...draft.steps]
                      steps[index] = e.target.value
                      setDraft({ ...draft, steps })
                    }}
                  />
                </label>
                <div className="row" style={{ gap: 4 }}>
                  <Button
                    variant="ghost"
                    aria-label="Sposta passo su"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        steps: moveItem(draft.steps, index, -1),
                      })
                    }
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label="Sposta passo giù"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        steps: moveItem(draft.steps, index, 1),
                      })
                    }
                  >
                    ↓
                  </Button>
                  <Button
                    variant="danger"
                    aria-label="Rimuovi passo"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        steps: draft.steps.filter((_, i) => i !== index),
                      })
                    }
                  >
                    ×
                  </Button>
                </div>
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                setDraft({ ...draft, steps: [...draft.steps, ''] })
              }
            >
              Aggiungi passo
            </Button>
            <div className="btn-row" style={{ marginTop: 10 }}>
              <Button variant="ghost" onClick={() => setEditorStep('ingredients')}>
                Indietro
              </Button>
              <Button variant="secondary" onClick={() => setEditorStep('media')}>
                Continua: Immagine
              </Button>
            </div>
          </fieldset>

            <div
              className="stack"
              id="recipe-step-media"
              hidden={editorStep !== 'media'}
            >
              <p className="muted tiny">
                Se hai analizzato una foto piatto, quella stessa foto può
                diventare l’immagine della ricetta al salvataggio. Altrimenti
                carica o crea una composizione Premium.
              </p>
              {plateImageFile ? (
                <p className="ok tiny">
                  Foto piatto in coda: verrà salvata in Media Library al
                  salvataggio (senza generazione AI sostitutiva).
                </p>
              ) : null}
              <ContentImageAssist
                kind="recipe"
                title={draft.name}
                description={draft.description}
                ingredients={draft.ingredients.map((i) => i.name).filter(Boolean)}
                mediaAssetId={draft.mediaAssetId}
                hasManualOrPlateImage={plateMediaLocked || Boolean(plateImageFile)}
                onChange={(mediaAssetId) => {
                  setDraft({ ...draft, mediaAssetId })
                  setPlateMediaLocked(Boolean(mediaAssetId))
                }}
              />
              <MediaAssetField
                label="Foto ricetta (upload manuale)"
                mediaAssetId={draft.mediaAssetId}
                onChange={(mediaAssetId) => {
                  setDraft({ ...draft, mediaAssetId })
                  setPlateMediaLocked(Boolean(mediaAssetId))
                }}
              />
              <div className="btn-row">
                <Button variant="ghost" onClick={() => setEditorStep('steps')}>
                  Indietro
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setEditorStep('publish')}
                >
                  Continua: Riepilogo
                </Button>
              </div>
            </div>

            <div
              className="stack"
              id="recipe-step-publish"
              hidden={editorStep !== 'publish'}
            >
          <section className="pw-card" style={{ margin: 0 }}>
            <h3 className="pw-section-header__title" style={{ fontSize: '1.05rem' }}>
              Riepilogo nutrizionale
            </h3>
            <p className="muted tiny">
              {completenessLabel} · alimenti collegati{' '}
              {nutrition.linkedCount}/{nutrition.totalCount}
            </p>
            {nutrition.completeness !== 'complete' ? (
              <p className="warn tiny" role="status">
                Calcolo incompleto: non presentare questi totali come dati
                verificati al 100%.
              </p>
            ) : (
              <p className="ok tiny">
                Totale ricetta (calcolato): ~{nutrition.totals.kcal} kcal · P{' '}
                {nutrition.totals.proteinG}g · C {nutrition.totals.carbsG}g · G{' '}
                {nutrition.totals.fatG}g
                {Number(draft.servings) > 1
                  ? ` · per porzione ~${nutrition.perServing.kcal} kcal`
                  : ''}
              </p>
            )}
            <label className="row" style={{ gap: 8, alignItems: 'center' }}>
              <input
                type="checkbox"
                checked={draft.useComputedMacros}
                onChange={(e) =>
                  setDraft({ ...draft, useComputedMacros: e.target.checked })
                }
              />
              Usa macro calcolati dagli alimenti collegati (solo se completi)
            </label>
            {!draft.useComputedMacros || nutrition.completeness !== 'complete' ? (
              <div className="grid-2">
                {(
                  [
                    ['macrosKcal', 'kcal (ricetta)'],
                    ['macrosProtein', 'Proteine g'],
                    ['macrosCarbs', 'Carboidrati g'],
                    ['macrosFat', 'Grassi g'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="field">
                    {label}
                    <input
                      inputMode="decimal"
                      value={draft[key]}
                      onChange={(e) =>
                        setDraft({ ...draft, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
            ) : null}
            <Expandable title="Dettaglio per ingrediente" defaultOpen={false}>
              <ul className="list-plain muted tiny">
                {nutrition.lines.map((line, i) => (
                  <li key={`${line.ingredient.name}-${i}`}>
                    {line.ingredient.name || '—'}: {line.note}
                  </li>
                ))}
              </ul>
            </Expandable>
          </section>

          {errors.length > 0 ? (
            <ul className="field error" role="alert">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          ) : null}

          <div className="btn-row">
            <Button variant="ghost" onClick={() => setEditorStep('media')}>
              Indietro
            </Button>
            <Button variant="primary" onClick={() => void save('active')}>
              Conferma pubblicazione
            </Button>
          </div>
            </div>

          {errors.length > 0 && editorStep !== 'publish' ? (
            <ul className="field error" role="alert">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          ) : null}

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => void save('draft')}>
              Salva bozza
            </Button>
            {editorStep !== 'publish' ? (
              <Button
                variant="primary"
                onClick={() => setEditorStep('publish')}
              >
                Vai a pubblicazione
              </Button>
            ) : null}
            <Button variant="ghost" onClick={requestCloseEditor}>
              Chiudi
            </Button>
          </div>
        </div>
      </Modal>

      <UnsavedChangesDialog
        open={confirmCloseOpen}
        message="La ricetta ha modifiche non salvate. Se esci ora andranno perse."
        onDiscard={discardEditor}
        onContinue={() => setConfirmCloseOpen(false)}
      />
    </div>
  )
}
