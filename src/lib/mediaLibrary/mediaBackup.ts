/**
 * Backup/import media bundle (estensione backward-compatible di V4).
 *
 * Formato:
 * - Backup classico V4: JSON di AppState (nessun mediaBundle).
 * - Backup V4+media: {
 *     piano30BackupKind: 'v4-media',
 *     state: AppState,
 *     mediaBundle: { formatVersion, assets: MediaBackupEntry[] }
 *   }
 *
 * I backup senza immagini restano importabili come prima.
 * localStorage e IndexedDB NON condividono una transazione atomica:
 * l’import è staged (validate → commit media → commit state → recovery su errore).
 */

import type { AppState } from '../../types'
import { importBackupJson } from '../backupImport'
import { base64ToBlob, blobToBase64 } from './mediaProcessing'
import {
  clearAllMediaAssets,
  exportAllMediaRecords,
  putMediaAsset,
  replaceAllMediaAssets,
} from './mediaRepository'
import {
  referencedMediaAssetIds,
  stripMissingMediaRefs,
} from './mediaReferences'
import {
  ALLOWED_MEDIA_MIME,
  MEDIA_ASSET_FORMAT_VERSION,
  MEDIA_LIMITS,
  isMediaAssetId,
  type MediaAssetRecord,
  type MediaBackupEntry,
  type MediaEnrichedBackupV4,
  type MediaMimeType,
} from './mediaTypes'
import { normalizeMimeType } from './mediaValidation'

export const MEDIA_BUNDLE_FORMAT_VERSION = 1 as const

export type MediaImportStage =
  | 'validated'
  | 'media_committed'
  | 'state_committed'
  | 'rolled_back'
  | 'recovered'

export type MediaImportResult =
  | {
      ok: true
      state: AppState
      stage: MediaImportStage
      mediaCount: number
      warnings: string[]
    }
  | {
      ok: false
      error: string
      stage: MediaImportStage
      /** True se lo stato precedente è stato ripristinato. */
      previousStatePreserved: boolean
    }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Serializza AppState + asset referenziati (e opzionalmente tutti). */
export async function buildMediaEnrichedBackup(
  stateJsonOrObject: string | unknown,
  opts?: { includeOrphans?: boolean },
): Promise<string> {
  const state =
    typeof stateJsonOrObject === 'string'
      ? JSON.parse(stateJsonOrObject)
      : stateJsonOrObject

  const records = await exportAllMediaRecords()
  const refIds = referencedMediaAssetIds({
    userFoodLibrary: (state as { userFoodLibrary?: unknown }).userFoodLibrary as never ?? [],
    userRecipeLibrary: (state as { userRecipeLibrary?: unknown }).userRecipeLibrary as never ?? [],
    userExerciseLibrary:
      (state as { userExerciseLibrary?: unknown }).userExerciseLibrary as never ?? [],
  })

  const selected = opts?.includeOrphans
    ? records
    : records.filter((r) => refIds.has(r.id))

  const assets: MediaBackupEntry[] = []
  for (const r of selected) {
    const dataBase64 = await blobToBase64(r.blob)
    const thumbBase64 = r.thumbnailBlob
      ? await blobToBase64(r.thumbnailBlob)
      : undefined
    assets.push({
      id: r.id,
      mimeType: r.mimeType,
      fileName: r.fileName,
      sizeBytes: r.sizeBytes,
      width: r.width,
      height: r.height,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      source: r.source,
      formatVersion: r.formatVersion,
      dataBase64,
      thumbBase64,
    })
  }

  const payload: MediaEnrichedBackupV4 = {
    piano30BackupKind: 'v4-media',
    state,
    mediaBundle: {
      formatVersion: MEDIA_BUNDLE_FORMAT_VERSION,
      assets,
    },
  }
  return JSON.stringify(payload, null, 2)
}

export function detectBackupKind(
  parsed: unknown,
): 'v4-media' | 'legacy-state' | 'unknown' {
  if (!isObject(parsed)) return 'unknown'
  if (
    parsed.piano30BackupKind === 'v4-media' ||
    (isObject(parsed.mediaBundle) && Array.isArray(parsed.mediaBundle.assets))
  ) {
    return 'v4-media'
  }
  // AppState-like
  if (isObject(parsed.profile) || typeof parsed.schemaVersion === 'number') {
    return 'legacy-state'
  }
  return 'unknown'
}

export type ValidatedMediaBundle = {
  assets: MediaAssetRecord[]
  warnings: string[]
}

export function validateMediaBundle(
  raw: unknown,
  stateRefs: Set<string>,
): { ok: true; value: ValidatedMediaBundle } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { assets: [], warnings: [] } }
  }
  if (!isObject(raw)) {
    return { ok: false, error: 'mediaBundle non valido.' }
  }
  if (
    raw.formatVersion !== undefined &&
    (typeof raw.formatVersion !== 'number' ||
      raw.formatVersion < 1 ||
      raw.formatVersion > MEDIA_BUNDLE_FORMAT_VERSION)
  ) {
    return { ok: false, error: 'Versione mediaBundle non supportata.' }
  }
  if (!Array.isArray(raw.assets)) {
    return { ok: false, error: 'mediaBundle.assets deve essere un array.' }
  }
  if (raw.assets.length > MEDIA_LIMITS.maxAssets) {
    return {
      ok: false,
      error: `Troppe immagini nel backup (max ${MEDIA_LIMITS.maxAssets}).`,
    }
  }

  const seen = new Set<string>()
  const assets: MediaAssetRecord[] = []
  const warnings: string[] = []
  let totalBytes = 0

  for (const item of raw.assets) {
    if (!isObject(item)) {
      return { ok: false, error: 'Asset media malformato nel backup.' }
    }
    if (typeof item.id !== 'string' || !isMediaAssetId(item.id)) {
      return { ok: false, error: 'Asset media: id non valido.' }
    }
    if (seen.has(item.id)) {
      return { ok: false, error: `Asset media duplicato «${item.id}».` }
    }
    seen.add(item.id)

    const mime = normalizeMimeType(String(item.mimeType ?? ''))
    if (!mime || !(ALLOWED_MEDIA_MIME as readonly string[]).includes(mime)) {
      return {
        ok: false,
        error: `Asset «${item.id}»: MIME non consentito.`,
      }
    }

    if (typeof item.dataBase64 !== 'string' || item.dataBase64.length === 0) {
      return { ok: false, error: `Asset «${item.id}»: dati mancanti.` }
    }

    let blob: Blob
    try {
      blob = base64ToBlob(item.dataBase64, mime)
    } catch {
      return { ok: false, error: `Asset «${item.id}»: dati corrotti.` }
    }

    if (blob.size <= 0 || blob.size > MEDIA_LIMITS.maxStoredBytes) {
      return {
        ok: false,
        error: `Asset «${item.id}»: dimensione non valida.`,
      }
    }
    totalBytes += blob.size
    if (totalBytes > MEDIA_LIMITS.maxLibraryBytes) {
      return { ok: false, error: 'Backup media oltre il limite di libreria.' }
    }

    let thumbnailBlob: Blob | undefined
    if (typeof item.thumbBase64 === 'string' && item.thumbBase64.length > 0) {
      try {
        thumbnailBlob = base64ToBlob(
          item.thumbBase64,
          mime === 'image/png' ? 'image/png' : 'image/jpeg',
        )
      } catch {
        warnings.push(`Thumbnail non valida per «${item.id}», ignorata.`)
      }
    }

    const width =
      typeof item.width === 'number' && Number.isFinite(item.width)
        ? item.width
        : 0
    const height =
      typeof item.height === 'number' && Number.isFinite(item.height)
        ? item.height
        : 0

    assets.push({
      id: item.id,
      blob,
      mimeType: mime as MediaMimeType,
      fileName:
        typeof item.fileName === 'string' && item.fileName
          ? item.fileName
          : `${item.id}.bin`,
      sizeBytes: blob.size,
      width,
      height,
      createdAt:
        typeof item.createdAt === 'string'
          ? item.createdAt
          : new Date().toISOString(),
      updatedAt:
        typeof item.updatedAt === 'string'
          ? item.updatedAt
          : new Date().toISOString(),
      source: item.source === 'generated' ? 'generated' : 'upload',
      thumbnailBlob,
      formatVersion: MEDIA_ASSET_FORMAT_VERSION,
    })
  }

  for (const refId of stateRefs) {
    if (!seen.has(refId)) {
      warnings.push(
        `Riferimento immagine «${refId}» assente nel backup: verrà rimosso.`,
      )
    }
  }

  return { ok: true, value: { assets, warnings } }
}

/**
 * Import staged.
 * 1) Parse + validate state (importBackupJson dry — senza applicare).
 * 2) Validate media bundle.
 * 3) Snapshot media attuale.
 * 4) Commit media (replaceAll).
 * 5) Caller applica state; se fallisce → rollback media dallo snapshot.
 *
 * Questa funzione applica solo i media dopo validazione dello state JSON.
 * Lo state AppState viene restituito al caller (Profile / storage) per il commit localStorage.
 */
export async function importBackupWithMedia(
  json: string,
  opts?: {
    /** Snapshot media corrente per rollback (default: export attuale). */
    previousMedia?: MediaAssetRecord[] | null
  },
): Promise<MediaImportResult> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return {
      ok: false,
      error: 'JSON non valido.',
      stage: 'validated',
      previousStatePreserved: true,
    }
  }

  const kind = detectBackupKind(parsed)
  let stateJson: string
  let mediaRaw: unknown

  if (kind === 'v4-media' && isObject(parsed)) {
    // Se ha piano30BackupKind, lo state è in .state
    if (parsed.piano30BackupKind === 'v4-media' && parsed.state !== undefined) {
      stateJson = JSON.stringify(parsed.state)
      mediaRaw = isObject(parsed.mediaBundle) ? parsed.mediaBundle : undefined
    } else if (isObject(parsed.mediaBundle)) {
      // state inline + mediaBundle (senza wrapper kind)
      const { mediaBundle, piano30BackupKind: _k, ...rest } = parsed
      void _k
      void mediaBundle
      stateJson = JSON.stringify(rest)
      mediaRaw = parsed.mediaBundle
    } else {
      stateJson = json
      mediaRaw = undefined
    }
  } else {
    // Legacy V1–V4 senza media
    stateJson = json
    mediaRaw = undefined
  }

  const stateResult = importBackupJson(stateJson)
  if (!stateResult.ok) {
    return {
      ok: false,
      error: stateResult.error,
      stage: 'validated',
      previousStatePreserved: true,
    }
  }

  const refs = referencedMediaAssetIds(stateResult.state)
  const mediaCheck = validateMediaBundle(mediaRaw, refs)
  if (!mediaCheck.ok) {
    return {
      ok: false,
      error: mediaCheck.error,
      stage: 'validated',
      previousStatePreserved: true,
    }
  }

  // Strip dangling refs before commit
  const assetIdSet = new Set(mediaCheck.value.assets.map((a) => a.id))
  const cleanedState = stripMissingMediaRefs(stateResult.state, assetIdSet)

  let previous =
    opts?.previousMedia === undefined
      ? await exportAllMediaRecords().catch(() => [] as MediaAssetRecord[])
      : opts.previousMedia

  if (previous === null) previous = []

  try {
    await replaceAllMediaAssets(mediaCheck.value.assets)
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Scrittura IndexedDB fallita durante l’import.',
      stage: 'validated',
      previousStatePreserved: true,
    }
  }

  // Media committed. State commit is caller's responsibility; we return cleaned state.
  // If caller fails to apply state, they should call rollbackMediaImport(previous).
  return {
    ok: true,
    state: cleanedState,
    stage: 'media_committed',
    mediaCount: mediaCheck.value.assets.length,
    warnings: mediaCheck.value.warnings,
  }
}

/** Ripristina lo snapshot media precedente (best-effort recovery). */
export async function rollbackMediaImport(
  previous: MediaAssetRecord[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await replaceAllMediaAssets(previous)
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Rollback media fallito. Esporta un backup e contatta il supporto.',
    }
  }
}

/** Commit finale helper: mette singoli asset (usato in test). */
export async function commitMediaRecords(
  records: MediaAssetRecord[],
): Promise<void> {
  for (const r of records) {
    await putMediaAsset(r)
  }
}

export async function wipeMediaLibrary(): Promise<void> {
  await clearAllMediaAssets()
}
