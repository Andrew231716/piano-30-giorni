import { afterEach, describe, expect, it } from 'vitest'
import {
  PROGRAM_AUTOSAVE_JOURNAL_KEY,
  __resetProgramAutosaveJournalForTests,
  clearProgramAutosaveJournal,
  disposeJournalOp,
  inspectProgramAutosaveJournalBoot,
  journalRemoveByType,
  journalRemoveOp,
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

const day = (title: string): CustomProgramWorkoutDay => ({
  dayNumber: 1,
  kind: 'activity',
  title,
  durationMinutes: 30,
  focus: 'focus',
  blocks: [
    {
      exercise: { source: 'builtin', id: 'ex-1' },
      durationMinutes: 10,
    },
  ],
  cooldownNote: 'ok',
})

function program(partial: Partial<CustomProgram> & Pick<CustomProgram, 'id'>): CustomProgram {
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

describe('programAutosaveJournal', () => {
  it('pending sopravvive a unmount (storage indipendente dal ledger in-memory)', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('A'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    // Simula unmount: solo ricalcolo da storage
    const again = readProgramAutosaveJournal(storage)
    expect(again?.operations).toHaveLength(1)
    expect(again?.operations[0]?.type).toBe('day')
  })

  it('pending sopravvive a refresh (rilettura storage)', () => {
    const storage = memoryStorage()
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'Nuovo',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const reloaded = readProgramAutosaveJournal(storage)
    expect(reloaded?.operations[0]).toMatchObject({
      type: 'rename',
      name: 'Nuovo',
    })
  })

  it('pending recuperato correttamente via recover', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('Rec'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [program({ id: 'p1' })],
      storage,
    })
    expect(report.applied).toHaveLength(1)
    expect(report.applied[0]).toMatchObject({ type: 'day' })
    expect(report.userMessages.some((m) => /recuperate/i.test(m))).toBe(true)
  })

  it('recupero dopo commit fallito mantiene il journal', () => {
    const storage = memoryStorage()
    const { op } = journalUpsertDayPending({
      programId: 'p1',
      day: day('Fail'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    // Fallimento commit → non rimuovere
    expect(readProgramAutosaveJournal(storage)?.operations[0]?.id).toBe(op.id)
    const report = recoverProgramAutosaveJournal({
      programs: [program({ id: 'p1' })],
      storage,
    })
    expect(report.applied[0]?.id).toBe(op.id)
  })

  it('recupero dopo commit parziale: day rimosso, rename resta', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('D'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'R',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalRemoveByType('p1', 'day', storage)
    const left = readProgramAutosaveJournal(storage)
    expect(left?.operations).toHaveLength(1)
    expect(left?.operations[0]?.type).toBe('rename')
  })

  it('commit riuscito rimuove l’operazione dal journal', () => {
    const storage = memoryStorage()
    const { op } = journalUpsertRenamePending({
      programId: 'p1',
      name: 'X',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalRemoveOp(op.id, storage)
    expect(readProgramAutosaveJournal(storage)).toBeNull()
  })

  it('recupero senza doppio commit: stesso contenuto già salvato → discard', () => {
    const savedDay = day('Same')
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: savedDay,
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [
        program({
          id: 'p1',
          updatedAt: '2026-01-02T00:00:00.000Z',
          trainingDays: [savedDay],
        }),
      ],
      storage,
    })
    expect(report.applied).toHaveLength(0)
    expect(report.discarded[0]?.reason).toBe('stale_vs_program')
  })

  it('programma inesistente', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'gone',
      day: day('X'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [program({ id: 'other' })],
      storage,
    })
    expect(report.applied).toHaveLength(0)
    expect(report.discarded[0]?.reason).toBe('missing_program')
    expect(readProgramAutosaveJournal(storage)).toBeNull()
  })

  it('programma archiviato', () => {
    const storage = memoryStorage()
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'Arch',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [program({ id: 'p1', status: 'archived' })],
      storage,
    })
    expect(report.discarded[0]?.reason).toBe('archived_program')
  })

  it('journal corrotto non blocca e viene pulito', () => {
    const storage = memoryStorage({
      [PROGRAM_AUTOSAVE_JOURNAL_KEY]: '{not-json',
    })
    const boot = inspectProgramAutosaveJournalBoot(storage)
    expect(boot.parseError).toBe(true)
    const report = recoverProgramAutosaveJournal({
      programs: [],
      storage,
    })
    expect(report.parseError).toBe(true)
    expect(storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)).toBeNull()
  })

  it('versione journal sconosciuta', () => {
    const storage = memoryStorage({
      [PROGRAM_AUTOSAVE_JOURNAL_KEY]: JSON.stringify({
        version: 99,
        updatedAt: '2026-01-01T00:00:00.000Z',
        operations: [],
      }),
    })
    const report = recoverProgramAutosaveJournal({
      programs: [],
      storage,
    })
    expect(report.unknownVersion).toBe(true)
    expect(storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)).toBeNull()
  })

  it('modifiche più recenti rispetto al payload recuperato → discard', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('Old'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const report = recoverProgramAutosaveJournal({
      programs: [
        program({
          id: 'p1',
          updatedAt: '2026-06-01T00:00:00.000Z',
          trainingDays: [day('Newer')],
        }),
      ],
      storage,
    })
    expect(report.discarded[0]?.reason).toBe('stale_vs_program')
    expect(report.applied).toHaveLength(0)
  })

  it('più operazioni pendenti sullo stesso programma (day + rename)', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('D'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'Both',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    const j = readProgramAutosaveJournal(storage)
    expect(j?.operations).toHaveLength(2)
    expect(j?.operations.map((o) => o.type).sort()).toEqual(['day', 'rename'])
  })

  it('pulizia delle operazioni concluse', () => {
    const storage = memoryStorage()
    journalUpsertDayPending({
      programId: 'p1',
      day: day('D'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalUpsertRenamePending({
      programId: 'p1',
      name: 'N',
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage,
    })
    journalRemoveByType('p1', 'day', storage)
    journalRemoveByType('p1', 'rename', storage)
    expect(readProgramAutosaveJournal(storage)).toBeNull()
    clearProgramAutosaveJournal(storage)
    expect(storage.getItem(PROGRAM_AUTOSAVE_JOURNAL_KEY)).toBeNull()
  })

  it('disposeJournalOp: apply quando programma allineato', () => {
    const { op } = journalUpsertDayPending({
      programId: 'p1',
      day: day('Live'),
      programUpdatedAt: '2026-01-01T00:00:00.000Z',
      storage: memoryStorage(),
    })
    const d = disposeJournalOp(op, [program({ id: 'p1' })])
    expect(d.kind).toBe('apply')
  })

  it('write di ops invalide in storage viene filtrato in lettura', () => {
    const storage = memoryStorage()
    writeProgramAutosaveJournal(
      {
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        operations: [
          {
            id: 'bad',
            type: 'day',
            programId: 'p1',
            createdAt: 'x',
            updatedAt: 'x',
            programUpdatedAt: 'x',
            day: { broken: true },
          } as never,
        ],
      },
      storage,
    )
    expect(readProgramAutosaveJournal(storage)?.operations).toEqual([])
  })
})
