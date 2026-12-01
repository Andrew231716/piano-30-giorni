import { describe, expect, it, vi } from 'vitest'
import { createProgramAutosaveLedger } from './programAutosaveLedger'

type Day = { dayNumber: number; title: string }

describe('programAutosaveLedger', () => {
  it('1. commit riuscito svuota il pending', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'A' })
    const result = ledger.flush({
      commitDay: () => ({ ok: true }),
      commitRename: () => ({ ok: true }),
    })
    expect(result).toMatchObject({
      ok: true,
      hadPending: true,
      hasUnresolved: false,
      dayCommitted: true,
    })
    expect(ledger.hasUnresolved()).toBe(false)
  })

  it('2. commit fallito conserva i dati', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    const day = { dayNumber: 2, title: 'B' }
    ledger.markDayPending('p1', day)
    const result = ledger.flush({
      commitDay: () => ({ ok: false, errors: ['boom'] }),
      commitRename: () => ({ ok: true }),
    })
    expect(result.ok).toBe(false)
    expect(result.hasUnresolved).toBe(true)
    expect(ledger.getPendingDay()).toEqual({ programId: 'p1', day })
    expect(ledger.getErrors()).toEqual(['boom'])
  })

  it('3. secondo tentativo riuscito dopo fallimento', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'X' })
    let fail = true
    const commitDay = vi.fn(() =>
      fail
        ? ({ ok: false as const, errors: ['tmp'] })
        : ({ ok: true as const }),
    )
    expect(
      ledger.flush({
        commitDay,
        commitRename: () => ({ ok: true }),
      }).ok,
    ).toBe(false)
    fail = false
    const second = ledger.flush({
      commitDay,
      commitRename: () => ({ ok: true }),
    })
    expect(second.ok).toBe(true)
    expect(commitDay).toHaveBeenCalledTimes(2)
    expect(ledger.hasUnresolved()).toBe(false)
  })

  it('4. secondo tentativo fallito resta irrisolto', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'X' })
    const commitDay = () => ({ ok: false as const, errors: ['still'] })
    expect(ledger.flush({ commitDay, commitRename: () => ({ ok: true }) }).ok).toBe(
      false,
    )
    const second = ledger.flush({
      commitDay,
      commitRename: () => ({ ok: true }),
    })
    expect(second.ok).toBe(false)
    expect(second.hasUnresolved).toBe(true)
    expect(ledger.getErrors()).toEqual(['still'])
  })

  it('5. flush senza nuove modifiche ma con errore precedente resta fail', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 3, title: 'C' })
    ledger.flush({
      commitDay: () => ({ ok: false, errors: ['prev'] }),
      commitRename: () => ({ ok: true }),
    })
    // Nessun mark nuovo: ritenta lo stesso pending
    const again = ledger.flush({
      commitDay: () => ({ ok: false, errors: ['prev'] }),
      commitRename: () => ({ ok: true }),
    })
    expect(again.ok).toBe(false)
    expect(again.hadPending).toBe(true)
    expect(again.hasUnresolved).toBe(true)
  })

  it('6. giorno ok e rinomina fallita: conserva solo rinomina', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'D' })
    ledger.markRenamePending('p1', 'Nuovo')
    const result = ledger.flush({
      commitDay: () => ({ ok: true }),
      commitRename: () => ({ ok: false, errors: ['rename fail'] }),
    })
    expect(result.ok).toBe(false)
    expect(result.dayCommitted).toBe(true)
    expect(result.renameCommitted).toBe(false)
    expect(ledger.getPendingDay()).toBeNull()
    expect(ledger.getPendingRename()).toEqual({
      programId: 'p1',
      name: 'Nuovo',
    })
  })

  it('7. rinomina ok e giorno fallito: conserva solo giorno', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'E' })
    ledger.markRenamePending('p1', 'Nome')
    const result = ledger.flush({
      commitDay: () => ({ ok: false, errors: ['day fail'] }),
      commitRename: () => ({ ok: true }),
    })
    expect(result.ok).toBe(false)
    expect(result.dayCommitted).toBe(false)
    expect(result.renameCommitted).toBe(true)
    expect(ledger.getPendingRename()).toBeNull()
    expect(ledger.getPendingDay()?.day.title).toBe('E')
  })

  it('8. entrambi falliti: conserva entrambi', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'F' })
    ledger.markRenamePending('p1', 'Z')
    const result = ledger.flush({
      commitDay: () => ({ ok: false, errors: ['d'] }),
      commitRename: () => ({ ok: false, errors: ['r'] }),
    })
    expect(result.ok).toBe(false)
    expect(ledger.getPendingDay()).not.toBeNull()
    expect(ledger.getPendingRename()).not.toBeNull()
    expect(result.errors).toEqual(['d', 'r'])
  })

  it('9. nuove modifiche durante/dopo un fail aggiornano il pending', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'old' })
    ledger.flush({
      commitDay: () => ({ ok: false, errors: ['x'] }),
      commitRename: () => ({ ok: true }),
    })
    ledger.markDayPending('p1', { dayNumber: 1, title: 'new' })
    const seen: string[] = []
    ledger.flush({
      commitDay: (_id, day) => {
        seen.push(day.title)
        return { ok: true }
      },
      commitRename: () => ({ ok: true }),
    })
    expect(seen).toEqual(['new'])
    expect(ledger.hasUnresolved()).toBe(false)
  })

  it('10. commit già riuscito non viene ripetuto', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markDayPending('p1', { dayNumber: 1, title: 'G' })
    const commitDay = vi.fn(() => ({ ok: true as const }))
    ledger.flush({ commitDay, commitRename: () => ({ ok: true }) })
    const second = ledger.flush({
      commitDay,
      commitRename: () => ({ ok: true }),
    })
    expect(commitDay).toHaveBeenCalledTimes(1)
    expect(second.hadPending).toBe(false)
    expect(second.ok).toBe(true)
  })

  it('11. timer cancellato senza commit ≠ successo (pending resta via mark)', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    // Simula: mark pending, cancel timer (nessun commit), flush deve ancora tentare
    ledger.markDayPending('p1', { dayNumber: 1, title: 'H' })
    const result = ledger.flush({
      commitDay: () => ({ ok: false, errors: ['after cancel'] }),
      commitRename: () => ({ ok: true }),
    })
    expect(result.ok).toBe(false)
    expect(ledger.hasUnresolved()).toBe(true)
  })

  it('12. navigazione resta bloccata finché unresolved', () => {
    const ledger = createProgramAutosaveLedger<Day>()
    ledger.markRenamePending('p1', 'Locked')
    const canNavigate = () => !ledger.hasUnresolved()
    expect(canNavigate()).toBe(false)
    ledger.flush({
      commitDay: () => ({ ok: true }),
      commitRename: () => ({ ok: false, errors: ['no'] }),
    })
    expect(canNavigate()).toBe(false)
    ledger.flush({
      commitDay: () => ({ ok: true }),
      commitRename: () => ({ ok: true }),
    })
    expect(canNavigate()).toBe(true)
  })
})
