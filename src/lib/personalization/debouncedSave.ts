/**
 * Scheduler debounce con flush esplicito che propaga l’esito del commit.
 * Non dipende da React: testabile in isolamento.
 */

export type DebouncedScheduler<T = void> = {
  schedule: (commit: () => T) => void
  /** Esegue il pending immediatamente. `undefined` se non c’era nulla in coda. */
  flush: () => T | undefined
  cancel: () => void
  hasPending: () => boolean
}

const defaultTimers = {
  // Bind via globalThis: `timers.setTimeout` non deve perdere il this di window
  // (altrimenti Illegal invocation e il debounce non parte mai).
  setTimeout: ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
    globalThis.setTimeout(handler, timeout, ...args)) as typeof setTimeout,
  clearTimeout: ((id?: ReturnType<typeof setTimeout>) =>
    globalThis.clearTimeout(id)) as typeof clearTimeout,
}

export function createDebouncedScheduler<T = void>(
  delayMs: number,
  timers: {
    setTimeout: typeof setTimeout
    clearTimeout: typeof clearTimeout
  } = defaultTimers,
): DebouncedScheduler<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: (() => T) | null = null

  return {
    schedule(commit) {
      pending = commit
      if (timer != null) timers.clearTimeout(timer)
      timer = timers.setTimeout(() => {
        timer = null
        const fn = pending
        pending = null
        fn?.()
      }, delayMs)
    },
    flush() {
      if (timer != null) timers.clearTimeout(timer)
      timer = null
      const fn = pending
      pending = null
      if (!fn) return undefined
      return fn()
    },
    cancel() {
      if (timer != null) timers.clearTimeout(timer)
      timer = null
      pending = null
    },
    hasPending() {
      return pending != null
    },
  }
}
