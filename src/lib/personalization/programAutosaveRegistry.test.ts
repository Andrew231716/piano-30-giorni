import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  __resetSharedProgramAutosaveLedgerForTests,
  createProgramAutosaveLedger,
  getSharedProgramAutosaveLedger,
} from './programAutosaveLedger'
import {
  __resetProgramAutosaveRegistryForTests,
  consumeDeferredAutosaveErrors,
  flushProgramAutosave,
  notifyAutosaveFailure,
  onProgramAutosaveFailure,
  registerProgramAutosaveFlush,
  rememberOrphanAutosaveFailure,
} from './programAutosaveRegistry'

afterEach(() => {
  __resetProgramAutosaveRegistryForTests()
  __resetSharedProgramAutosaveLedgerForTests()
})

describe('programAutosaveRegistry', () => {
  it('flush senza handler è ok', () => {
    expect(flushProgramAutosave()).toEqual({
      ok: true,
      errors: [],
      hadPending: false,
      hasUnresolved: false,
    })
  })

  it('propaga esito del flush registrato e notifica fallimenti', () => {
    const listener = vi.fn()
    onProgramAutosaveFailure(listener)
    registerProgramAutosaveFlush(() => ({
      ok: false,
      errors: ['Archiviato'],
      hadPending: true,
      hasUnresolved: true,
    }))
    const result = flushProgramAutosave()
    expect(result.ok).toBe(false)
    expect(result.hasUnresolved).toBe(true)
    expect(listener).toHaveBeenCalledWith(['Archiviato'])
    expect(consumeDeferredAutosaveErrors()).toEqual(['Archiviato'])
    expect(consumeDeferredAutosaveErrors()).toBeNull()
  })

  it('notifyAutosaveFailure memorizza errori differiti', () => {
    notifyAutosaveFailure(['Orphan'])
    expect(consumeDeferredAutosaveErrors()).toEqual(['Orphan'])
  })

  it('flush fallito resta nel registro dopo unregister', () => {
    registerProgramAutosaveFlush(() => ({
      ok: false,
      errors: ['persist'],
      hadPending: true,
      hasUnresolved: true,
    }))
    expect(flushProgramAutosave().ok).toBe(false)
    registerProgramAutosaveFlush(null)
    const orphan = flushProgramAutosave()
    expect(orphan.ok).toBe(false)
    expect(orphan.hasUnresolved).toBe(true)
    expect(orphan.errors).toEqual(['persist'])
  })

  it('register successivo non cancella orphan irrisolto', () => {
    rememberOrphanAutosaveFailure({
      ok: false,
      errors: ['keep'],
      hadPending: true,
      hasUnresolved: true,
    })
    registerProgramAutosaveFlush(() => ({
      ok: true,
      errors: [],
      hadPending: false,
      hasUnresolved: false,
    }))
    // Handler ok azzera orphan solo dopo flush riuscito
    const cleared = flushProgramAutosave()
    expect(cleared.ok).toBe(true)
    expect(flushProgramAutosave().hasUnresolved).toBe(false)
  })

  it('shared ledger sopravvive al reset handler', () => {
    const ledger = getSharedProgramAutosaveLedger<{ dayNumber: number }>()
    ledger.markDayPending('p', { dayNumber: 1 })
    expect(ledger.hasUnresolved()).toBe(true)
    registerProgramAutosaveFlush(null)
    expect(getSharedProgramAutosaveLedger().hasUnresolved()).toBe(true)
  })

  it('ledger locale e registry: fail senza pending nuovi resta fail via orphan', () => {
    const ledger = createProgramAutosaveLedger<{ t: string }>()
    ledger.markRenamePending('p', 'X')
    registerProgramAutosaveFlush(() => {
      const r = ledger.flush({
        commitDay: () => ({ ok: true }),
        commitRename: () => ({ ok: false, errors: ['rename'] }),
      })
      return {
        ok: r.ok,
        errors: r.errors,
        hadPending: r.hadPending,
        hasUnresolved: r.hasUnresolved,
      }
    })
    expect(flushProgramAutosave().ok).toBe(false)
    // Secondo flush: nessun mark nuovo, stesso pending
    const second = flushProgramAutosave()
    expect(second.ok).toBe(false)
    expect(second.hasUnresolved).toBe(true)
  })
})
