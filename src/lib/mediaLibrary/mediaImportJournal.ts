/**
 * Journal import media (Sprint 4.1).
 *
 * localStorage e IndexedDB non sono atomici insieme.
 * Ciclo di recupero:
 * 1. Snapshot media corrente → store IndexedDB `recovery`
 * 2. Journal localStorage: phase=preparing
 * 3. Commit nuovi media → journal phase=media_committed + pendingStateJson
 * 4. Commit AppState (React/localStorage) → journal phase=state_committed → clear
 *
 * Al boot / reload:
 * - media_committed + pendingStateJson → completa lo state commit
 * - se fallisce → rollback media dallo snapshot recovery
 * - rollback_failed → messaggio, nessun wipe automatico
 */

import type { AppState } from '../../types'
import { importBackupJson } from '../backupImport'
import {
  idbRequest,
  MediaDbError,
  runMediaTransaction,
} from './mediaDatabase'
import {
  MEDIA_IMPORT_JOURNAL_KEY,
  MEDIA_RECOVERY_STORE,
  type MediaAssetRecord,
} from './mediaTypes'

export type MediaImportJournalPhase =
  | 'idle'
  | 'preparing'
  | 'media_committed'
  | 'state_committed'
  | 'rolling_back'
  | 'rollback_failed'

export type MediaImportJournal = {
  version: 1
  phase: MediaImportJournalPhase
  startedAt: string
  updatedAt: string
  mediaCount?: number
  /** AppState validato da applicare dopo media commit. */
  pendingStateJson?: string
  error?: string
}

const RECOVERY_SNAPSHOT_ID = 'pre-import'

type RecoveryRow = {
  id: typeof RECOVERY_SNAPSHOT_ID
  /** Record già in forma stored (ArrayBuffer) o MediaAssetRecord serializzabile. */
  assets: unknown[]
  savedAt: string
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readMediaImportJournal(): MediaImportJournal | null {
  try {
    const raw = localStorage.getItem(MEDIA_IMPORT_JOURNAL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!isObject(parsed) || parsed.version !== 1) return null
    if (typeof parsed.phase !== 'string') return null
    return parsed as MediaImportJournal
  } catch {
    return null
  }
}

export function writeMediaImportJournal(
  journal: MediaImportJournal,
): void {
  localStorage.setItem(MEDIA_IMPORT_JOURNAL_KEY, JSON.stringify(journal))
}

export function clearMediaImportJournal(): void {
  localStorage.removeItem(MEDIA_IMPORT_JOURNAL_KEY)
}

export function beginImportJournal(partial?: {
  mediaCount?: number
}): MediaImportJournal {
  const now = new Date().toISOString()
  const journal: MediaImportJournal = {
    version: 1,
    phase: 'preparing',
    startedAt: now,
    updatedAt: now,
    mediaCount: partial?.mediaCount,
  }
  writeMediaImportJournal(journal)
  return journal
}

export function markJournalMediaCommitted(
  pendingState: AppState,
  mediaCount: number,
): MediaImportJournal {
  const prev = readMediaImportJournal()
  const now = new Date().toISOString()
  const journal: MediaImportJournal = {
    version: 1,
    phase: 'media_committed',
    startedAt: prev?.startedAt ?? now,
    updatedAt: now,
    mediaCount,
    pendingStateJson: JSON.stringify(pendingState),
  }
  writeMediaImportJournal(journal)
  return journal
}

export function markJournalStateCommitted(): void {
  const prev = readMediaImportJournal()
  const now = new Date().toISOString()
  writeMediaImportJournal({
    version: 1,
    phase: 'state_committed',
    startedAt: prev?.startedAt ?? now,
    updatedAt: now,
    mediaCount: prev?.mediaCount,
  })
  clearMediaImportJournal()
}

export function markJournalRollbackFailed(error: string): void {
  const prev = readMediaImportJournal()
  const now = new Date().toISOString()
  writeMediaImportJournal({
    version: 1,
    phase: 'rollback_failed',
    startedAt: prev?.startedAt ?? now,
    updatedAt: now,
    mediaCount: prev?.mediaCount,
    pendingStateJson: prev?.pendingStateJson,
    error,
  })
}

/** Salva snapshot media pre-import nello store recovery. */
export async function saveRecoveryMediaSnapshot(
  assets: MediaAssetRecord[],
  toStored: (r: MediaAssetRecord) => Promise<unknown>,
): Promise<void> {
  const stored = await Promise.all(assets.map((a) => toStored(a)))
  const row: RecoveryRow = {
    id: RECOVERY_SNAPSHOT_ID,
    assets: stored,
    savedAt: new Date().toISOString(),
  }
  await runMediaTransaction(
    'readwrite',
    async (store) => {
      await idbRequest(store.put(row))
    },
    MEDIA_RECOVERY_STORE,
  )
}

export async function loadRecoveryMediaSnapshot(
  fromStored: (row: unknown) => MediaAssetRecord,
): Promise<MediaAssetRecord[] | null> {
  try {
    const row = await runMediaTransaction(
      'readonly',
      async (store) => {
        return (await idbRequest(
          store.get(RECOVERY_SNAPSHOT_ID),
        )) as RecoveryRow | undefined
      },
      MEDIA_RECOVERY_STORE,
    )
    if (!row || !Array.isArray(row.assets)) return null
    return row.assets.map((a) => fromStored(a))
  } catch {
    return null
  }
}

export async function clearRecoveryMediaSnapshot(): Promise<void> {
  try {
    await runMediaTransaction(
      'readwrite',
      async (store) => {
        await idbRequest(store.delete(RECOVERY_SNAPSHOT_ID))
      },
      MEDIA_RECOVERY_STORE,
    )
  } catch {
    /* ignore */
  }
}

export type ImportRecoveryResult =
  | {
      ok: true
      action: 'none' | 'applied_pending_state' | 'rolled_back_media'
      state?: AppState
      message?: string
    }
  | {
      ok: false
      action: 'rollback_failed' | 'pending_invalid'
      error: string
      journal: MediaImportJournal
    }

/**
 * Recupero dopo reload / crash a metà import.
 * Non cancella automaticamente asset senza tentare il ripristino.
 */
export async function recoverInterruptedMediaImport(deps: {
  fromStored: (row: unknown) => MediaAssetRecord
  replaceAllMediaAssets: (records: MediaAssetRecord[]) => Promise<void>
}): Promise<ImportRecoveryResult> {
  const journal = readMediaImportJournal()
  if (!journal || journal.phase === 'idle' || journal.phase === 'state_committed') {
    return { ok: true, action: 'none' }
  }

  if (journal.phase === 'rollback_failed') {
    return {
      ok: false,
      action: 'rollback_failed',
      error:
        journal.error ??
        'Recupero import incompleto. Esporta i dati e riprova l’import.',
      journal,
    }
  }

  if (journal.phase === 'preparing') {
    // Media non ancora sostituiti (o sostituzione fallita): pulisci journal.
    clearMediaImportJournal()
    await clearRecoveryMediaSnapshot()
    return { ok: true, action: 'none', message: 'Import interrotto prima del commit media.' }
  }

  if (journal.phase === 'media_committed' && journal.pendingStateJson) {
    const parsed = importBackupJson(journal.pendingStateJson)
    if (!parsed.ok) {
      // State pending invalido: prova rollback media
      const snap = await loadRecoveryMediaSnapshot(deps.fromStored)
      if (snap) {
        try {
          await deps.replaceAllMediaAssets(snap)
          clearMediaImportJournal()
          await clearRecoveryMediaSnapshot()
          return {
            ok: true,
            action: 'rolled_back_media',
            message: 'Stato import non valido: immagini ripristinate.',
          }
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Rollback media fallito.'
          markJournalRollbackFailed(msg)
          return {
            ok: false,
            action: 'rollback_failed',
            error: msg,
            journal: readMediaImportJournal()!,
          }
        }
      }
      return {
        ok: false,
        action: 'pending_invalid',
        error: parsed.error,
        journal,
      }
    }
    // Completa commit state
    markJournalStateCommitted()
    await clearRecoveryMediaSnapshot()
    return {
      ok: true,
      action: 'applied_pending_state',
      state: parsed.state,
      message: 'Import ripreso dopo interruzione.',
    }
  }

  if (journal.phase === 'rolling_back') {
    const snap = await loadRecoveryMediaSnapshot(deps.fromStored)
    if (!snap) {
      markJournalRollbackFailed('Snapshot di recupero assente.')
      return {
        ok: false,
        action: 'rollback_failed',
        error: 'Snapshot di recupero assente.',
        journal: readMediaImportJournal()!,
      }
    }
    try {
      await deps.replaceAllMediaAssets(snap)
      clearMediaImportJournal()
      await clearRecoveryMediaSnapshot()
      return { ok: true, action: 'rolled_back_media' }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Rollback fallito.'
      markJournalRollbackFailed(msg)
      return {
        ok: false,
        action: 'rollback_failed',
        error: msg,
        journal: readMediaImportJournal()!,
      }
    }
  }

  // preparing già gestito; altri → clear soft
  clearMediaImportJournal()
  return { ok: true, action: 'none' }
}

export function journalUserMessage(
  result: ImportRecoveryResult,
): string | null {
  if (!result.ok) {
    return result.error
  }
  if (result.action === 'applied_pending_state') {
    return result.message ?? 'Import completato dopo ripresa.'
  }
  if (result.action === 'rolled_back_media') {
    return result.message ?? 'Immagini ripristinate dopo import interrotto.'
  }
  return null
}

export { MediaDbError }
