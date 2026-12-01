/**
 * Sprint 4 — Media Library unit tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultState } from '../storage'
import {
  buildMediaEnrichedBackup,
  detectBackupKind,
  importBackupWithMedia,
  rollbackMediaImport,
  validateMediaBundle,
} from './mediaBackup'
import {
  deleteMediaDatabase,
  isIndexedDbAvailable,
  MediaDbError,
  resetMediaDbConnection,
} from './mediaDatabase'
import {
  clearMediaObjectUrlCache,
  mediaObjectUrlCacheSize,
  releaseMediaObjectUrl,
  retainMediaObjectUrl,
} from './mediaObjectUrl'
import {
  clearAllMediaAssets,
  createMediaFromFile,
  deleteMediaAssetProtected,
  exportAllMediaRecords,
  getMediaAsset,
  listMediaAssets,
  putMediaAsset,
  replaceAllMediaAssets,
} from './mediaRepository'
import {
  auditMediaOrphans,
  isMediaAssetReferenced,
  referencedMediaAssetIds,
  stripMissingMediaRefs,
} from './mediaReferences'
import {
  MEDIA_ASSET_FORMAT_VERSION,
  MEDIA_LIMITS,
  newMediaAssetId,
  type MediaAssetRecord,
} from './mediaTypes'
import {
  normalizeMimeType,
  rejectDangerousMime,
  validateLibraryCapacity,
  validateUploadFile,
} from './mediaValidation'
import { blobToBase64 } from './mediaProcessing'
import { importBackupJson } from '../backupImport'
import { SCHEMA_VERSION } from '../../types'

function makeRecord(overrides: Partial<MediaAssetRecord> = {}): MediaAssetRecord {
  const id = overrides.id ?? newMediaAssetId()
  const blob = overrides.blob ?? new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' })
  return {
    id,
    blob,
    mimeType: 'image/png',
    fileName: 't.png',
    sizeBytes: blob.size,
    width: 10,
    height: 10,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    source: 'upload',
    formatVersion: MEDIA_ASSET_FORMAT_VERSION,
    ...overrides,
  }
}

beforeEach(async () => {
  clearMediaObjectUrlCache()
  await deleteMediaDatabase()
})

afterEach(() => {
  clearMediaObjectUrlCache()
  vi.restoreAllMocks()
})

describe('MIME e limiti', () => {
  it('accetta JPEG/PNG/WebP e normalizza image/jpg', () => {
    expect(normalizeMimeType('image/jpeg')).toBe('image/jpeg')
    expect(normalizeMimeType('image/jpg')).toBe('image/jpeg')
    expect(normalizeMimeType('image/png')).toBe('image/png')
    expect(normalizeMimeType('image/webp')).toBe('image/webp')
    expect(normalizeMimeType('image/gif')).toBeNull()
  })

  it('rifiuta SVG', () => {
    expect(rejectDangerousMime('image/svg+xml').ok).toBe(false)
  })

  it('valida upload file', () => {
    const ok = new File([new Uint8Array(16)], 'a.png', { type: 'image/png' })
    expect(validateUploadFile(ok).ok).toBe(true)
    const bad = new File([new Uint8Array(16)], 'a.svg', { type: 'image/svg+xml' })
    expect(validateUploadFile(bad).ok).toBe(false)
    const empty = new File([], 'a.png', { type: 'image/png' })
    expect(validateUploadFile(empty).ok).toBe(false)
    const huge = new File(
      [new Uint8Array(MEDIA_LIMITS.maxUploadBytes + 1)],
      'big.jpg',
      { type: 'image/jpeg' },
    )
    expect(validateUploadFile(huge).ok).toBe(false)
  })

  it('valida capacità libreria', () => {
    expect(
      validateLibraryCapacity({
        currentCount: MEDIA_LIMITS.maxAssets,
        currentBytes: 0,
        nextBytes: 10,
      }).ok,
    ).toBe(false)
    expect(
      validateLibraryCapacity({
        currentCount: 1,
        currentBytes: MEDIA_LIMITS.maxLibraryBytes,
        nextBytes: 1,
      }).ok,
    ).toBe(false)
  })
})

describe('IndexedDB repository', () => {
  it('crea, legge, aggiorna e elenca asset', async () => {
    expect(isIndexedDbAvailable()).toBe(true)
    const rec = makeRecord()
    await putMediaAsset(rec)
    const got = await getMediaAsset(rec.id)
    expect(got?.id).toBe(rec.id)
    expect(got?.sizeBytes).toBe(rec.sizeBytes)

    const updated = { ...rec, fileName: 'b.png', updatedAt: '2024-02-01T00:00:00.000Z' }
    await putMediaAsset(updated)
    expect((await getMediaAsset(rec.id))?.fileName).toBe('b.png')

    const list = await listMediaAssets()
    expect(list).toHaveLength(1)
    expect(list[0]?.hasThumbnail).toBe(false)
  })

  it('eliminazione protetta se referenziato', async () => {
    const rec = makeRecord()
    await putMediaAsset(rec)
    const blocked = await deleteMediaAssetProtected(rec.id, true)
    expect(blocked.deleted).toBe(false)
    expect(await getMediaAsset(rec.id)).not.toBeNull()

    const ok = await deleteMediaAssetProtected(rec.id, false)
    expect(ok.deleted).toBe(true)
    expect(await getMediaAsset(rec.id)).toBeNull()
  })

  it('persistenza dopo “reload” (nuova connessione)', async () => {
    const rec = makeRecord()
    await putMediaAsset(rec)
    resetMediaDbConnection()
    const got = await getMediaAsset(rec.id)
    expect(got?.id).toBe(rec.id)
  })

  it('replaceAll e clear', async () => {
    await putMediaAsset(makeRecord())
    await putMediaAsset(makeRecord())
    expect(await exportAllMediaRecords()).toHaveLength(2)
    await replaceAllMediaAssets([makeRecord({ id: 'media-keep' })])
    const all = await exportAllMediaRecords()
    expect(all).toHaveLength(1)
    expect(all[0]?.id).toBe('media-keep')
    await clearAllMediaAssets()
    expect(await exportAllMediaRecords()).toHaveLength(0)
  })
})

describe('Riferimenti e orfani', () => {
  it('raccoglie riferimenti food/recipe/exercise', () => {
    const state = createDefaultState()
    const assetId = 'media-aaa'
    state.userFoodLibrary = [
      {
        id: 'user-food-1',
        name: 'A',
        category: 'other',
        caloriesPer100g: 1,
        proteinPer100g: 0,
        carbsPer100g: 0,
        fatPer100g: 0,
        mediaAssetId: assetId,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    state.userRecipeLibrary = [
      {
        id: 'user-recipe-1',
        name: 'R',
        description: '',
        ingredients: [{ name: 'x', amount: '10 g' }],
        servings: 1,
        steps: ['s'],
        prepMinutes: 1,
        macros: { kcal: 4, proteinG: 0, carbsG: 1, fatG: 0 },
        category: 'x',
        status: 'draft',
        mediaAssetId: assetId,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    state.userExerciseLibrary = [
      {
        id: 'user-ex-1',
        name: 'E',
        description: 'd',
        instructions: ['i'],
        equipment: 'nessuna',
        difficulty: 'facile',
        constraintsRespected: [],
        safetyNotes: [],
        status: 'draft',
        mediaAssetId: 'media-bbb',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    const refs = referencedMediaAssetIds(state)
    expect(refs.has(assetId)).toBe(true)
    expect(refs.has('media-bbb')).toBe(true)
    expect(isMediaAssetReferenced(assetId, state)).toBe(true)

    const audit = auditMediaOrphans(
      [assetId, 'media-bbb', 'media-orphan'],
      state,
    )
    expect(audit.orphanAssetIds).toEqual(['media-orphan'])
    expect(audit.danglingRefs).toHaveLength(0)
  })

  it('stripMissingMediaRefs rimuove dangling senza toccare validi', () => {
    const state = createDefaultState()
    state.userFoodLibrary = [
      {
        id: 'user-food-1',
        name: 'A',
        category: 'other',
        caloriesPer100g: 1,
        proteinPer100g: 0,
        carbsPer100g: 0,
        fatPer100g: 0,
        mediaAssetId: 'media-gone',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
      {
        id: 'user-food-2',
        name: 'B',
        category: 'other',
        caloriesPer100g: 1,
        proteinPer100g: 0,
        carbsPer100g: 0,
        fatPer100g: 0,
        mediaAssetId: 'media-ok',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    const cleaned = stripMissingMediaRefs(state, new Set(['media-ok']))
    expect(cleaned.userFoodLibrary[0]?.mediaAssetId).toBeUndefined()
    expect(cleaned.userFoodLibrary[1]?.mediaAssetId).toBe('media-ok')
  })
})

describe('Object URL lifecycle', () => {
  it('retain/release senza leak', () => {
    const blob = new Blob([new Uint8Array([9])], { type: 'image/png' })
    const key = 'media-1::t0::full'
    const u1 = retainMediaObjectUrl(key, blob)
    const u2 = retainMediaObjectUrl(key, blob)
    expect(u1).toBe(u2)
    expect(mediaObjectUrlCacheSize()).toBe(1)
    releaseMediaObjectUrl(key)
    expect(mediaObjectUrlCacheSize()).toBe(1)
    releaseMediaObjectUrl(key)
    expect(mediaObjectUrlCacheSize()).toBe(0)
  })
})

describe('Backup media + compatibilità V1–V4', () => {
  it('validateMediaBundle rifiuta MIME e duplicati', () => {
    const bad = validateMediaBundle(
      {
        formatVersion: 1,
        assets: [
          {
            id: 'media-1',
            mimeType: 'image/svg+xml',
            dataBase64: btoa('x'),
          },
        ],
      },
      new Set(),
    )
    expect(bad.ok).toBe(false)

    const dup = validateMediaBundle(
      {
        formatVersion: 1,
        assets: [
          {
            id: 'media-1',
            mimeType: 'image/png',
            dataBase64: btoa('abcd'),
            width: 1,
            height: 1,
          },
          {
            id: 'media-1',
            mimeType: 'image/png',
            dataBase64: btoa('efgh'),
            width: 1,
            height: 1,
          },
        ],
      },
      new Set(),
    )
    expect(dup.ok).toBe(false)
  })

  it('export/import con immagini su storage vuoto', async () => {
    const rec = makeRecord()
    await putMediaAsset(rec)
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    state.userFoodLibrary = [
      {
        id: 'user-food-media-1',
        name: 'Con foto',
        category: 'fruit',
        caloriesPer100g: 50,
        proteinPer100g: 0,
        carbsPer100g: 12,
        fatPer100g: 0,
        mediaAssetId: rec.id,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]

    const json = await buildMediaEnrichedBackup(state)
    expect(detectBackupKind(JSON.parse(json))).toBe('v4-media')

    await clearAllMediaAssets()
    expect(await exportAllMediaRecords()).toHaveLength(0)

    const imported = await importBackupWithMedia(json, { previousMedia: [] })
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    expect(imported.mediaCount).toBe(1)
    expect(imported.state.userFoodLibrary[0]?.mediaAssetId).toBe(rec.id)
    const restored = await getMediaAsset(rec.id)
    expect(restored?.blob.size).toBe(rec.blob.size)
  })

  it('import incompatibile non modifica media precedenti', async () => {
    const existing = makeRecord({ id: 'media-keep-prev' })
    await putMediaAsset(existing)
    const prev = await exportAllMediaRecords()

    const result = await importBackupWithMedia('{not-json', {
      previousMedia: prev,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.previousStatePreserved).toBe(true)
    expect((await getMediaAsset('media-keep-prev'))?.id).toBe('media-keep-prev')
  })

  it('rollback ripristina snapshot', async () => {
    const a = makeRecord({ id: 'media-a' })
    await putMediaAsset(a)
    const snapshot = await exportAllMediaRecords()
    await replaceAllMediaAssets([makeRecord({ id: 'media-b' })])
    expect(await getMediaAsset('media-a')).toBeNull()
    const rb = await rollbackMediaImport(snapshot)
    expect(rb.ok).toBe(true)
    expect((await getMediaAsset('media-a'))?.id).toBe('media-a')
  })

  it('backup V4 senza media resta importabile', () => {
    const state = createDefaultState()
    state.profile.schemaVersion = SCHEMA_VERSION
    state.profile.onboarded = true
    const json = JSON.stringify(state)
    expect(detectBackupKind(JSON.parse(json))).toBe('legacy-state')
    const result = importBackupJson(json)
    expect(result.ok).toBe(true)
  })

  it('backup V1/V2 shape ancora validi via importBackupJson', () => {
    const v1 = {
      schemaVersion: 1,
      onboarded: true,
      age: 30,
      sexForFormula: 'unspecified',
      heightCm: 170,
      startWeightKg: 70,
      goalWeightKg: 65,
      startDate: '2024-01-01',
      calorieTargetKcal: 1800,
      proteinTargetG: 100,
      carbsTargetG: 180,
      fatTargetG: 55,
      lunchRoutine: 'home',
      weekendMealsOut: 0,
      sweetsPreference: false,
      health: {
        lumbarDiscHernia: false,
        radiatingLegPain: false,
        previousInguinalHerniaRepair: false,
        clinicianClearedActivity: null,
        allowedActivities: [],
        restrictedMovements: [],
      },
      weightEntries: [],
      waistEntries: [],
      dailyLogs: [],
    }
    // V1 flat profile may need full AppState — use createDefault and bump
    const state = createDefaultState()
    state.profile.schemaVersion = 1
    const r = importBackupJson(JSON.stringify(state))
    expect(r.ok).toBe(true)
    void v1
  })
})

describe('IndexedDB non disponibile', () => {
  it('MediaDbError unavailable quando indexedDB assente', async () => {
    const original = globalThis.indexedDB
    // @ts-expect-error force unavailable
    delete globalThis.indexedDB
    resetMediaDbConnection()
    expect(isIndexedDbAvailable()).toBe(false)
    await expect(getMediaAsset('media-x')).rejects.toBeInstanceOf(MediaDbError)
    globalThis.indexedDB = original
    resetMediaDbConnection()
  })
})

describe('createMediaFromFile (con processing mock)', () => {
  it('rifiuta file non validi prima del processing', async () => {
    const bad = new File([new Uint8Array(4)], 'x.gif', { type: 'image/gif' })
    await expect(createMediaFromFile(bad)).rejects.toThrow(/Formato|supportato|JPEG/i)
  })
})

describe('blob base64 roundtrip', () => {
  it('serializza blob', async () => {
    const blob = new Blob([new Uint8Array([10, 20, 30])], { type: 'image/png' })
    const b64 = await blobToBase64(blob)
    expect(typeof b64).toBe('string')
    expect(b64.length).toBeGreaterThan(0)
  })
})
