/**
 * Sprint 4.1 — Media reliability: import/rollback, hash, quota, object URL, recovery.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCHEMA_VERSION } from '../../types'
import { createDefaultState } from '../storage'
import {
  buildMediaEnrichedBackup,
  detectBackupKind,
  finalizeMediaImportStateCommit,
  importBackupWithMedia,
  rollbackMediaImport,
} from './mediaBackup'
import { deleteMediaDatabase } from './mediaDatabase'
import { hashBlob } from './mediaIntegrity'
import {
  clearMediaImportJournal,
  clearRecoveryMediaSnapshot,
  markJournalMediaCommitted,
  readMediaImportJournal,
  recoverInterruptedMediaImport,
  saveRecoveryMediaSnapshot,
  writeMediaImportJournal,
} from './mediaImportJournal'
import {
  clearMediaObjectUrlCache,
  mediaObjectCacheKey,
  mediaObjectUrlCacheSize,
  mediaObjectUrlRefCount,
  releaseMediaObjectUrl,
  retainMediaObjectUrl,
} from './mediaObjectUrl'
import {
  classifyStorageError,
  estimateMediaStorage,
  quotaUserMessage,
} from './mediaQuota'
import {
  clearAllMediaAssets,
  exportAllMediaRecords,
  getMediaAsset,
  normalizeMediaRecord,
  putMediaAsset,
  replaceAllMediaAssets,
  serializeMediaAsset,
} from './mediaRepository'
import {
  MEDIA_ASSET_FORMAT_VERSION,
  MEDIA_IMPORT_JOURNAL_KEY,
  MEDIA_LIMITS,
  newMediaAssetId,
  type MediaAssetRecord,
} from './mediaTypes'
import { MediaDbError } from './mediaDatabase'

function makeRecord(
  overrides: Partial<MediaAssetRecord> & { payload?: number } = {},
): MediaAssetRecord {
  const payload = overrides.payload ?? 7
  const { payload: _p, ...rest } = overrides
  void _p
  const id = rest.id ?? newMediaAssetId()
  const bytes = new Uint8Array([payload, payload + 1, payload + 2, payload + 3])
  const blob = rest.blob ?? new Blob([bytes], { type: 'image/png' })
  return {
    id,
    blob,
    mimeType: 'image/png',
    fileName: 't.png',
    sizeBytes: blob.size,
    width: 8,
    height: 8,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    source: 'upload',
    formatVersion: MEDIA_ASSET_FORMAT_VERSION,
    ...rest,
  }
}

function stateWithFoodMedia(assetId: string) {
  const state = createDefaultState()
  state.profile.schemaVersion = SCHEMA_VERSION
  state.profile.onboarded = true
  state.userFoodLibrary = [
    {
      id: 'user-food-rel-1',
      name: 'Con foto',
      category: 'fruit',
      caloriesPer100g: 40,
      proteinPer100g: 0,
      carbsPer100g: 10,
      fatPer100g: 0,
      mediaAssetId: assetId,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  ]
  return state
}

beforeEach(async () => {
  clearMediaObjectUrlCache()
  clearMediaImportJournal()
  localStorage.removeItem(MEDIA_IMPORT_JOURNAL_KEY)
  await deleteMediaDatabase()
})

afterEach(() => {
  clearMediaObjectUrlCache()
  clearMediaImportJournal()
  vi.restoreAllMocks()
})

describe('Failure injection e rollback', () => {
  it('A: errore prima del commit IndexedDB lascia media e stato intatti', async () => {
    const existing = makeRecord({ id: 'media-keep-a', payload: 11 })
    await putMediaAsset(existing)
    const state = stateWithFoodMedia(existing.id)
    const json = await buildMediaEnrichedBackup(state)

    const result = await importBackupWithMedia(json, {
      previousMedia: [existing],
      hooks: {
        beforeMediaCommit: () => {
          throw new Error('Interrotto prima del commit')
        },
      },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.previousStatePreserved).toBe(true)
    expect((await getMediaAsset('media-keep-a'))?.id).toBe('media-keep-a')
    expect(readMediaImportJournal()).toBeNull()
  })

  it('B: errore durante commit IndexedDB ripristina snapshot', async () => {
    const existing = makeRecord({ id: 'media-keep-b', payload: 22 })
    await putMediaAsset(existing)
    const incoming = makeRecord({ id: 'media-new-b', payload: 33 })
    await putMediaAsset(incoming)
    const state = stateWithFoodMedia(incoming.id)
    const json = await buildMediaEnrichedBackup(state)
    // Torna allo stato “solo existing” prima dell’import fallito
    await replaceAllMediaAssets([existing])

    const result = await importBackupWithMedia(json, {
      previousMedia: [existing],
      hooks: { failMediaCommit: true },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('idb_write')
    expect((await getMediaAsset('media-keep-b'))?.id).toBe('media-keep-b')
    expect(await getMediaAsset('media-new-b')).toBeNull()
  })

  it('C: rollback dopo media_committed ripristina previous', async () => {
    const previous = makeRecord({ id: 'media-prev', payload: 1 })
    await putMediaAsset(previous)
    const next = makeRecord({ id: 'media-next', payload: 2 })
    await putMediaAsset(next)
    const state = stateWithFoodMedia(next.id)
    const json = await buildMediaEnrichedBackup(state)
    await replaceAllMediaAssets([previous])

    const committed = await importBackupWithMedia(json, {
      previousMedia: [previous],
    })
    expect(committed.ok).toBe(true)
    if (!committed.ok) return
    expect(committed.stage).toBe('media_committed')
    expect(readMediaImportJournal()?.phase).toBe('media_committed')

    const rb = await rollbackMediaImport([previous])
    expect(rb.ok).toBe(true)
    expect((await getMediaAsset('media-prev'))?.id).toBe('media-prev')
    expect(readMediaImportJournal()).toBeNull()
  })

  it('D: journal rollback_failed resta distinguibile al recovery', async () => {
    const { markJournalRollbackFailed } = await import('./mediaImportJournal')
    markJournalRollbackFailed('rollback boom')
    const recovered = await recoverInterruptedMediaImport({
      fromStored: normalizeMediaRecord,
      replaceAllMediaAssets,
    })
    expect(recovered.ok).toBe(false)
    if (recovered.ok) return
    expect(recovered.action).toBe('rollback_failed')
    expect(recovered.error).toMatch(/boom/)
  })

  it('F: recovery dopo reload con media_committed applica pending state', async () => {
    const asset = makeRecord({ id: 'media-rec', payload: 9 })
    await putMediaAsset(asset)
    const state = stateWithFoodMedia(asset.id)
    await saveRecoveryMediaSnapshot([], serializeMediaAsset)
    markJournalMediaCommitted(state, 1)

    const recovered = await recoverInterruptedMediaImport({
      fromStored: normalizeMediaRecord,
      replaceAllMediaAssets,
    })
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.action).toBe('applied_pending_state')
    expect(recovered.state?.userFoodLibrary[0]?.mediaAssetId).toBe('media-rec')
    expect(readMediaImportJournal()).toBeNull()
  })

  it('G/H: due import consecutivi e asset già presenti (replace)', async () => {
    const a1 = makeRecord({ id: 'media-dup', payload: 1 })
    await putMediaAsset(a1)
    const s1 = stateWithFoodMedia(a1.id)
    const j1 = await buildMediaEnrichedBackup(s1)
    const r1 = await importBackupWithMedia(j1, { previousMedia: [] })
    expect(r1.ok).toBe(true)
    if (r1.ok) await finalizeMediaImportStateCommit()

    const a2 = makeRecord({ id: 'media-dup', payload: 99, updatedAt: '2024-06-01T00:00:00.000Z' })
    await putMediaAsset(a2)
    const s2 = stateWithFoodMedia(a2.id)
    const j2 = await buildMediaEnrichedBackup(s2)
    const r2 = await importBackupWithMedia(j2, {
      previousMedia: await exportAllMediaRecords(),
    })
    expect(r2.ok).toBe(true)
    if (!r2.ok) return
    await finalizeMediaImportStateCommit()
    const got = await getMediaAsset('media-dup')
    expect(got?.updatedAt).toBe('2024-06-01T00:00:00.000Z')
    const h = await hashBlob(got!.blob)
    expect(h).toBe(await hashBlob(a2.blob))
  })
})

describe('Backup multi-asset + hash integrity', () => {
  async function seedN(n: number, mime: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png') {
    const records: MediaAssetRecord[] = []
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    for (let i = 0; i < n; i++) {
      const id = `media-bulk-${i}`
      const bytes = new Uint8Array(16 + (i % 7))
      bytes.fill(i + 1)
      const blob = new Blob([bytes], { type: mime })
      const rec = makeRecord({
        id,
        blob,
        mimeType: mime === 'image/jpeg' ? 'image/jpeg' : mime === 'image/webp' ? 'image/webp' : 'image/png',
        sizeBytes: blob.size,
        width: 4 + (i % 5),
        height: 4 + (i % 3),
        fileName: `img-${i}.${mime.split('/')[1]}`,
      })
      records.push(rec)
      await putMediaAsset(rec)
      state.userFoodLibrary.push({
        id: `user-food-bulk-${i}`,
        name: `Food ${i}`,
        category: 'other',
        caloriesPer100g: 1,
        proteinPer100g: 0,
        carbsPer100g: 0,
        fatPer100g: 0,
        mediaAssetId: id,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      })
    }
    return { records, state }
  }

  it.each([1, 10, 40] as const)(
    'export/import %i immagini con hash invariati (device B vuoto)',
    async (n) => {
      const { records, state } = await seedN(n)
      const hashes = new Map<string, string>()
      for (const r of records) {
        hashes.set(r.id, await hashBlob(r.blob))
      }
      const t0 = performance.now()
      const json = await buildMediaEnrichedBackup(state)
      const exportMs = performance.now() - t0
      expect(detectBackupKind(JSON.parse(json))).toBe('v4-media')
      expect(json.length).toBeGreaterThan(100)

      await clearAllMediaAssets()
      expect(await exportAllMediaRecords()).toHaveLength(0)

      const t1 = performance.now()
      const imported = await importBackupWithMedia(json, { previousMedia: [] })
      const importMs = performance.now() - t1
      expect(imported.ok).toBe(true)
      if (!imported.ok) return
      expect(imported.mediaCount).toBe(n)
      await finalizeMediaImportStateCommit()

      for (const r of records) {
        const got = await getMediaAsset(r.id)
        expect(got, r.id).not.toBeNull()
        expect(got!.mimeType).toBe(r.mimeType)
        expect(got!.width).toBe(r.width)
        expect(await hashBlob(got!.blob)).toBe(hashes.get(r.id))
      }
      // Tempi non vincolanti: solo documentazione via expect soft
      expect(exportMs + importMs).toBeGreaterThanOrEqual(0)
    },
  )

  it('80 immagini al limite applicativo', async () => {
    expect(MEDIA_LIMITS.maxAssets).toBe(80)
    const { state } = await seedN(80)
    const json = await buildMediaEnrichedBackup(state)
    await clearAllMediaAssets()
    const imported = await importBackupWithMedia(json, { previousMedia: [] })
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    expect(imported.mediaCount).toBe(80)
    expect((await exportAllMediaRecords()).length).toBe(80)
  }, 30_000)

  it('mix PNG/JPEG/WebP', async () => {
    const png = makeRecord({ id: 'media-png', payload: 1, mimeType: 'image/png' })
    const jpg = makeRecord({
      id: 'media-jpg',
      payload: 2,
      mimeType: 'image/jpeg',
      blob: new Blob([new Uint8Array([2, 2, 2])], { type: 'image/jpeg' }),
    })
    const webp = makeRecord({
      id: 'media-webp',
      payload: 3,
      mimeType: 'image/webp',
      blob: new Blob([new Uint8Array([3, 3, 3, 3])], { type: 'image/webp' }),
    })
    for (const r of [png, jpg, webp]) await putMediaAsset(r)
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    state.userFoodLibrary = [png, jpg, webp].map((r, i) => ({
      id: `user-food-mime-${i}`,
      name: `F${i}`,
      category: 'other' as const,
      caloriesPer100g: 1,
      proteinPer100g: 0,
      carbsPer100g: 0,
      fatPer100g: 0,
      mediaAssetId: r.id,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    }))
    const json = await buildMediaEnrichedBackup(state)
    await clearAllMediaAssets()
    const imported = await importBackupWithMedia(json, { previousMedia: [] })
    expect(imported.ok).toBe(true)
    expect((await getMediaAsset('media-png'))?.mimeType).toBe('image/png')
    expect((await getMediaAsset('media-jpg'))?.mimeType).toBe('image/jpeg')
    expect((await getMediaAsset('media-webp'))?.mimeType).toBe('image/webp')
  })
})

describe('Quota e messaggi', () => {
  it('estimateMediaStorage distingue limiti app e stima browser', async () => {
    await putMediaAsset(makeRecord())
    const est = await estimateMediaStorage()
    expect(est.appLimits.maxAssets).toBe(80)
    expect(est.library.assetCount).toBe(1)
    expect(est.indexedDbAvailable).toBe(true)
    // jsdom: estimate spesso assente
    expect(typeof est.browser.estimateAvailable).toBe('boolean')
  })

  it('classifyStorageError mappa quota e limiti', () => {
    expect(classifyStorageError(new MediaDbError('quota', 'q')).kind).toBe(
      'browser_quota',
    )
    expect(classifyStorageError(new MediaDbError('unavailable', 'u')).kind).toBe(
      'unavailable',
    )
    expect(
      classifyStorageError(new Error('Hai raggiunto il limite di 80 immagini.')).kind,
    ).toBe('app_count')
    expect(quotaUserMessage('browser_quota')).toMatch(/dispositivo/i)
  })
})

describe('Object URL cleanup e sostituzione', () => {
  it('chiavi diverse per updatedAt; refcount corretto', () => {
    const blob = new Blob([new Uint8Array([1])], { type: 'image/png' })
    const k1 = mediaObjectCacheKey('media-x', 't1', 'full')
    const k2 = mediaObjectCacheKey('media-x', 't2', 'full')
    retainMediaObjectUrl(k1, blob)
    retainMediaObjectUrl(k2, blob)
    expect(mediaObjectUrlCacheSize()).toBe(2)
    expect(mediaObjectUrlRefCount(k1)).toBe(1)
    releaseMediaObjectUrl(k1)
    expect(mediaObjectUrlCacheSize()).toBe(1)
    releaseMediaObjectUrl(k2)
    expect(mediaObjectUrlCacheSize()).toBe(0)
  })

  it('concorrenza: doppio retain stessa chiave', () => {
    const blob = new Blob([new Uint8Array([4])], { type: 'image/png' })
    const k = mediaObjectCacheKey('media-y', 'u', 'thumb')
    const a = retainMediaObjectUrl(k, blob)
    const b = retainMediaObjectUrl(k, blob)
    expect(a).toBe(b)
    expect(mediaObjectUrlRefCount(k)).toBe(2)
    releaseMediaObjectUrl(k)
    releaseMediaObjectUrl(k)
    expect(mediaObjectUrlRefCount(k)).toBe(0)
  })
})

describe('Retrocompatibilità journal clear', () => {
  it('preparing → recovery none e journal cleared', async () => {
    writeMediaImportJournal({
      version: 1,
      phase: 'preparing',
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    const r = await recoverInterruptedMediaImport({
      fromStored: normalizeMediaRecord,
      replaceAllMediaAssets,
    })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.action).toBe('none')
    expect(readMediaImportJournal()).toBeNull()
  })

  it('clearRecoveryMediaSnapshot è safe se assente', async () => {
    await expect(clearRecoveryMediaSnapshot()).resolves.toBeUndefined()
  })
})
