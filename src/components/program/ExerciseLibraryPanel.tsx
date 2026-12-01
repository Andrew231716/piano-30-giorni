import { useMemo, useRef, useState } from 'react'
import type { ExerciseConstraint } from '../../content/programTypes'
import { useAppState } from '../../context/AppStateContext'
import { explainExerciseNotExecutable } from '../../lib/personalization/exerciseValidation'
import {
  USER_EXERCISE_CATEGORIES,
  type UserExercise,
  type UserExerciseCategory,
  type UserExerciseDifficulty,
  type UserExerciseStatus,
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
import { LibraryMediaCard } from '../ui/LibraryMediaCard'
import { MediaImage } from '../ui/MediaImage'
import { SectionHeader } from '../ui/SectionHeader'
import { UnsavedChangesDialog } from '../ui/UnsavedChangesDialog'

const CONSTRAINT_LABELS: Record<string, string> = {
  'no-jump': 'Niente salti',
  'no-load': 'Niente carichi',
  'no-twist': 'Niente torsioni',
  'no-crunch': 'Niente crunch',
  'no-run': 'Niente corsa',
  'bodyweight-only': 'Solo corpo libero',
}

const ALL_CONSTRAINTS: ExerciseConstraint[] = [
  'no-jump',
  'no-load',
  'no-twist',
  'no-crunch',
  'no-run',
  'bodyweight-only',
]

const CATEGORY_LABELS: Record<UserExerciseCategory, string> = {
  mobilita: 'Mobilità',
  forza: 'Forza blanda',
  respirazione: 'Respirazione',
  equilibrio: 'Equilibrio',
  recupero: 'Recupero',
  altro: 'Altro',
}

const STATUS_LABEL: Record<UserExerciseStatus, string> = {
  draft: 'Bozza',
  pending_review: 'In revisione',
  active: 'Attivo',
  archived: 'Archiviato',
}

const STATUS_TONE: Record<
  UserExerciseStatus,
  'neutral' | 'partial' | 'ok' | 'danger'
> = {
  draft: 'neutral',
  pending_review: 'partial',
  active: 'ok',
  archived: 'danger',
}

type Draft = {
  id?: string
  name: string
  description: string
  instructions: string[]
  startingPosition: string
  durationMinutes: string
  sets: string
  reps: string
  restSeconds: string
  equipment: string
  difficulty: UserExerciseDifficulty
  category: UserExerciseCategory
  notes: string
  limitations: string
  safetyNotes: string[]
  constraintsRespected: ExerciseConstraint[]
  mediaAssetId?: string
}

const emptyDraft = (): Draft => ({
  name: '',
  description: '',
  instructions: [''],
  startingPosition: '',
  durationMinutes: '',
  sets: '',
  reps: '',
  restSeconds: '',
  equipment: 'nessuna',
  difficulty: 'facile',
  category: 'altro',
  notes: '',
  limitations: '',
  safetyNotes: [''],
  constraintsRespected: [...ALL_CONSTRAINTS],
  mediaAssetId: undefined,
})

function exerciseToDraft(ex: UserExercise): Draft {
  return {
    id: ex.id,
    name: ex.name,
    description: ex.description,
    instructions: ex.instructions.length ? [...ex.instructions] : [''],
    startingPosition: ex.startingPosition ?? '',
    durationMinutes:
      ex.durationMinutes != null ? String(ex.durationMinutes) : '',
    sets: ex.sets != null ? String(ex.sets) : '',
    reps: ex.reps ?? '',
    restSeconds: ex.restSeconds != null ? String(ex.restSeconds) : '',
    equipment: ex.equipment,
    difficulty: ex.difficulty,
    category: ex.category ?? 'altro',
    notes: ex.notes ?? '',
    limitations: ex.limitations ?? '',
    safetyNotes: ex.safetyNotes.length ? [...ex.safetyNotes] : [''],
    constraintsRespected: [...ex.constraintsRespected],
    mediaAssetId: ex.mediaAssetId,
  }
}

function parseOptionalNumber(s: string): number | undefined {
  const t = s.trim()
  if (!t) return undefined
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : Number.NaN
}

export function ExerciseLibraryPanel() {
  const {
    state,
    upsertUserExercise,
    duplicateUserExerciseById,
    submitUserExerciseReview,
    activateUserExerciseById,
    archiveUserExerciseById,
    reopenUserExerciseById,
    deleteUserExercise,
  } = useAppState()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<UserExerciseStatus | 'all'>(
    'all',
  )
  const [categoryFilter, setCategoryFilter] = useState<
    UserExerciseCategory | 'all'
  >('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [detail, setDetail] = useState<UserExercise | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [success, setSuccess] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UserExercise | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const draftBaselineRef = useRef('')

  const exercises = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.userExerciseLibrary
      .filter((e) =>
        statusFilter === 'all' ? true : e.status === statusFilter,
      )
      .filter((e) =>
        categoryFilter === 'all'
          ? true
          : (e.category ?? 'altro') === categoryFilter,
      )
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'))
  }, [state.userExerciseLibrary, query, statusFilter, categoryFilter])

  function openCreate() {
    const next = emptyDraft()
    setDraft(next)
    draftBaselineRef.current = captureBaseline(next)
    setErrors([])
    setSuccess(null)
    setConfirmCloseOpen(false)
    setEditorOpen(true)
  }

  function openEdit(ex: UserExercise) {
    const next = exerciseToDraft(ex)
    setDraft(next)
    draftBaselineRef.current = captureBaseline(next)
    setErrors([])
    setSuccess(null)
    setConfirmCloseOpen(false)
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
  }

  function openDetail(ex: UserExercise) {
    setDetail(ex)
    setDetailOpen(true)
  }

  function saveDraft() {
    const durationMinutes = parseOptionalNumber(draft.durationMinutes)
    const sets = parseOptionalNumber(draft.sets)
    const restSeconds = parseOptionalNumber(draft.restSeconds)
    if (
      (draft.durationMinutes.trim() && Number.isNaN(durationMinutes)) ||
      (draft.sets.trim() && Number.isNaN(sets)) ||
      (draft.restSeconds.trim() && Number.isNaN(restSeconds))
    ) {
      setErrors(['Durata, serie o recupero non numerici.'])
      return
    }

    if (sets != null && !Number.isInteger(sets)) {
      setErrors(['Serie deve essere un intero.'])
      return
    }
    if (restSeconds != null && !Number.isInteger(restSeconds)) {
      setErrors(['Recupero deve essere un intero (secondi).'])
      return
    }

    const result = upsertUserExercise({
      id: draft.id,
      name: draft.name,
      description: draft.description,
      instructions: draft.instructions.map((s) => s.trim()).filter(Boolean),
      durationMinutes,
      sets,
      reps: draft.reps.trim() || undefined,
      restSeconds,
      equipment: draft.equipment.trim() || 'nessuna',
      difficulty: draft.difficulty,
      constraintsRespected: draft.constraintsRespected,
      safetyNotes: draft.safetyNotes.map((s) => s.trim()).filter(Boolean),
      startingPosition: draft.startingPosition.trim() || undefined,
      category: draft.category,
      notes: draft.notes.trim() || undefined,
      limitations: draft.limitations.trim() || undefined,
      mediaAssetId: draft.mediaAssetId,
    })
    if (!result.ok) {
      setErrors(result.errors)
      setSuccess(null)
      return
    }
    setErrors([])
    setSuccess(draft.id ? 'Esercizio aggiornato.' : 'Esercizio creato come bozza.')
    setConfirmCloseOpen(false)
    setEditorOpen(false)
    setDraft(emptyDraft())
    draftBaselineRef.current = ''
  }

  function runAction(
    action: () => { ok: true; value: UserExercise } | { ok: false; errors: string[] },
    okMsg: string,
  ) {
    const result = action()
    if (!result.ok) {
      setErrors(result.errors)
      setSuccess(null)
      return
    }
    setErrors([])
    setSuccess(okMsg)
    if (detail?.id === result.value.id) setDetail(result.value)
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const result = deleteUserExercise(deleteTarget.id)
    if (!result.ok) {
      const names = result.referencedBy.map((r) => r.name).join(', ')
      setDeleteError(
        `${result.errors[0]} Rimuovi o aggiorna prima: ${names}.`,
      )
      return
    }
    setDeleteTarget(null)
    setDeleteError(null)
    setSuccess('Esercizio eliminato.')
    if (detail?.id === deleteTarget.id) {
      setDetailOpen(false)
      setDetail(null)
    }
  }

  return (
    <div className="stack">
      <section className="pw-card">
        <SectionHeader
          title="Esercizi personali"
          eyebrow="La tua libreria"
          meta={`${state.userExerciseLibrary.length} elementi`}
        />
        <p className="lede">
          Crea esercizi in bozza. Diventano eseguibili solo dopo revisione e
          attivazione esplicita — mai in automatico.
        </p>

        <div className="pw-library-toolbar">
          <label className="field">
            <span className="sr-only">Cerca esercizio</span>
            <input
              type="search"
              placeholder="Cerca per nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cerca esercizio per nome"
            />
          </label>
          <label className="field">
            <span className="sr-only">Filtra per stato</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as UserExerciseStatus | 'all')
              }
              aria-label="Filtra per stato"
            >
              <option value="all">Tutti gli stati</option>
              {(Object.keys(STATUS_LABEL) as UserExerciseStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="sr-only">Filtra per categoria</span>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as UserExerciseCategory | 'all',
                )
              }
              aria-label="Filtra per categoria"
            >
              <option value="all">Tutte le categorie</option>
              {USER_EXERCISE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <Button variant="primary" onClick={openCreate}>
            Nuovo esercizio
          </Button>
        </div>

        {success ? (
          <p className="ok tiny" role="status">
            {success}
          </p>
        ) : null}
        {errors.length > 0 && !editorOpen ? (
          <ul className="banner danger" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : null}

        {exercises.length === 0 ? (
          <EmptyState
            title="Nessun esercizio personale"
            text={
              state.userExerciseLibrary.length === 0
                ? 'Crea il primo esercizio: partirà sempre come bozza.'
                : 'Nessun risultato con i filtri attuali.'
            }
            action={
              state.userExerciseLibrary.length === 0 ? (
                <Button variant="primary" onClick={openCreate}>
                  Crea esercizio
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="pw-library-grid">
            {exercises.map((ex) => {
              const why = explainExerciseNotExecutable(ex)
              const dose = [
                ex.durationMinutes != null ? `${ex.durationMinutes} min` : null,
                ex.sets != null ? `${ex.sets} serie` : null,
                ex.reps ? `${ex.reps} rip.` : null,
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={ex.id}>
                  <LibraryMediaCard
                    title={ex.name}
                    mediaAssetId={ex.mediaAssetId}
                    subtitle={`${CATEGORY_LABELS[ex.category ?? 'altro']} · ${ex.difficulty}${dose ? ` · ${dose}` : ''}`}
                    meta={
                      why ? (
                        <span className="pw-exec-hint pw-exec-hint--blocked">
                          Non eseguibile nella sessione guidata — {why}
                        </span>
                      ) : (
                        <span className="pw-exec-hint pw-exec-hint--ok">
                          Eseguibile nella sessione guidata (se in un programma
                          attivo). Non implica un parere clinico.
                        </span>
                      )
                    }
                    badge={
                      <Badge tone={STATUS_TONE[ex.status]}>
                        {STATUS_LABEL[ex.status]}
                      </Badge>
                    }
                    onOpen={() => openDetail(ex)}
                    actions={
                      <div className="pw-library-card__actions-split">
                        <div className="pw-library-card__actions-primary">
                          <Button variant="primary" onClick={() => openEdit(ex)}>
                            Modifica
                          </Button>
                          {ex.status === 'draft' ? (
                            <Button
                              variant="secondary"
                              onClick={() =>
                                runAction(
                                  () => submitUserExerciseReview(ex.id),
                                  'Inviato in revisione.',
                                )
                              }
                            >
                              Invia in revisione
                            </Button>
                          ) : null}
                          {ex.status === 'pending_review' ? (
                            <Button
                              variant="secondary"
                              onClick={() =>
                                runAction(
                                  () => activateUserExerciseById(ex.id),
                                  'Esercizio attivato.',
                                )
                              }
                            >
                              Attiva
                            </Button>
                          ) : null}
                        </div>
                        <div className="pw-library-card__actions-secondary">
                          <Button variant="ghost" onClick={() => openDetail(ex)}>
                            Dettaglio
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              runAction(
                                () => duplicateUserExerciseById(ex.id),
                                'Copia creata come bozza.',
                              )
                            }
                          >
                            Duplica
                          </Button>
                          {ex.status === 'archived' ? (
                            <Button
                              variant="ghost"
                              onClick={() =>
                                runAction(
                                  () => reopenUserExerciseById(ex.id),
                                  'Riapertura come bozza.',
                                )
                              }
                            >
                              Riapri bozza
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              onClick={() =>
                                runAction(
                                  () => archiveUserExerciseById(ex.id),
                                  'Esercizio archiviato.',
                                )
                              }
                            >
                              Archivia
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setDeleteTarget(ex)
                              setDeleteError(null)
                            }}
                          >
                            Elimina
                          </Button>
                        </div>
                      </div>
                    }
                  />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal
        open={editorOpen}
        title={draft.id ? 'Modifica esercizio' : 'Nuovo esercizio'}
        onClose={confirmCloseOpen ? () => undefined : requestCloseEditor}
        size="wide"
      >
        <div className="stack">
          <p className="muted tiny">
            I nuovi esercizi restano in bozza. Non inventiamo dosi o
            illustrazioni: inserisci solo ciò che conosci. Immagini AI: non
            ancora disponibili.
          </p>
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
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
              rows={3}
            />
          </label>
          <label className="field">
            Posizione iniziale
            <input
              value={draft.startingPosition}
              onChange={(e) =>
                setDraft({ ...draft, startingPosition: e.target.value })
              }
              placeholder="es. in piedi, schiena al muro"
            />
          </label>
          <fieldset className="field">
            <legend>Istruzioni passo passo</legend>
            {draft.instructions.map((step, i) => (
              <div key={i} className="row" style={{ gap: 6, marginBottom: 6 }}>
                <input
                  aria-label={`Passo ${i + 1}`}
                  value={step}
                  onChange={(e) => {
                    const next = [...draft.instructions]
                    next[i] = e.target.value
                    setDraft({ ...draft, instructions: next })
                  }}
                  style={{ flex: 1 }}
                />
                <Button
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      instructions: draft.instructions.filter((_, j) => j !== i),
                    })
                  }
                  disabled={draft.instructions.length <= 1}
                >
                  Rimuovi
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                setDraft({
                  ...draft,
                  instructions: [...draft.instructions, ''],
                })
              }
            >
              Aggiungi passo
            </Button>
          </fieldset>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <label className="field" style={{ flex: '1 1 100px' }}>
              Durata (min)
              <input
                inputMode="decimal"
                value={draft.durationMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, durationMinutes: e.target.value })
                }
              />
            </label>
            <label className="field" style={{ flex: '1 1 80px' }}>
              Serie
              <input
                inputMode="numeric"
                value={draft.sets}
                onChange={(e) => setDraft({ ...draft, sets: e.target.value })}
              />
            </label>
            <label className="field" style={{ flex: '1 1 100px' }}>
              Ripetizioni
              <input
                value={draft.reps}
                onChange={(e) => setDraft({ ...draft, reps: e.target.value })}
                placeholder="es. 8 o 30 s"
              />
            </label>
            <label className="field" style={{ flex: '1 1 100px' }}>
              Recupero (s)
              <input
                inputMode="numeric"
                value={draft.restSeconds}
                onChange={(e) =>
                  setDraft({ ...draft, restSeconds: e.target.value })
                }
              />
            </label>
          </div>
          <label className="field">
            Attrezzatura
            <input
              value={draft.equipment}
              onChange={(e) =>
                setDraft({ ...draft, equipment: e.target.value })
              }
            />
          </label>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <label className="field" style={{ flex: '1 1 140px' }}>
              Difficoltà
              <select
                value={draft.difficulty}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    difficulty: e.target.value as UserExerciseDifficulty,
                  })
                }
              >
                <option value="facile">Facile</option>
                <option value="moderato">Moderato</option>
              </select>
            </label>
            <label className="field" style={{ flex: '1 1 140px' }}>
              Categoria
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    category: e.target.value as UserExerciseCategory,
                  })
                }
              >
                {USER_EXERCISE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <MediaAssetField
            label="Illustrazione esercizio"
            mediaAssetId={draft.mediaAssetId}
            onChange={(mediaAssetId) => setDraft({ ...draft, mediaAssetId })}
          />
          <label className="field">
            Note
            <textarea
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              rows={2}
            />
          </label>
          <label className="field">
            Limitazioni
            <textarea
              value={draft.limitations}
              onChange={(e) =>
                setDraft({ ...draft, limitations: e.target.value })
              }
              rows={2}
            />
          </label>
          <fieldset className="field">
            <legend>Note di sicurezza</legend>
            {draft.safetyNotes.map((note, i) => (
              <div key={i} className="row" style={{ gap: 6, marginBottom: 6 }}>
                <input
                  aria-label={`Nota sicurezza ${i + 1}`}
                  value={note}
                  onChange={(e) => {
                    const next = [...draft.safetyNotes]
                    next[i] = e.target.value
                    setDraft({ ...draft, safetyNotes: next })
                  }}
                  style={{ flex: 1 }}
                />
                <Button
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      safetyNotes: draft.safetyNotes.filter((_, j) => j !== i),
                    })
                  }
                  disabled={draft.safetyNotes.length <= 1}
                >
                  Rimuovi
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                setDraft({
                  ...draft,
                  safetyNotes: [...draft.safetyNotes, ''],
                })
              }
            >
              Aggiungi nota
            </Button>
          </fieldset>
          <fieldset className="field">
            <legend>Vincoli rispettati</legend>
            <p className="muted tiny">
              Obbligatori per revisione e attivazione. Non rimuoverli se
              l’esercizio non li rispetta davvero.
            </p>
            {ALL_CONSTRAINTS.map((c) => (
              <label
                key={c}
                className="row"
                style={{ gap: 8, marginBottom: 4, alignItems: 'center' }}
              >
                <input
                  type="checkbox"
                  checked={draft.constraintsRespected.includes(c)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...draft.constraintsRespected, c]
                      : draft.constraintsRespected.filter((x) => x !== c)
                    setDraft({ ...draft, constraintsRespected: next })
                  }}
                />
                <span className="tiny">{CONSTRAINT_LABELS[c] ?? c}</span>
              </label>
            ))}
          </fieldset>
          {errors.length > 0 ? (
            <ul className="banner danger" role="alert">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
          <div className="btn-row">
            <Button variant="primary" onClick={saveDraft}>
              Salva
            </Button>
            <Button variant="secondary" onClick={requestCloseEditor}>
              Annulla
            </Button>
          </div>
        </div>
      </Modal>

      <UnsavedChangesDialog
        open={confirmCloseOpen}
        message="L’esercizio ha modifiche non salvate. Se esci ora andranno perse."
        onDiscard={discardEditor}
        onContinue={() => setConfirmCloseOpen(false)}
      />

      <Modal
        open={detailOpen}
        title={detail?.name ?? 'Dettaglio'}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <div className="stack">
            <Badge tone={STATUS_TONE[detail.status]}>
              {STATUS_LABEL[detail.status]}
            </Badge>
            {explainExerciseNotExecutable(detail) ? (
              <p className="muted tiny" role="status">
                {explainExerciseNotExecutable(detail)}
              </p>
            ) : (
              <p className="ok tiny" role="status">
                Disponibile per programmi attivi (non implica un parere clinico).
              </p>
            )}
            <div
              className="pw-media-asset-field__preview"
              style={{ marginTop: 4 }}
            >
              <MediaImage
                mode="asset"
                assetId={detail.mediaAssetId}
                label={detail.name}
                preferThumb
                fallback="Nessuna illustrazione"
              />
            </div>
            <p className="tiny" style={{ margin: 0 }}>
              {detail.description}
            </p>
            <p className="muted tiny" style={{ margin: 0 }}>
              {[
                detail.category
                  ? CATEGORY_LABELS[detail.category]
                  : null,
                detail.difficulty,
                detail.sets != null ? `${detail.sets} serie` : null,
                detail.reps ? `${detail.reps} rip.` : null,
                detail.durationMinutes != null
                  ? `${detail.durationMinutes} min`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {detail.safetyNotes.length > 0 ? (
              <p className="warn tiny" role="note">
                {detail.safetyNotes.join(' ')}
              </p>
            ) : null}
            <div className="btn-row">
              <Button
                variant="primary"
                onClick={() => {
                  setDetailOpen(false)
                  openEdit(detail)
                }}
              >
                Modifica
              </Button>
              <Button variant="ghost" onClick={() => setDetailOpen(false)}>
                Chiudi
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Elimina esercizio"
        onClose={() => setDeleteTarget(null)}
      >
        <div className="stack">
          <p>
            Eliminare «{deleteTarget?.name}»? Preferisci archiviare se potrebbe
            servirti ancora.
          </p>
          {deleteError ? (
            <p className="banner danger" role="alert">
              {deleteError}
            </p>
          ) : null}
          <div className="btn-row">
            <Button variant="primary" onClick={confirmDelete}>
              Elimina
            </Button>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Annulla
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
