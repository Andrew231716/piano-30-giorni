import { useMemo, useState } from 'react'
import { EXERCISE_BY_ID, getActiveExercises } from '../../content/exerciseCatalog'
import { useAppState } from '../../context/AppStateContext'
import type {
  CustomProgram,
  CustomProgramStatus,
  CustomProgramWorkoutDay,
  CustomWorkoutBlock,
  ExerciseRef,
} from '../../lib/personalization/types'
import { Modal } from '../Modal'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { SectionHeader } from '../ui/SectionHeader'

const STATUS_LABEL: Record<CustomProgramStatus, string> = {
  draft: 'Bozza',
  active: 'Attivo',
  archived: 'Archiviato',
}

const STATUS_TONE: Record<CustomProgramStatus, 'neutral' | 'ok' | 'danger'> = {
  draft: 'neutral',
  active: 'ok',
  archived: 'danger',
}

function emptyDay(dayNumber: number): CustomProgramWorkoutDay {
  return {
    dayNumber,
    kind: 'activity',
    title: `Giorno ${dayNumber}`,
    durationMinutes: 20,
    focus: '',
    blocks: [],
    cooldownNote: 'Recupera con calma. Fermati al minimo fastidio.',
  }
}

export function WorkoutProgramPanel() {
  const {
    state,
    createTrainingProgram,
    duplicateBuiltinTrainingProgram,
    duplicateTrainingProgram,
    updateTrainingProgram,
    activateTrainingProgram,
    archiveTrainingProgram,
  } = useAppState()

  const programs = useMemo(
    () =>
      state.customPrograms
        .filter((p) => p.type === 'training' || p.type === 'combined')
        .sort((a, b) => a.name.localeCompare(b.name, 'it')),
    [state.customPrograms],
  )

  const [statusFilter, setStatusFilter] = useState<CustomProgramStatus | 'all'>(
    'all',
  )
  const [query, setQuery] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [success, setSuccess] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [editor, setEditor] = useState<CustomProgram | null>(null)
  const [editDay, setEditDay] = useState(1)
  const [rename, setRename] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return programs
      .filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter))
      .filter((p) => (q ? p.name.toLowerCase().includes(q) : true))
  }, [programs, statusFilter, query])

  const selectableExercises = useMemo(() => {
    const builtin = getActiveExercises()
    const personal = state.userExerciseLibrary.filter((e) => e.status === 'active')
    return [
      ...builtin.map((e) => ({
        id: e.id,
        name: e.name,
        source: 'builtin' as const,
      })),
      ...personal.map((e) => ({
        id: e.id,
        name: e.name,
        source: 'user' as const,
      })),
    ]
  }, [state.userExerciseLibrary])

  function flashOk(msg: string) {
    setSuccess(msg)
    setErrors([])
  }

  function flashErr(errs: string[]) {
    setErrors(errs)
    setSuccess(null)
  }

  function openEditor(p: CustomProgram) {
    setEditor(p)
    setRename(p.name)
    setEditDay(1)
    setErrors([])
  }

  function refreshEditor(id: string) {
    const next = state.customPrograms.find((p) => p.id === id)
    if (next) setEditor(next)
  }

  const liveEditor = editor
    ? state.customPrograms.find((p) => p.id === editor.id) ?? editor
    : null

  function ensureDays(program: CustomProgram): CustomProgramWorkoutDay[] {
    if (program.trainingDays.length > 0) {
      return [...program.trainingDays].sort((a, b) => a.dayNumber - b.dayNumber)
    }
    return Array.from({ length: program.durationDays || 30 }, (_, i) =>
      emptyDay(i + 1),
    )
  }

  function saveDayPatch(
    program: CustomProgram,
    dayNumber: number,
    patch: Partial<CustomProgramWorkoutDay>,
  ) {
    const days = ensureDays(program)
    const idx = days.findIndex((d) => d.dayNumber === dayNumber)
    const base = idx >= 0 ? days[idx]! : emptyDay(dayNumber)
    const nextDay = { ...base, ...patch, dayNumber }
    const nextDays =
      idx >= 0
        ? days.map((d, i) => (i === idx ? nextDay : d))
        : [...days, nextDay].sort((a, b) => a.dayNumber - b.dayNumber)
    const result = updateTrainingProgram(program.id, {
      trainingDays: nextDays,
    })
    if (!result.ok) flashErr(result.errors)
    else flashOk('Giorno aggiornato.')
  }

  function currentDay(
    program: CustomProgram,
  ): CustomProgramWorkoutDay {
    const days = ensureDays(program)
    return days.find((d) => d.dayNumber === editDay) ?? emptyDay(editDay)
  }

  function addBlock(program: CustomProgram, ref: ExerciseRef) {
    const day = currentDay(program)
    const block: CustomWorkoutBlock = {
      exercise: ref,
      sets: 2,
      reps: '8',
      restSeconds: 30,
    }
    saveDayPatch(program, editDay, {
      blocks: [...day.blocks, block],
    })
  }

  function removeBlock(program: CustomProgram, index: number) {
    const day = currentDay(program)
    saveDayPatch(program, editDay, {
      blocks: day.blocks.filter((_, i) => i !== index),
    })
  }

  function moveBlock(program: CustomProgram, index: number, dir: -1 | 1) {
    const day = currentDay(program)
    const target = index + dir
    if (target < 0 || target >= day.blocks.length) return
    const blocks = [...day.blocks]
    const tmp = blocks[index]!
    blocks[index] = blocks[target]!
    blocks[target] = tmp
    saveDayPatch(program, editDay, { blocks })
  }

  function resolveBlockName(block: CustomWorkoutBlock): string {
    if (block.exercise.source === 'builtin') {
      return EXERCISE_BY_ID[block.exercise.id]?.name ?? block.exercise.id
    }
    return (
      state.userExerciseLibrary.find((e) => e.id === block.exercise.id)?.name ??
      block.exercise.id
    )
  }

  return (
    <div className="stack">
      <section className="pw-card">
        <SectionHeader
          title="Programmi di allenamento"
          eyebrow="Personalizzati"
          meta={`${programs.length} programmi`}
        />
        <p className="lede">
          Il programma built-in resta immutabile. Puoi creare un piano vuoto o
          duplicarlo, poi organizzarlo giorno per giorno. L’attivazione richiede
          validazioni di sicurezza — non è un’approvazione clinica automatica.
        </p>

        <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <label className="field" style={{ flex: '1 1 160px', margin: 0 }}>
            <span className="sr-only">Cerca programma</span>
            <input
              type="search"
              placeholder="Cerca per nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cerca programma"
            />
          </label>
          <label className="field" style={{ flex: '0 1 140px', margin: 0 }}>
            <span className="sr-only">Filtra stato</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as CustomProgramStatus | 'all')
              }
              aria-label="Filtra stato programma"
            >
              <option value="all">Tutti gli stati</option>
              <option value="draft">Bozza</option>
              <option value="active">Attivo</option>
              <option value="archived">Archiviato</option>
            </select>
          </label>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            Nuovo vuoto
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              const r = duplicateBuiltinTrainingProgram()
              if (r.ok) {
                flashOk('Copia del piano built-in creata (bozza).')
                openEditor(r.value)
              }
            }}
          >
            Duplica built-in
          </Button>
        </div>

        {success ? (
          <p className="ok tiny" role="status">
            {success}
          </p>
        ) : null}
        {errors.length > 0 ? (
          <ul className="banner danger" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : null}

        {filtered.length === 0 ? (
          <EmptyState
            title="Nessun programma personale"
            text="Crea un piano vuoto o duplica il programma built-in per personalizzarlo."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                Crea programma
              </Button>
            }
          />
        ) : (
          <ul className="list-plain pw-food-list">
            {filtered.map((p) => (
              <li key={p.id} className="pw-food-row">
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block' }}>{p.name}</strong>
                  <span className="muted tiny">
                    {p.trainingDays.length} giorni definiti · {p.durationDays}{' '}
                    previsti
                    {p.description ? ` · ${p.description.slice(0, 80)}` : ''}
                  </span>
                </div>
                <div className="btn-row" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <Badge tone={STATUS_TONE[p.status]}>
                    {STATUS_LABEL[p.status]}
                  </Badge>
                  <Button
                    variant="secondary"
                    onClick={() => openEditor(p)}
                    disabled={p.status === 'archived'}
                  >
                    Organizza
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const r = duplicateTrainingProgram(p.id)
                      if (!r.ok) flashErr(r.errors)
                      else flashOk('Programma duplicato come bozza.')
                    }}
                  >
                    Duplica
                  </Button>
                  {p.status !== 'active' && p.status !== 'archived' ? (
                    <Button
                      variant="primary"
                      onClick={() => {
                        const r = activateTrainingProgram(p.id)
                        if (!r.ok) flashErr(r.errors)
                        else
                          flashOk(
                            'Programma attivato. Sostituisce il piano built-in in Allenamento.',
                          )
                      }}
                    >
                      Attiva
                    </Button>
                  ) : null}
                  {p.status !== 'archived' ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        const r = archiveTrainingProgram(p.id)
                        if (!r.ok) flashErr(r.errors)
                        else flashOk('Programma archiviato.')
                      }}
                    >
                      Archivia
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={createOpen}
        title="Nuovo programma di allenamento"
        onClose={() => setCreateOpen(false)}
      >
        <div className="stack">
          <label className="field">
            Nome
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Il mio piano"
            />
          </label>
          <label className="field">
            Descrizione
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              rows={2}
            />
          </label>
          <div className="btn-row">
            <Button
              variant="primary"
              onClick={() => {
                const r = createTrainingProgram({
                  name: newName || 'Programma personale',
                  description: newDescription,
                })
                if (r.ok) {
                  setCreateOpen(false)
                  setNewName('')
                  setNewDescription('')
                  flashOk('Programma vuoto creato.')
                  openEditor(r.value)
                }
              }}
            >
              Crea
            </Button>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Annulla
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(liveEditor)}
        title={liveEditor ? `Organizza: ${liveEditor.name}` : 'Programma'}
        onClose={() => {
          setEditor(null)
          refreshEditor('')
        }}
      >
        {liveEditor ? (
          <div className="stack">
            <Badge tone={STATUS_TONE[liveEditor.status]}>
              {STATUS_LABEL[liveEditor.status]}
            </Badge>
            <p className="muted tiny">
              WORKOUT_PLAN_30 non viene modificato. Se attivi questo piano,
              sostituisce solo la vista giornaliera finché resta active.
            </p>
            <label className="field">
              Nome programma
              <input
                value={rename}
                onChange={(e) => setRename(e.target.value)}
              />
            </label>
            <Button
              variant="secondary"
              onClick={() => {
                const r = updateTrainingProgram(liveEditor.id, {
                  name: rename,
                })
                if (!r.ok) flashErr(r.errors)
                else flashOk('Nome aggiornato.')
              }}
            >
              Salva nome
            </Button>

            <label className="field">
              Giorno
              <input
                type="number"
                min={1}
                max={liveEditor.durationDays || 30}
                value={editDay}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isFinite(n)) {
                    setEditDay(
                      Math.min(
                        liveEditor.durationDays || 30,
                        Math.max(1, Math.round(n)),
                      ),
                    )
                  }
                }}
              />
            </label>

            {(() => {
              const day = currentDay(liveEditor)
              return (
                <>
                  <label className="field">
                    Titolo giorno
                    <input
                      value={day.title}
                      onChange={(e) =>
                        saveDayPatch(liveEditor, editDay, {
                          title: e.target.value,
                        })
                      }
                    />
                  </label>
                  <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <label className="field" style={{ flex: '1 1 120px' }}>
                      Tipo
                      <select
                        value={day.kind}
                        onChange={(e) =>
                          saveDayPatch(liveEditor, editDay, {
                            kind: e.target.value as 'activity' | 'recovery',
                          })
                        }
                      >
                        <option value="activity">Attività</option>
                        <option value="recovery">Recupero</option>
                      </select>
                    </label>
                    <label className="field" style={{ flex: '1 1 100px' }}>
                      Durata (min)
                      <input
                        type="number"
                        min={1}
                        value={day.durationMinutes}
                        onChange={(e) =>
                          saveDayPatch(liveEditor, editDay, {
                            durationMinutes: Math.max(
                              1,
                              Number(e.target.value) || 1,
                            ),
                          })
                        }
                      />
                    </label>
                  </div>
                  <label className="field">
                    Focus
                    <input
                      value={day.focus}
                      onChange={(e) =>
                        saveDayPatch(liveEditor, editDay, {
                          focus: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    Nota di chiusura
                    <textarea
                      value={day.cooldownNote}
                      onChange={(e) =>
                        saveDayPatch(liveEditor, editDay, {
                          cooldownNote: e.target.value,
                        })
                      }
                      rows={2}
                    />
                  </label>

                  <h3 className="tiny" style={{ margin: '8px 0 0' }}>
                    Esercizi del giorno ({day.blocks.length})
                  </h3>
                  {day.blocks.length === 0 ? (
                    <p className="muted tiny">Nessun esercizio in questo giorno.</p>
                  ) : (
                    <ul className="list-plain">
                      {day.blocks.map((b, i) => (
                        <li
                          key={`${b.exercise.id}-${i}`}
                          className="pw-food-row"
                          style={{ marginBottom: 6 }}
                        >
                          <div>
                            <strong>{resolveBlockName(b)}</strong>
                            <span
                              className="muted tiny"
                              style={{ display: 'block' }}
                            >
                              {b.sets != null ? `${b.sets}×` : ''}
                              {b.reps ?? ''}
                              {b.restSeconds != null
                                ? ` · recupero ${b.restSeconds}s`
                                : ''}
                              {b.durationMinutes != null
                                ? ` · ${b.durationMinutes} min`
                                : ''}
                              {b.exercise.source === 'user'
                                ? ' · personale'
                                : ''}
                            </span>
                          </div>
                          <div className="btn-row" style={{ gap: 4 }}>
                            <Button
                              variant="ghost"
                              onClick={() => moveBlock(liveEditor, i, -1)}
                              disabled={i === 0}
                              aria-label="Sposta su"
                            >
                              ↑
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => moveBlock(liveEditor, i, 1)}
                              disabled={i === day.blocks.length - 1}
                              aria-label="Sposta giù"
                            >
                              ↓
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => removeBlock(liveEditor, i)}
                            >
                              Rimuovi
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <label className="field">
                    Aggiungi esercizio (solo active)
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const id = e.target.value
                        if (!id) return
                        const found = selectableExercises.find((x) => x.id === id)
                        if (!found) return
                        addBlock(liveEditor, {
                          source: found.source,
                          id: found.id,
                        })
                        e.target.value = ''
                      }}
                      aria-label="Aggiungi esercizio al giorno"
                    >
                      <option value="">Seleziona…</option>
                      {selectableExercises.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name}
                          {ex.source === 'user' ? ' (personale)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectableExercises.length === 0 ? (
                    <p className="banner info tiny" role="status">
                      Nessun esercizio attivo disponibile. Attiva esercizi
                      personali o usa i built-in attivi.
                    </p>
                  ) : null}
                </>
              )
            })()}

            {errors.length > 0 ? (
              <ul className="banner danger" role="alert">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
