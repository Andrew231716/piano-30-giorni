import { afterEach, describe, expect, it, vi } from 'vitest'
import { createProgramAutosaveLedger } from './programAutosaveLedger'
import {
  JOURNAL_NOT_PERSISTED_MESSAGE,
  PROGRAM_AUTOSAVE_JOURNAL_KEY,
  __resetProgramAutosaveJournalForTests,
  disposeJournalOp,
  isProgramAutosaveJournalStorageAvailable,
  journalRemoveDayIfPayloadMatches,
  journalUpsertDayPending,
  journalUpsertRenamePending,
  readProgramAutosaveJournal,
  recoverProgramAutosaveJournal,
  writeProgramAutosaveJournal,
} from './programAutosaveJournal'
import type { CustomProgram, CustomProgramWorkoutDay } from './types'

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key) {
      map.delete(key)
    },
    setItem(key, value) {
      map.set(key, String(value))
    },
  }
}

function throwingStorage(error: Error): Storage {
  return {
    get length() {
      return 0
    },
    clear() {},
    getItem() {
      return null
    },
    key() {
      return null
    },
    removeItem() {
      throw error
    },
    setItem() {
      throw error
    },
  }
}

const day = (title: string): CustomProgramWorkoutDay => ({
  dayNumber: 1,
  kind: 'activity',
  title,
  durationMinutes: 30,
  focus: 'focus',
  blocks: [{ exercise: { source: 'builtin', id: 'ex-1' }, durationMinutes: 10 }],
  cooldownNote: 'ok',
})

function program(
  partial: Partial<CustomProgram> & Pick<CustomProgram, 'id'>,
): CustomProgram {
  return {
    id: partial.id,
    name: partial.name ?? 'Prog',
    description: '',
    type: 'training',
    status: partial.status ?? 'draft',
    durationDays: 30,
    nutritionDays: [],
    trainingDays: partial.trainingDays ?? [day('base')],
    source: { kind: 'blank' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: partial.updatedAt ?? '2026-01-01T00:00:00.000Z',
  }
}

afterEach(() => {
  __resetProgramAutosaveJournalForTests()
})

describe('Sprint 5.2.3 — journal storage readiness', () => {
  it('localStorage disponibile: upsert persistito', () => {
    const storage = memoryStorage()
    expect(isProgramAutosaveJournalStorageAvailable(storage)).toBe(true)
    const result = journalUpsertDayPending({
      programId: 'p1',
      day: day('A'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    expect(result.persisted).toBe(true)
    expect(result.write.ok).toBe(true)
    expect(readProgramAutosaveJournal(storage)?.operations).toHaveLength(1)
  })

  it('quota esaurita: persisted=false e messaggio dedicato', () => {
    const err = new Error('Quota exceeded')
    err.name = 'QuotaExceededError'
    const storage = throwingStorage(err)
    const result = journalUpsertDayPending({
      programId: 'p1',
      day: day('Q'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    expect(result.persisted).toBe(false)
    expect(result.write).toEqual({ ok: false, error: 'quota' })
    expect(JOURNAL_NOT_PERSISTED_MESSAGE).toMatch(/solo in memoria/i)
  })

  it('SecurityError: persisted=false', () => {
    const err = new Error('blocked')
    err.name = 'SecurityError'
    const result = journalUpsertRenamePending({
      programId: 'p1',
      name: 'X',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage: throwingStorage(err),
    })
    expect(result.persisted).toBe(false)
    expect(result.write).toEqual({ ok: false, error: 'security' })
  })

  it('journal vuoto / assente: recover senza messaggi di recupero', () => {
    const report = recoverProgramAutosaveJournal({
      programs: [program({ id: 'p1' })],
      storage: memoryStorage(),
    })
    expect(report.applied).toEqual([])
    expect(report.userMessages.some((m) => /recuperate/i.test(m))).toBe(false)
  })

  it('write fallita non lascia credere che il journal sia salvato', () => {
    const err = new Error('Quota exceeded')
    err.name = 'QuotaExceededError'
    const storage = throwingStorage(err)
    journalUpsertDayPending({
      programId: 'p1',
      day: day('Ghost'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    expect(storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)).toBeNull()
  })
})

describe('Sprint 5.2.3 — concorrenza ledger/journal', () => {
  it('modifica B durante commit di A: B resta pending', () => {
    const ledger = createProgramAutosaveLedger<CustomProgramWorkoutDay>()
    ledger.markDayPending('p1', day('A'))
    const result = ledger.flush({
      commitDay: () => {
        ledger.markDayPending('p1', day('B'))
        return { ok: true }
      },
      commitRename: () => ({ ok: true }),
    })
    expect(result.dayCommitted).toBe(true)
    expect(ledger.getPendingDay()?.day.title).toBe('B')
    expect(ledger.hasUnresolved()).toBe(true)
  })

  it('due flush ravvicinati: secondo senza pending non ripete commit', () => {
    const ledger = createProgramAutosaveLedger<CustomProgramWorkoutDay>()
    const commitDay = vi.fn(() => ({ ok: true as const }))
    ledger.markDayPending('p1', day('Once'))
    expect(ledger.flush({ commitDay, commitRename: () => ({ ok: true }) }).ok).toBe(
      true,
    )
    expect(
      ledger.flush({ commitDay, commitRename: () => ({ ok: true }) }).hadPending,
    ).toBe(false)
    expect(commitDay).toHaveBeenCalledTimes(1)
  })

  it('remove journal solo se payload coincide (non cancella B)', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('A'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalUpsertDayPending({
      programId: 'p1',
      day: day('B'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalRemoveDayIfPayloadMatches('p1', day('A'), storage)
    expect(readProgramAutosaveJournal(storage)?.operations[0]).toMatchObject({
      type: 'day',
      day: expect.objectContaining({ title: 'B' }),
    })
  })

  it('recupero A scartato se programma contiene già B (contenuto)', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('A'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [
        program({
          id: 'p1',
          updatedAt: '2026-02-01T00:00:00.000Z',
          trainingDays: [day('B')],
        }),
      ],
      storage,
    })
    expect(report.applied).toHaveLength(0)
    expect(report.discarded[0]?.reason).toBe('stale_vs_program')
  })

  it('giorno ok / rinomina fail: journal conserva solo rename', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('D'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'Nuovo',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalRemoveDayIfPayloadMatches('p1', day('D'), storage)
    const left = readProgramAutosaveJournal(storage)
    expect(left?.operations).toHaveLength(1)
    expect(left?.operations[0]?.type).toBe('rename')
  })

  it('dispose: contenuto già uguale → no doppio commit anche con stesso timestamp', () => {
    const same = day('Same')
    const op = journalUpsertDayPending({
      programId: 'p1',
      day: same,
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage: memoryStorage(),
    }).op
    const d = disposeJournalOp(
      op,
      [program({ id: 'p1', trainingDays: [same] })],
    )
    expect(d.kind).toBe('discard')
  })
})

describe('Sprint 5.2.3 — integrity constants', () => {
  it('non altera Schema 4 / storage key / media db name', async () => {
    const { SCHEMA_VERSION, STORAGE_KEY } = await import('../../types')
    const { MEDIA_DB_NAME } = await import('../mediaLibrary/mediaTypes')
    expect(SCHEMA_VERSION).toBe(4)
    expect(STORAGE_KEY).toBe('piano30.state.v1')
    expect(MEDIA_DB_NAME).toBe('piano30-media-v1')
  })

  it('writeProgramAutosaveJournal espone esito esplicito', () => {
    const storage = memoryStorage()
    const ok = writeProgramAutosaveJournal(
      {
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        operations: [],
      },
      storage,
    )
    expect(ok).toEqual({ ok: true })
    const err = new Error('Quota exceeded')
    err.name = 'QuotaExceededError'
    const fail = writeProgramAutosaveJournal(
      {
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        operations: [],
      },
      throwingStorage(err),
    )
    expect(fail.ok).toBe(false)
  })
})
