/**
 * Hook deterministici per E2E: forzano fallimenti di commit giorno/rinomina.
 * Nessun effetto in assenza di configurazione window.
 */

export type AutosaveFailConfig = {
  /** Fallisci i commit giorno (true = sempre, number = N volte). */
  day?: boolean | number
  /** Fallisci i commit rinomina. */
  rename?: boolean | number
  message?: string
}

export type AutosaveFlushFn = () => {
  ok: boolean
  errors: string[]
  hadPending: boolean
  hasUnresolved: boolean
}

declare global {
  interface Window {
    __piano30AutosaveFail?: AutosaveFailConfig
    /** Solo DEV/E2E: flush manuale del ledger programmi. */
    __piano30FlushProgramAutosave?: AutosaveFlushFn
  }
}

export function installProgramAutosaveTestFlush(flush: AutosaveFlushFn): () => void {
  if (typeof window === 'undefined') return () => {}
  window.__piano30FlushProgramAutosave = flush
  return () => {
    if (window.__piano30FlushProgramAutosave === flush) {
      delete window.__piano30FlushProgramAutosave
    }
  }
}

function takeFailure(
  kind: 'day' | 'rename',
): string[] | null {
  if (typeof window === 'undefined') return null
  const cfg = window.__piano30AutosaveFail
  if (!cfg) return null
  const current = cfg[kind]
  if (current === true) {
    return [cfg.message ?? 'Salvataggio simulato fallito (test).']
  }
  if (typeof current === 'number' && current > 0) {
    const next = current - 1
    cfg[kind] = next > 0 ? next : false
    return [cfg.message ?? 'Salvataggio simulato fallito (test).']
  }
  return null
}

/** Se configurato, restituisce errori e non lascia procedere il commit reale. */
export function consumeForcedAutosaveFailure(
  kind: 'day' | 'rename',
): string[] | null {
  return takeFailure(kind)
}
