/**
 * Scheduler debounce con flush esplicito (navigazione / unmount).
 * Non dipende da React: testabile in isolamento.
 */
export type DebouncedScheduler = {
  schedule: (commit: () => void) => void
  flush: () => void
  cancel: () => void
  hasPending: () => boolean
}

export function createDebouncedScheduler(
  delayMs: number,
  timers: {
    setTimeout: typeof setTimeout
    clearTimeout: typeof clearTimeout
  } = { setTimeout, clearTimeout },
): DebouncedScheduler {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: (() => void) | null = null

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
      fn?.()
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
