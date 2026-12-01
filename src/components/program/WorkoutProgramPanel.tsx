import { useEffect, useMemo, useRef, useState } from 'react'
import { EXERCISE_BY_ID, getActiveExercises } from '../../content/exerciseCatalog'
import { useAppState } from '../../context/AppStateContext'
import { createDebouncedScheduler } from '../../lib/personalization/debouncedSave'
import {
  getSharedProgramAutosaveLedger,
  type SaveResult,
} from '../../lib/personalization/programAutosaveLedger'
import {
  JOURNAL_NOT_PERSISTED_MESSAGE,
  journalRemoveDayIfPayloadMatches,
  journalRemoveRenameIfPayloadMatches,
  journalUpsertDayPending,
  journalUpsertRenamePending,
  recoverProgramAutosaveJournal,
} from '../../lib/personalization/programAutosaveJournal'
import {
  consumeForcedAutosaveFailure,
  installProgramAutosaveTestFlush,
} from '../../lib/personalization/programAutosaveTestHooks'
import {
  clearOrphanAutosaveFailure,
  consumeDeferredAutosaveErrors,
  onProgramAutosaveFailure,
  registerProgramAutosaveFlush,
  rememberOrphanAutosaveFailure,
  type ProgramAutosaveFlushResult,
} from '../../lib/personalization/programAutosaveRegistry'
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
import { Expandable } from '../ui/Expandable'
import { SectionHeader } from '../ui/SectionHeader'

function countProgramExercises(p: CustomProgram): number {
  const ids = new Set<string>()
  for (const day of p.trainingDays) {
    for (const b of day.blocks) {
      ids.add(`${b.exercise.source}:${b.exercise.id}`)
    }
  }
  return ids.size
}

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
  const [dayDraft, setDayDraft] = useState<CustomProgramWorkoutDay | null>(null)
  const [rename, setRename] = useState('')
  const [saveHint, setSaveHint] = useState<string | null>(null)
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dayScheduler = useRef(createDebouncedScheduler<ProgramAutosaveFlushResult>(420))
  const renameScheduler = useRef(
    createDebouncedScheduler<ProgramAutosaveFlushResult>(450),
  )
  const ledgerRef = useRef(
    getSharedProgramAutosaveLedger<CustomProgramWorkoutDay>(),
  )
  const dayDraftRef = useRef<CustomProgramWorkoutDay | null>(null)
  const renameRef = useRef('')
  const editorIdRef = useRef<string | null>(null)
  const editDayRef = useRef(1)
  const mountedRef = useRef(true)
  const updateTrainingProgramRef = useRef(updateTrainingProgram)
  const customProgramsRef = useRef(state.customPrograms)
  const editorRef = useRef(editor)
  const flushRef = useRef<(opts?: { allowUi?: boolean }) => ProgramAutosaveFlushResult>(
    () => ({
      ok: true,
      errors: [],
      hadPending: false,
      hasUnresolved: false,
    }),
  )

  useEffect(() => {
    dayDraftRef.current = dayDraft
  }, [dayDraft])
  useEffect(() => {
    renameRef.current = rename
  }, [rename])
  useEffect(() => {
    editorIdRef.current = editor?.id ?? null
    editorRef.current = editor
  }, [editor])
  useEffect(() => {
    editDayRef.current = editDay
  }, [editDay])
  useEffect(() => {
    updateTrainingProgramRef.current = updateTrainingProgram
  }, [updateTrainingProgram])
  useEffect(() => {
    customProgramsRef.current = state.customPrograms
  }, [state.customPrograms])

  useEffect(() => {
    const deferred = consumeDeferredAutosaveErrors()
    if (deferred?.length) {
      setErrors(deferred)
      setSuccess(null)
      setSaveHint(null)
    }
    const off = onProgramAutosaveFailure((errs) => {
      if (!mountedRef.current) return
      setErrors(errs)
      setSuccess(null)
      setSaveHint(null)
    })
    return off
  }, [])

  useEffect(() => {
    // Crash recovery: journal locale → ledger (senza riscrivere l’autosave).
    const report = recoverProgramAutosaveJournal({
      programs: customProgramsRef.current,
    })
    const ledger = ledgerRef.current
    for (const op of report.applied) {
      if (op.type === 'day') {
        ledger.markDayPending(op.programId, op.day)
      } else {
        ledger.markRenamePending(op.programId, op.name)
      }
    }
    if (report.userMessages.length > 0) {
      if (report.applied.length > 0) {
        setErrors(report.userMessages)
        setSuccess(null)
      } else {
        setSuccess(null)
        setErrors(report.userMessages)
      }
    }
    if (report.applied.length > 0) {
      const dayOp = report.applied.find((op) => op.type === 'day')
      const renameOp = report.applied.find((op) => op.type === 'rename')
      const programId = dayOp?.programId ?? renameOp?.programId
      const program = programId
        ? customProgramsRef.current.find((p) => p.id === programId)
        : null
      if (program) {
        setEditor(program)
        const nextRename =
          renameOp && renameOp.type === 'rename' ? renameOp.name : program.name
        setRename(nextRename)
        renameRef.current = nextRename
        if (dayOp && dayOp.type === 'day') {
          setEditDay(dayOp.day.dayNumber)
          setDayDraft(dayOp.day)
          dayDraftRef.current = dayOp.day
        } else {
          setEditDay(1)
          const d = resolveDay(program, 1)
          setDayDraft(d)
          dayDraftRef.current = d
        }
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const daySched = dayScheduler.current
    const renameSched = renameScheduler.current
    registerProgramAutosaveFlush(() => flushRef.current())
    const uninstallTestFlush = installProgramAutosaveTestFlush(() =>
      flushRef.current({ allowUi: true }),
    )

    return () => {
      uninstallTestFlush()
      const orphan = flushRef.current({ allowUi: false })
      rememberOrphanAutosaveFailure(orphan)
      registerProgramAutosaveFlush(null)
      mountedRef.current = false
      if (hintTimer.current) clearTimeout(hintTimer.current)
      daySched.cancel()
      renameSched.cancel()
    }
  }, [])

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
    const flushed = flushEditorPendingWithResult()
    if (!flushed.ok || flushed.hasUnresolved) {
      flashErr(
        flushed.errors.length
          ? flushed.errors
          : ['Salva o riprova prima di aprire un altro programma.'],
      )
      return
    }
    ledgerRef.current.reset()
    setEditor(p)
    setRename(p.name)
    setEditDay(1)
    setDayDraft(resolveDay(p, 1))
    setErrors([])
    setSaveHint(null)
  }

  function closeEditor() {
    const flushed = flushEditorPendingWithResult()
    if (!flushed.ok || flushed.hasUnresolved) {
      flashErr(
        flushed.errors.length
          ? flushed.errors
          : ['Salvataggio non completato. Riprova prima di chiudere.'],
      )
      return
    }
    ledgerRef.current.reset()
    setEditor(null)
    setDayDraft(null)
    setSaveHint(null)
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

  function resolveDay(
    program: CustomProgram,
    dayNumber: number,
  ): CustomProgramWorkoutDay {
    const days = ensureDays(program)
    return days.find((d) => d.dayNumber === dayNumber) ?? emptyDay(dayNumber)
  }

  function noteSaved(message = 'Modifiche salvate') {
    if (!mountedRef.current) return
    setSaveHint(message)
    setErrors([])
    if (hintTimer.current) clearTimeout(hintTimer.current)
    hintTimer.current = setTimeout(() => {
      if (mountedRef.current) setSaveHint(null)
    }, 1400)
  }

  function commitDay(
    programId: string,
    day: CustomProgramWorkoutDay,
    options?: { quiet?: boolean; allowUi?: boolean },
  ): SaveResult {
    const allowUi = options?.allowUi !== false
    const forced = consumeForcedAutosaveFailure('day')
    if (forced) {
      if (allowUi && mountedRef.current) flashErr(forced)
      return { ok: false, errors: forced }
    }
    const programs = customProgramsRef.current
    const program =
      programs.find((p) => p.id === programId) ??
      (editorIdRef.current === programId ? editorRef.current : null)
    if (!program) {
      return { ok: false, errors: ['Programma non trovato.'] }
    }
    if (program.status === 'archived') {
      return {
        ok: false,
        errors: ['Un programma archiviato non può essere modificato.'],
      }
    }
    const days = ensureDays(program)
    const idx = days.findIndex((d) => d.dayNumber === day.dayNumber)
    const nextDays =
      idx >= 0
        ? days.map((d, i) => (i === idx ? day : d))
        : [...days, day].sort((a, b) => a.dayNumber - b.dayNumber)
    const result = updateTrainingProgramRef.current(programId, {
      trainingDays: nextDays,
    })
    if (!result.ok) {
      if (allowUi && mountedRef.current) flashErr(result.errors)
      return { ok: false, errors: result.errors }
    }
    if (!options?.quiet && allowUi && mountedRef.current) {
      noteSaved()
    }
    return { ok: true }
  }

  function commitRename(
    programId: string,
    name: string,
    options?: { allowUi?: boolean; quiet?: boolean },
  ): SaveResult {
    const allowUi = options?.allowUi !== false
    const forced = consumeForcedAutosaveFailure('rename')
    if (forced) {
      if (allowUi && mountedRef.current) flashErr(forced)
      return { ok: false, errors: forced }
    }
    const result = updateTrainingProgramRef.current(programId, { name })
    if (!result.ok) {
      if (allowUi && mountedRef.current) flashErr(result.errors)
      return { ok: false, errors: result.errors }
    }
    if (!options?.quiet && allowUi && mountedRef.current) {
      noteSaved('Nome aggiornato')
    }
    return { ok: true }
  }

  /**
   * Flush affidabile: i timer vengono cancellati ma il ledger conserva i pending
   * finché ogni commit non è ok. Un secondo flush ritenta gli stessi dati.
   */
  function programUpdatedAt(programId: string): string {
    return (
      customProgramsRef.current.find((p) => p.id === programId)?.updatedAt ??
      new Date(0).toISOString()
    )
  }

  function warnJournalNotPersisted() {
    if (!mountedRef.current) return
    setErrors((prev) =>
      prev.includes(JOURNAL_NOT_PERSISTED_MESSAGE)
        ? prev
        : [...prev, JOURNAL_NOT_PERSISTED_MESSAGE],
    )
    setSuccess(null)
  }

  function markDayPendingPersisted(
    programId: string,
    nextDay: CustomProgramWorkoutDay,
  ) {
    ledgerRef.current.markDayPending(programId, nextDay)
    const { persisted } = journalUpsertDayPending({
      programId,
      day: nextDay,
      programUpdatedAt: programUpdatedAt(programId),
    })
    if (!persisted) warnJournalNotPersisted()
  }

  function markRenamePendingPersisted(programId: string, name: string) {
    ledgerRef.current.markRenamePending(programId, name)
    const { persisted } = journalUpsertRenamePending({
      programId,
      name,
      programUpdatedAt: programUpdatedAt(programId),
    })
    if (!persisted) warnJournalNotPersisted()
  }

  function flushEditorPendingWithResult(options?: {
    allowUi?: boolean
  }): ProgramAutosaveFlushResult {
    const allowUi = options?.allowUi !== false
    dayScheduler.current.cancel()
    renameScheduler.current.cancel()

    const ledger = ledgerRef.current
    const pendingDay = ledger.getPendingDay()
    const pendingRename = ledger.getPendingRename()
    const result = ledger.flush({
      commitDay: (programId, day) =>
        commitDay(programId, day, { allowUi, quiet: true }),
      commitRename: (programId, name) =>
        commitRename(programId, name, { allowUi, quiet: true }),
    })

    if (result.dayCommitted && pendingDay) {
      journalRemoveDayIfPayloadMatches(pendingDay.programId, pendingDay.day)
    }
    if (result.renameCommitted && pendingRename) {
      journalRemoveRenameIfPayloadMatches(
        pendingRename.programId,
        pendingRename.name,
      )
    }

    if (result.ok) {
      clearOrphanAutosaveFailure()
      if (result.hadPending && allowUi && mountedRef.current) {
        noteSaved()
      }
    } else if (allowUi && mountedRef.current) {
      flashErr(
        result.errors.length
          ? result.errors
          : ['Salvataggio non completato. Riprova.'],
      )
      setSaveHint(null)
    }

    return {
      ok: result.ok,
      errors: result.errors,
      hadPending: result.hadPending,
      hasUnresolved: result.hasUnresolved,
    }
  }

  useEffect(() => {
    flushRef.current = (opts) => flushEditorPendingWithResult(opts)
  })

  function scheduleDayCommit(nextDay: CustomProgramWorkoutDay) {
    const programId = editorIdRef.current
    if (!programId) return
    setDayDraft(nextDay)
    dayDraftRef.current = nextDay
    markDayPendingPersisted(programId, nextDay)
    if (mountedRef.current) setSaveHint('Salvataggio…')
    dayScheduler.current.schedule(() => flushEditorPendingWithResult())
  }

  function scheduleRenameCommit(programId: string, name: string) {
    markRenamePendingPersisted(programId, name)
    if (mountedRef.current) setSaveHint('Salvataggio nome…')
    renameScheduler.current.schedule(() => flushEditorPendingWithResult())
  }

  function patchDayDraft(
    patch: Partial<CustomProgramWorkoutDay>,
    options?: { immediate?: boolean },
  ) {
    const base = dayDraftRef.current ?? emptyDay(editDayRef.current)
    const nextDay = { ...base, ...patch, dayNumber: editDayRef.current }
    const programId = editorIdRef.current
    setDayDraft(nextDay)
    dayDraftRef.current = nextDay
    if (!programId) return
    if (options?.immediate) {
      markDayPendingPersisted(programId, nextDay)
      dayScheduler.current.cancel()
      flushEditorPendingWithResult()
      return
    }
    scheduleDayCommit(nextDay)
  }

  function changeEditDay(nextDayNumber: number) {
    const flushed = flushEditorPendingWithResult()
    if (!flushed.ok || flushed.hasUnresolved) {
      flashErr(
        flushed.errors.length
          ? flushed.errors
          : ['Salvataggio non completato. Riprova prima di cambiare giorno.'],
      )
      return
    }
    const program = liveEditor
    if (!program) return
    setEditDay(nextDayNumber)
    setDayDraft(resolveDay(program, nextDayNumber))
  }

  function retryPendingSave() {
    flushEditorPendingWithResult({ allowUi: true })
  }

  function addBlock(ref: ExerciseRef) {
    const day = dayDraftRef.current ?? emptyDay(editDayRef.current)
    const block: CustomWorkoutBlock = {
      exercise: ref,
      sets: 2,
      reps: '8',
      restSeconds: 30,
    }
    patchDayDraft({ blocks: [...day.blocks, block] }, { immediate: true })
  }

  function removeBlock(index: number) {
    const day = dayDraftRef.current ?? emptyDay(editDayRef.current)
    patchDayDraft(
      { blocks: day.blocks.filter((_, i) => i !== index) },
      { immediate: true },
    )
  }

  function moveBlock(index: number, dir: -1 | 1) {
    const day = dayDraftRef.current ?? emptyDay(editDayRef.current)
    const target = index + dir
    if (target < 0 || target >= day.blocks.length) return
    const blocks = [...day.blocks]
    const tmp = blocks[index]!
    blocks[index] = blocks[target]!
    blocks[target] = tmp
    patchDayDraft({ blocks }, { immediate: true })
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

        <div className="pw-library-toolbar">
          <label className="field">
            <span className="sr-only">Cerca programma</span>
            <input
              type="search"
              placeholder="Cerca per nome"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cerca programma"
            />
          </label>
          <label className="field">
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

        {success && !liveEditor ? (
          <p className="ok tiny" role="status">
            {success}
          </p>
        ) : null}
        {errors.length > 0 && !liveEditor ? (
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
          <ul className="pw-program-grid">
            {filtered.map((p) => {
              const exerciseCount = countProgramExercises(p)
              const dayCount = p.trainingDays.length || p.durationDays
              return (
                <li key={p.id} className="pw-program-card">
                  <div className="pw-program-card__top">
                    <h3 className="pw-program-card__title">{p.name}</h3>
                    <Badge tone={STATUS_TONE[p.status]}>
                      {STATUS_LABEL[p.status]}
                      {p.status === 'active' ? ' · in uso' : ''}
                    </Badge>
                  </div>
                  <p className="muted tiny" style={{ margin: '4px 0 10px' }}>
                    {dayCount} giornate · {exerciseCount} esercizi unici
                    {p.description ? ` · ${p.description.slice(0, 90)}` : ''}
                  </p>
                  <div className="btn-row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <Button
                      variant="primary"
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
                        variant="secondary"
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
              )
            })}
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
        onClose={closeEditor}
        size="wide"
      >
        {liveEditor && dayDraft ? (
          <div className="stack">
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Badge tone={STATUS_TONE[liveEditor.status]}>
                {STATUS_LABEL[liveEditor.status]}
                {liveEditor.status === 'active' ? ' · in uso' : ''}
              </Badge>
              {saveHint ? (
                <span className="ok tiny" role="status">
                  {saveHint}
                </span>
              ) : null}
              {errors.length > 0 ? (
                <Button variant="secondary" onClick={retryPendingSave}>
                  Riprova salvataggio
                </Button>
              ) : null}
            </div>
            <p className="muted tiny">
              Il piano built-in non viene modificato. Se attivi questo programma,
              sostituisce solo la vista giornaliera finché resta attivo.
            </p>
            <label className="field">
              Nome programma
              <input
                value={rename}
                onChange={(e) => {
                  const next = e.target.value
                  setRename(next)
                  renameRef.current = next
                  scheduleRenameCommit(liveEditor.id, next)
                }}
              />
            </label>

            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
              <label className="field" style={{ flex: '1 1 120px', margin: 0 }}>
                Giorno
                <input
                  type="number"
                  min={1}
                  max={liveEditor.durationDays || 30}
                  value={editDay}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (!Number.isFinite(n)) return
                    changeEditDay(
                      Math.min(
                        liveEditor.durationDays || 30,
                        Math.max(1, Math.round(n)),
                      ),
                    )
                  }}
                />
              </label>
              <Button
                variant="ghost"
                disabled={editDay <= 1}
                onClick={() => changeEditDay(editDay - 1)}
              >
                Giorno −
              </Button>
              <Button
                variant="ghost"
                disabled={editDay >= (liveEditor.durationDays || 30)}
                onClick={() => changeEditDay(editDay + 1)}
              >
                Giorno +
              </Button>
            </div>

            <Expandable title="Dettagli giornata" defaultOpen>
              <div className="stack" style={{ marginTop: 8 }}>
                <label className="field">
                  Titolo giorno
                  <input
                    value={dayDraft.title}
                    onChange={(e) =>
                      patchDayDraft({ title: e.target.value })
                    }
                  />
                </label>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <label className="field" style={{ flex: '1 1 120px' }}>
                    Tipo
                    <select
                      value={dayDraft.kind}
                      onChange={(e) =>
                        patchDayDraft(
                          {
                            kind: e.target.value as 'activity' | 'recovery',
                          },
                          { immediate: true },
                        )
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
                      value={dayDraft.durationMinutes}
                      onChange={(e) =>
                        patchDayDraft({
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
                    value={dayDraft.focus}
                    onChange={(e) =>
                      patchDayDraft({ focus: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  Nota di chiusura
                  <textarea
                    value={dayDraft.cooldownNote}
                    onChange={(e) =>
                      patchDayDraft({ cooldownNote: e.target.value })
                    }
                    rows={2}
                  />
                </label>
              </div>
            </Expandable>

            <Expandable
              title={`Esercizi del giorno (${dayDraft.blocks.length})`}
              defaultOpen
            >
              <div className="stack" style={{ marginTop: 8 }}>
                {dayDraft.blocks.length === 0 ? (
                  <p className="muted tiny">Nessun esercizio in questo giorno.</p>
                ) : (
                  <ul className="pw-reorder-list">
                    {dayDraft.blocks.map((b, i) => (
                      <li
                        key={`${b.exercise.id}-${i}`}
                        className="pw-reorder-row"
                      >
                        <div className="pw-reorder-row__body">
                          <strong>{resolveBlockName(b)}</strong>
                          <span className="muted tiny" style={{ display: 'block' }}>
                            {b.sets != null ? `${b.sets}×` : ''}
                            {b.reps ?? ''}
                            {b.restSeconds != null
                              ? ` · recupero ${b.restSeconds}s`
                              : ''}
                            {b.durationMinutes != null
                              ? ` · ${b.durationMinutes} min`
                              : ''}
                            {b.exercise.source === 'user' ? ' · personale' : ''}
                          </span>
                        </div>
                        <div className="pw-reorder-row__actions">
                          <Button
                            variant="secondary"
                            onClick={() => moveBlock(i, -1)}
                            disabled={i === 0}
                            aria-label="Sposta su"
                          >
                            ↑
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => moveBlock(i, 1)}
                            disabled={i === dayDraft.blocks.length - 1}
                            aria-label="Sposta giù"
                          >
                            ↓
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => removeBlock(i)}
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
                      addBlock({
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
              </div>
            </Expandable>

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
