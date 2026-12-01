import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedScheduler } from './debouncedSave'

describe('createDebouncedScheduler', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('esegue il commit dopo il delay e coalesca le chiamate', () => {
    vi.useFakeTimers()
    const commits: string[] = []
    const s = createDebouncedScheduler(400)
    s.schedule(() => commits.push('a'))
    s.schedule(() => commits.push('b'))
    expect(commits).toEqual([])
    vi.advanceTimersByTime(399)
    expect(commits).toEqual([])
    vi.advanceTimersByTime(1)
    expect(commits).toEqual(['b'])
    expect(s.hasPending()).toBe(false)
  })

  it('flush esegue subito il pending e azzera il timer', () => {
    vi.useFakeTimers()
    const commits: string[] = []
    const s = createDebouncedScheduler(500)
    s.schedule(() => commits.push('flush-me'))
    expect(s.hasPending()).toBe(true)
    s.flush()
    expect(commits).toEqual(['flush-me'])
    expect(s.hasPending()).toBe(false)
    vi.advanceTimersByTime(500)
    expect(commits).toEqual(['flush-me'])
  })

  it('cancel scarta il pending senza eseguire', () => {
    vi.useFakeTimers()
    const commits: string[] = []
    const s = createDebouncedScheduler(300)
    s.schedule(() => commits.push('nope'))
    s.cancel()
    vi.advanceTimersByTime(300)
    expect(commits).toEqual([])
    expect(s.hasPending()).toBe(false)
  })
})
