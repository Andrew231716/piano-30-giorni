/**
 * Ledger autosave programmi: conserva operazioni finché il commit non è confermato.
 * Un flush fallito lascia i dati pendenti → i retry successivi riprovano il salvataggio.
 */

export type SaveResult = { ok: true } | { ok: false; errors: string[] }

export type PendingDayPayload<TDay> = {
  programId: string
  day: TDay
}

export type PendingRenamePayload = {
  programId: string
  name: string
}

export type LedgerFlushResult = {
  ok: boolean
  errors: string[]
  /** C’erano operazioni da tentare (o errori irrisolti). */
  hadPending: boolean
  /** Restano operazioni non confermate dopo il flush. */
  hasUnresolved: boolean
  dayCommitted: boolean
  renameCommitted: boolean
}

export type ProgramAutosaveLedger<TDay> = {
  markDayPending: (programId: string, day: TDay) => void
  markRenamePending: (programId: string, name: string) => void
  /** True se giorno e/o rinomina non sono ancora confermati. */
  hasUnresolved: () => boolean
  getPendingDay: () => PendingDayPayload<TDay> | null
  getPendingRename: () => PendingRenamePayload | null
  getErrors: () => string[]
  /**
   * Tenta i commit pendenti. Cancella solo le operazioni riuscite.
   * Non interpreta un timer cancellato come successo.
   */
  flush: (commits: {
    commitDay: (programId: string, day: TDay) => SaveResult
    commitRename: (programId: string, name: string) => SaveResult
  }) => LedgerFlushResult
  /** Solo test / reset editor. */
  reset: () => void
}

export function createProgramAutosaveLedger<TDay>(): ProgramAutosaveLedger<TDay> {
  let pendingDay: PendingDayPayload<TDay> | null = null
  let pendingRename: PendingRenamePayload | null = null
  let errors: string[] = []

  function hasUnresolved(): boolean {
    return pendingDay != null || pendingRename != null
  }

  return {
    markDayPending(programId, day) {
      pendingDay = { programId, day }
    },
    markRenamePending(programId, name) {
      pendingRename = { programId, name }
    },
    hasUnresolved,
    getPendingDay: () => pendingDay,
    getPendingRename: () => pendingRename,
    getErrors: () => [...errors],
    flush(commits) {
      const hadPending = hasUnresolved()
      const nextErrors: string[] = []
      let dayCommitted = false
      let renameCommitted = false

      if (pendingDay) {
        const result = commits.commitDay(pendingDay.programId, pendingDay.day)
        if (result.ok) {
          pendingDay = null
          dayCommitted = true
        } else {
          nextErrors.push(...result.errors)
        }
      }

      if (pendingRename) {
        const result = commits.commitRename(
          pendingRename.programId,
          pendingRename.name,
        )
        if (result.ok) {
          pendingRename = null
          renameCommitted = true
        } else {
          nextErrors.push(...result.errors)
        }
      }

      errors = nextErrors
      const unresolved = hasUnresolved()
      return {
        ok: !unresolved,
        errors: unresolved ? nextErrors : [],
        hadPending,
        hasUnresolved: unresolved,
        dayCommitted,
        renameCommitted,
      }
    },
    reset() {
      pendingDay = null
      pendingRename = null
      errors = []
    },
  }
}

/**
 * Ledger di sessione: sopravvive a unmount del panel così i pending
 * non spariscono solo perché il componente si è smontato.
 */
let sharedLedger: ProgramAutosaveLedger<unknown> | null = null

export function getSharedProgramAutosaveLedger<TDay>(): ProgramAutosaveLedger<TDay> {
  if (!sharedLedger) {
    sharedLedger = createProgramAutosaveLedger<unknown>()
  }
  return sharedLedger as ProgramAutosaveLedger<TDay>
}

/** Solo test. */
export function __resetSharedProgramAutosaveLedgerForTests(): void {
  sharedLedger?.reset()
  sharedLedger = null
}
