import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  __resetProgramAutosaveRegistryForTests,
  consumeDeferredAutosaveErrors,
  flushProgramAutosave,
  notifyAutosaveFailure,
  onProgramAutosaveFailure,
  registerProgramAutosaveFlush,
} from './programAutosaveRegistry'

afterEach(() => {
  __resetProgramAutosaveRegistryForTests()
})

describe('programAutosaveRegistry', () => {
  it('flush senza handler è ok', () => {
    expect(flushProgramAutosave()).toEqual({
      ok: true,
      errors: [],
      hadPending: false,
    })
  })

  it('propaga esito del flush registrato e notifica fallimenti', () => {
    const listener = vi.fn()
    onProgramAutosaveFailure(listener)
    registerProgramAutosaveFlush(() => ({
      ok: false,
      errors: ['Archiviato'],
      hadPending: true,
    }))
    const result = flushProgramAutosave()
    expect(result.ok).toBe(false)
    expect(listener).toHaveBeenCalledWith(['Archiviato'])
    expect(consumeDeferredAutosaveErrors()).toEqual(['Archiviato'])
    expect(consumeDeferredAutosaveErrors()).toBeNull()
  })

  it('notifyAutosaveFailure memorizza errori differiti', () => {
    notifyAutosaveFailure(['Orphan'])
    expect(consumeDeferredAutosaveErrors()).toEqual(['Orphan'])
  })
})
