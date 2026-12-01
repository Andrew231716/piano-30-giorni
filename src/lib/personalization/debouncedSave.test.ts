import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedScheduler } from './debouncedSave'

describe('createDebouncedScheduler', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('default timers non lanciano Illegal invocation', () => {
    vi.useFakeTimers()
    const s = createDebouncedScheduler(100)
    expect(() => s.schedule(() => undefined)).not.toThrow()
    vi.advanceTimersByTime(100)
  })

  it('esegue il commit dopo il delay e coalesca le chiamate', () => {
    vi.useFakeTimers()
    const commits: string[] = []
    const s = createDebouncedScheduler(400)
    s.schedule(() => {
      commits.push('a')
    })
    s.schedule(() => {
      commits.push('b')
    })
    expect(commits).toEqual([])
    vi.advanceTimersByTime(399)
    expect(commits).toEqual([])
    vi.advanceTimersByTime(1)
    expect(commits).toEqual(['b'])
    expect(s.hasPending()).toBe(false)
  })

  it('flush esegue subito il pending e restituisce l’esito', () => {
    vi.useFakeTimers()
    const s = createDebouncedScheduler<{ ok: boolean }>(500)
    s.schedule(() => ({ ok: true }))
    expect(s.hasPending()).toBe(true)
    expect(s.flush()).toEqual({ ok: true })
    expect(s.hasPending()).toBe(false)
    vi.advanceTimersByTime(500)
    expect(s.flush()).toBeUndefined()
  })

  it('flush propaga ok:false del commit', () => {
    const s = createDebouncedScheduler<{ ok: false; errors: string[] }>(300)
    s.schedule(() => ({ ok: false, errors: ['fallito'] }))
    expect(s.flush()).toEqual({ ok: false, errors: ['fallito'] })
  })

  it('cancel scarta il pending senza eseguire', () => {
    vi.useFakeTimers()
    const commits: string[] = []
    const s = createDebouncedScheduler(300)
    s.schedule(() => {
      commits.push('nope')
    })
    s.cancel()
    vi.advanceTimersByTime(300)
    expect(commits).toEqual([])
    expect(s.hasPending()).toBe(false)
  })
})
