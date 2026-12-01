/**
 * Bridge autosave programmi: flush osservabile prima di navigazione/smontaggio.
 * Espone anche unresolved/errori così un flush “vuoto” non maschera fallimenti.
 */

export type ProgramAutosaveFlushResult = {
  ok: boolean
  errors: string[]
  hadPending: boolean
  hasUnresolved: boolean
}

type FlushHandler = () => ProgramAutosaveFlushResult

let flushHandler: FlushHandler | null = null
let deferredErrors: string[] | null = null
/** Snapshot unresolved se il panel si smonta con pending non salvati. */
let orphanUnresolved: ProgramAutosaveFlushResult | null = null
const failureListeners = new Set<(errors: string[]) => void>()

export function registerProgramAutosaveFlush(handler: FlushHandler | null): void {
  // Non cancellare orphanUnresolved al mount/unmount: solo un flush ok lo azzera.
  flushHandler = handler
}

export function flushProgramAutosave(): ProgramAutosaveFlushResult {
  if (!flushHandler) {
    if (orphanUnresolved && (!orphanUnresolved.ok || orphanUnresolved.hasUnresolved)) {
      return { ...orphanUnresolved }
    }
    return { ok: true, errors: [], hadPending: false, hasUnresolved: false }
  }
  const result = flushHandler()
  if (!result.ok && result.errors.length > 0) {
    notifyAutosaveFailure(result.errors)
  }
  // Flush fallito / unresolved resta nel registro anche dopo unregister.
  if (result.hasUnresolved || !result.ok) {
    orphanUnresolved = { ...result }
  } else {
    orphanUnresolved = null
  }
  return result
}

export function notifyAutosaveFailure(errors: string[]): void {
  deferredErrors = errors
  for (const listener of failureListeners) {
    listener(errors)
  }
}

/** Errori di flush avvenuti mentre l’UI non poteva aggiornarsi (es. unmount). */
export function consumeDeferredAutosaveErrors(): string[] | null {
  const next = deferredErrors
  deferredErrors = null
  return next
}

export function onProgramAutosaveFailure(
  listener: (errors: string[]) => void,
): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

/** Chiamato dal panel in cleanup se restano pending non salvati. */
export function rememberOrphanAutosaveFailure(
  result: ProgramAutosaveFlushResult,
): void {
  if (!result.ok || result.hasUnresolved) {
    orphanUnresolved = { ...result }
    if (result.errors.length > 0) notifyAutosaveFailure(result.errors)
  }
}

/** Flush/retry riuscito dal panel: azzera orphan senza passare da flushProgramAutosave. */
export function clearOrphanAutosaveFailure(): void {
  orphanUnresolved = null
}

/** Solo test: reset moduli. */
export function __resetProgramAutosaveRegistryForTests(): void {
  flushHandler = null
  deferredErrors = null
  orphanUnresolved = null
  failureListeners.clear()
}
