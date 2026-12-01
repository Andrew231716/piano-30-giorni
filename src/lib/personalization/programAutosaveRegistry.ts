/**
 * Bridge autosave programmi: flush osservabile prima di navigazione/smontaggio.
 * Il panel registra un handler; Layout/Training lo invocano mentre è ancora montato.
 */

export type ProgramAutosaveFlushResult = {
  ok: boolean
  errors: string[]
  hadPending: boolean
}

type FlushHandler = () => ProgramAutosaveFlushResult

let flushHandler: FlushHandler | null = null
let deferredErrors: string[] | null = null
const failureListeners = new Set<(errors: string[]) => void>()

export function registerProgramAutosaveFlush(handler: FlushHandler | null): void {
  flushHandler = handler
}

export function flushProgramAutosave(): ProgramAutosaveFlushResult {
  if (!flushHandler) {
    return { ok: true, errors: [], hadPending: false }
  }
  const result = flushHandler()
  if (!result.ok && result.errors.length > 0) {
    notifyAutosaveFailure(result.errors)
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

/** Solo test: reset moduli. */
export function __resetProgramAutosaveRegistryForTests(): void {
  flushHandler = null
  deferredErrors = null
  failureListeners.clear()
}
