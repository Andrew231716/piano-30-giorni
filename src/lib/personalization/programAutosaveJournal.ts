/**
 * Journal locale autosave programmi (Sprint 5.2.2).
 *
 * Chiave indipendente da piano30.state.v1. Nessun backend.
 * Conserva solo i payload minimi day/rename non ancora confermati,
 * così refresh/chiusura scheda possono recuperarli senza riscrivere l’autosave.
 */

import type { CustomProgram, CustomProgramWorkoutDay } from './types'

export const PROGRAM_AUTOSAVE_JOURNAL_KEY = 'piano30.programAutosaveJournal.v1'
export const PROGRAM_AUTOSAVE_JOURNAL_VERSION = 1 as const

export type JournalOpType = 'day' | 'rename'

export type ProgramAutosaveJournalOpBase = {
  id: string
  type: JournalOpType
  programId: string
  createdAt: string
  updatedAt: string
  /** updatedAt del programma al momento del mark (per rilevare stato più recente). */
  programUpdatedAt: string
}

export type ProgramAutosaveJournalDayOp = ProgramAutosaveJournalOpBase & {
  type: 'day'
  day: CustomProgramWorkoutDay
}

export type ProgramAutosaveJournalRenameOp = ProgramAutosaveJournalOpBase & {
  type: 'rename'
  name: string
}

export type ProgramAutosaveJournalOp =
  | ProgramAutosaveJournalDayOp
  | ProgramAutosaveJournalRenameOp

export type ProgramAutosaveJournal = {
  version: typeof PROGRAM_AUTOSAVE_JOURNAL_VERSION
  updatedAt: string
  operations: ProgramAutosaveJournalOp[]
}

export type JournalRecoveryDisposition =
  | { kind: 'apply'; op: ProgramAutosaveJournalOp }
  | {
      kind: 'discard'
      opId: string
      reason:
        | 'missing_program'
        | 'archived_program'
        | 'stale_vs_program'
        | 'invalid_payload'
    }

export type JournalDiscardReason = Extract<
  JournalRecoveryDisposition,
  { kind: 'discard' }
>['reason']

export type JournalRecoveryReport = {
  applied: ProgramAutosaveJournalOp[]
  discarded: Array<{
    opId: string
    reason: JournalDiscardReason
  }>
  parseError: boolean
  unknownVersion: boolean
  userMessages: string[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nowIso(): string {
  return new Date().toISOString()
}

function newOpId(type: JournalOpType, programId: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `paj-${type}-${programId}-${rand}`
}

function isExerciseRef(value: unknown): boolean {
  if (!isObject(value)) return false
  return (
    (value.source === 'builtin' || value.source === 'user') &&
    typeof value.id === 'string'
  )
}

function isWorkoutBlock(value: unknown): boolean {
  if (!isObject(value)) return false
  if (!isExerciseRef(value.exercise)) return false
  if (typeof value.durationMinutes !== 'number' && value.durationMinutes != null) {
    return false
  }
  return true
}

export function isValidJournalDay(value: unknown): value is CustomProgramWorkoutDay {
  if (!isObject(value)) return false
  if (typeof value.dayNumber !== 'number' || !Number.isFinite(value.dayNumber)) {
    return false
  }
  if (value.kind !== 'activity' && value.kind !== 'recovery') return false
  if (typeof value.title !== 'string') return false
  if (typeof value.durationMinutes !== 'number') return false
  if (typeof value.focus !== 'string') return false
  if (typeof value.cooldownNote !== 'string') return false
  if (!Array.isArray(value.blocks)) return false
  return value.blocks.every(isWorkoutBlock)
}

function parseOp(raw: unknown): ProgramAutosaveJournalOp | null {
  if (!isObject(raw)) return null
  if (typeof raw.id !== 'string' || !raw.id) return null
  if (typeof raw.programId !== 'string' || !raw.programId) return null
  if (typeof raw.createdAt !== 'string' || typeof raw.updatedAt !== 'string') {
    return null
  }
  if (typeof raw.programUpdatedAt !== 'string') return null
  if (raw.type === 'day') {
    if (!isValidJournalDay(raw.day)) return null
    return {
      id: raw.id,
      type: 'day',
      programId: raw.programId,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      programUpdatedAt: raw.programUpdatedAt,
      day: raw.day,
    }
  }
  if (raw.type === 'rename') {
    if (typeof raw.name !== 'string') return null
    return {
      id: raw.id,
      type: 'rename',
      programId: raw.programId,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      programUpdatedAt: raw.programUpdatedAt,
      name: raw.name,
    }
  }
  return null
}

/** Parse tollerante: versione sconosciuta / JSON corrotto → null senza throw. */
export function readProgramAutosaveJournal(
  storage: Pick<Storage, 'getItem'> = localStorage,
): ProgramAutosaveJournal | null {
  try {
    const raw = storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!isObject(parsed)) return null
    if (parsed.version !== PROGRAM_AUTOSAVE_JOURNAL_VERSION) return null
    if (typeof parsed.updatedAt !== 'string') return null
    if (!Array.isArray(parsed.operations)) return null
    const operations: ProgramAutosaveJournalOp[] = []
    for (const item of parsed.operations) {
      const op = parseOp(item)
      if (op) operations.push(op)
    }
    return {
      version: PROGRAM_AUTOSAVE_JOURNAL_VERSION,
      updatedAt: parsed.updatedAt,
      operations,
    }
  } catch {
    return null
  }
}

export type JournalWriteError =
  | 'unavailable'
  | 'quota'
  | 'security'
  | 'unknown'

export type JournalWriteResult =
  | { ok: true }
  | { ok: false; error: JournalWriteError }

export const JOURNAL_NOT_PERSISTED_MESSAGE =
  'Modifica solo in memoria: non sarà recuperabile dopo aggiornamento o chiusura della pagina. Riprova quando lo storage è disponibile.'

/** True se localStorage è leggibile/scrivibile (probe non distruttivo). */
export function isProgramAutosaveJournalStorageAvailable(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): boolean {
  const probeKey = `${PROGRAM_AUTOSAVE_JOURNAL_KEY}.__probe`
  try {
    storage.setItem(probeKey, '1')
    storage.removeItem(probeKey)
    return true
  } catch {
    return false
  }
}

function classifyStorageError(err: unknown): JournalWriteError {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : ''
  const message = err instanceof Error ? err.message : String(err ?? '')
  if (name === 'QuotaExceededError' || /quota/i.test(message)) return 'quota'
  if (name === 'SecurityError' || /securityerror/i.test(message)) return 'security'
  return 'unknown'
}

export function writeProgramAutosaveJournal(
  journal: ProgramAutosaveJournal,
  storage: Pick<Storage, 'setItem'> = localStorage,
): JournalWriteResult {
  try {
    storage.setItem(PROGRAM_AUTOSAVE_JOURNAL_KEY, JSON.stringify(journal))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: classifyStorageError(err) }
  }
}

export function clearProgramAutosaveJournal(
  storage: Pick<Storage, 'removeItem'> = localStorage,
): JournalWriteResult {
  try {
    storage.removeItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: classifyStorageError(err) }
  }
}

function emptyJournal(): ProgramAutosaveJournal {
  return {
    version: PROGRAM_AUTOSAVE_JOURNAL_VERSION,
    updatedAt: nowIso(),
    operations: [],
  }
}

function upsertOp(
  journal: ProgramAutosaveJournal,
  next: ProgramAutosaveJournalOp,
): ProgramAutosaveJournal {
  // Una sola op per (type, programId): sostituisce pending precedente dello stesso tipo.
  const operations = journal.operations.filter(
    (op) => !(op.type === next.type && op.programId === next.programId),
  )
  operations.push(next)
  return {
    version: PROGRAM_AUTOSAVE_JOURNAL_VERSION,
    updatedAt: nowIso(),
    operations,
  }
}

export type JournalUpsertResult<T extends ProgramAutosaveJournalOp> = {
  op: T
  /** False se lo storage non ha accettato la scrittura: solo in memoria. */
  persisted: boolean
  write: JournalWriteResult
}

export function journalUpsertDayPending(input: {
  programId: string
  day: CustomProgramWorkoutDay
  programUpdatedAt: string
  existingId?: string
  storage?: Pick<Storage, 'getItem' | 'setItem'>
}): JournalUpsertResult<ProgramAutosaveJournalDayOp> {
  const storage = input.storage ?? localStorage
  const current = readProgramAutosaveJournal(storage) ?? emptyJournal()
  const existing = current.operations.find(
    (op) =>
      op.type === 'day' &&
      op.programId === input.programId &&
      (!input.existingId || op.id === input.existingId),
  )
  const now = nowIso()
  const op: ProgramAutosaveJournalDayOp = {
    id: existing?.id ?? newOpId('day', input.programId),
    type: 'day',
    programId: input.programId,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    programUpdatedAt: input.programUpdatedAt,
    day: input.day,
  }
  const write = writeProgramAutosaveJournal(upsertOp(current, op), storage)
  return { op, persisted: write.ok, write }
}

export function journalUpsertRenamePending(input: {
  programId: string
  name: string
  programUpdatedAt: string
  existingId?: string
  storage?: Pick<Storage, 'getItem' | 'setItem'>
}): JournalUpsertResult<ProgramAutosaveJournalRenameOp> {
  const storage = input.storage ?? localStorage
  const current = readProgramAutosaveJournal(storage) ?? emptyJournal()
  const existing = current.operations.find(
    (op) =>
      op.type === 'rename' &&
      op.programId === input.programId &&
      (!input.existingId || op.id === input.existingId),
  )
  const now = nowIso()
  const op: ProgramAutosaveJournalRenameOp = {
    id: existing?.id ?? newOpId('rename', input.programId),
    type: 'rename',
    programId: input.programId,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    programUpdatedAt: input.programUpdatedAt,
    name: input.name,
  }
  const write = writeProgramAutosaveJournal(upsertOp(current, op), storage)
  return { op, persisted: write.ok, write }
}

export function journalRemoveOp(
  opId: string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): void {
  const current = readProgramAutosaveJournal(storage)
  if (!current) return
  const operations = current.operations.filter((op) => op.id !== opId)
  if (operations.length === 0) {
    clearProgramAutosaveJournal(storage)
    return
  }
  writeProgramAutosaveJournal(
    { ...current, updatedAt: nowIso(), operations },
    storage,
  )
}

export function journalRemoveByType(
  programId: string,
  type: JournalOpType,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): void {
  const current = readProgramAutosaveJournal(storage)
  if (!current) return
  const operations = current.operations.filter(
    (op) => !(op.programId === programId && op.type === type),
  )
  if (operations.length === 0) {
    clearProgramAutosaveJournal(storage)
    return
  }
  writeProgramAutosaveJournal(
    { ...current, updatedAt: nowIso(), operations },
    storage,
  )
}

/**
 * Rimuove l’op giorno solo se il payload journal coincide con quello appena committato.
 * Evita di cancellare un mark più recente arrivato durante il commit.
 */
export function journalRemoveDayIfPayloadMatches(
  programId: string,
  day: CustomProgramWorkoutDay,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): void {
  const current = readProgramAutosaveJournal(storage)
  if (!current) return
  const op = current.operations.find(
    (item) => item.type === 'day' && item.programId === programId,
  )
  if (!op || op.type !== 'day') return
  if (JSON.stringify(op.day) !== JSON.stringify(day)) return
  journalRemoveOp(op.id, storage)
}

export function journalRemoveRenameIfPayloadMatches(
  programId: string,
  name: string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): void {
  const current = readProgramAutosaveJournal(storage)
  if (!current) return
  const op = current.operations.find(
    (item) => item.type === 'rename' && item.programId === programId,
  )
  if (!op || op.type !== 'rename') return
  if (op.name !== name) return
  journalRemoveOp(op.id, storage)
}

function dayContentEquals(
  a: CustomProgramWorkoutDay,
  b: CustomProgramWorkoutDay,
): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * Decide se un’operazione journal è ancora applicabile rispetto allo stato programmi.
 * Preferisce confronto contenuto; il timestamp è solo segnale secondario.
 */
export function disposeJournalOp(
  op: ProgramAutosaveJournalOp,
  programs: CustomProgram[],
): JournalRecoveryDisposition {
  const program = programs.find((p) => p.id === op.programId)
  if (!program) {
    return { kind: 'discard', opId: op.id, reason: 'missing_program' }
  }
  if (program.status === 'archived') {
    return { kind: 'discard', opId: op.id, reason: 'archived_program' }
  }
  if (op.type === 'day' && !isValidJournalDay(op.day)) {
    return { kind: 'discard', opId: op.id, reason: 'invalid_payload' }
  }
  if (op.type === 'rename' && typeof op.name !== 'string') {
    return { kind: 'discard', opId: op.id, reason: 'invalid_payload' }
  }

  if (op.type === 'rename') {
    if (program.name === op.name) {
      // Già applicato / idempotente: non ripetere il commit.
      return { kind: 'discard', opId: op.id, reason: 'stale_vs_program' }
    }
    if (program.updatedAt > op.programUpdatedAt) {
      // Nome diverso e programma più recente → non sovrascrivere.
      return { kind: 'discard', opId: op.id, reason: 'stale_vs_program' }
    }
    return { kind: 'apply', op }
  }

  const currentDay = program.trainingDays.find(
    (d) => d.dayNumber === op.day.dayNumber,
  )
  if (currentDay && dayContentEquals(currentDay, op.day)) {
    return { kind: 'discard', opId: op.id, reason: 'stale_vs_program' }
  }
  if (program.updatedAt > op.programUpdatedAt) {
    // Contenuto diverso e stato più recente: non ripristinare A sopra B.
    return { kind: 'discard', opId: op.id, reason: 'stale_vs_program' }
  }
  return { kind: 'apply', op }
}

export type InspectJournalBootResult = {
  journal: ProgramAutosaveJournal | null
  parseError: boolean
  unknownVersion: boolean
}

/** Ispezione boot-safe: non throw, non blocca l’app. */
export function inspectProgramAutosaveJournalBoot(
  storage: Pick<Storage, 'getItem'> = localStorage,
): InspectJournalBootResult {
  try {
    const raw = storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)
    if (!raw) {
      return { journal: null, parseError: false, unknownVersion: false }
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { journal: null, parseError: true, unknownVersion: false }
    }
    if (!isObject(parsed)) {
      return { journal: null, parseError: true, unknownVersion: false }
    }
    if (parsed.version !== PROGRAM_AUTOSAVE_JOURNAL_VERSION) {
      return { journal: null, parseError: false, unknownVersion: true }
    }
    const journal = readProgramAutosaveJournal(storage)
    return { journal, parseError: false, unknownVersion: false }
  } catch {
    return { journal: null, parseError: true, unknownVersion: false }
  }
}

/**
 * Valuta il journal rispetto ai programmi e produce report + ops da applicare.
 * Rimuove dal storage le ops discarded; lascia le apply (finché non committed).
 */
export function recoverProgramAutosaveJournal(input: {
  programs: CustomProgram[]
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}): JournalRecoveryReport {
  const storage = input.storage ?? localStorage
  const boot = inspectProgramAutosaveJournalBoot(storage)
  const userMessages: string[] = []
  if (boot.parseError) {
    clearProgramAutosaveJournal(storage)
    userMessages.push(
      'Alcune modifiche non salvate non erano leggibili ed sono state ignorate.',
    )
    return {
      applied: [],
      discarded: [],
      parseError: true,
      unknownVersion: false,
      userMessages,
    }
  }
  if (boot.unknownVersion) {
    clearProgramAutosaveJournal(storage)
    userMessages.push(
      'Il recupero delle modifiche non salvate non è compatibile con questa versione ed è stato ignorato.',
    )
    return {
      applied: [],
      discarded: [],
      parseError: false,
      unknownVersion: true,
      userMessages,
    }
  }
  if (!boot.journal || boot.journal.operations.length === 0) {
    return {
      applied: [],
      discarded: [],
      parseError: false,
      unknownVersion: false,
      userMessages,
    }
  }

  const applied: ProgramAutosaveJournalOp[] = []
  const discarded: JournalRecoveryReport['discarded'] = []
  const keep: ProgramAutosaveJournalOp[] = []

  for (const op of boot.journal.operations) {
    const disposition = disposeJournalOp(op, input.programs)
    if (disposition.kind === 'apply') {
      applied.push(disposition.op)
      keep.push(disposition.op)
    } else {
      discarded.push({ opId: disposition.opId, reason: disposition.reason })
    }
  }

  if (keep.length === 0) {
    clearProgramAutosaveJournal(storage)
  } else {
    writeProgramAutosaveJournal(
      {
        version: PROGRAM_AUTOSAVE_JOURNAL_VERSION,
        updatedAt: nowIso(),
        operations: keep,
      },
      storage,
    )
  }

  if (applied.length > 0) {
    userMessages.push(
      'Sono state recuperate modifiche al programma non ancora salvate. Puoi riprovare il salvataggio.',
    )
  } else if (discarded.length > 0) {
    const reasons = new Set(discarded.map((d) => d.reason))
    if (reasons.has('missing_program')) {
      userMessages.push(
        'Alcune modifiche non salvate riguardavano un programma non più presente ed sono state eliminate.',
      )
    }
    if (reasons.has('archived_program')) {
      userMessages.push(
        'Alcune modifiche non salvate riguardavano un programma archiviato ed sono state eliminate.',
      )
    }
    if (reasons.has('stale_vs_program')) {
      userMessages.push(
        'Alcune modifiche non salvate erano obsolete rispetto allo stato attuale ed sono state ignorate.',
      )
    }
  }

  return {
    applied,
    discarded,
    parseError: false,
    unknownVersion: false,
    userMessages,
  }
}

/** Solo test. */
export function __resetProgramAutosaveJournalForTests(
  storage: Pick<Storage, 'removeItem'> = localStorage,
): void {
  clearProgramAutosaveJournal(storage)
}
