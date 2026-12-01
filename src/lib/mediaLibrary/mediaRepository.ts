/**
 * CRUD MediaAsset su IndexedDB.
 */

import {
  idbRequest,
  MediaDbError,
  runMediaTransaction,
} from './mediaDatabase'
import { processImageFile } from './mediaProcessing'
import {
  MEDIA_ASSET_FORMAT_VERSION,
  newMediaAssetId,
  type MediaAssetMeta,
  type MediaAssetRecord,
  type MediaAssetSource,
} from './mediaTypes'
import {
  humanMediaError,
  validateLibraryCapacity,
  validateUploadFile,
} from './mediaValidation'

function toMeta(r: MediaAssetRecord): MediaAssetMeta {
  return {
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
    hasThumbnail: Boolean(r.thumbnailBlob),
  }
}

/** Record persistito: ArrayBuffer invece di Blob (più affidabile cross-env). */
type MediaAssetStored = Omit<MediaAssetRecord, 'blob' | 'thumbnailBlob'> & {
  blobBuffer: ArrayBuffer
  thumbnailBuffer?: ArrayBuffer
}

async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer()
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(new Error('Lettura blob fallita.'))
    reader.readAsArrayBuffer(blob)
  })
}

export async function serializeMediaAsset(
  record: MediaAssetRecord,
): Promise<MediaAssetStored> {
  const blobBuffer = await blobToArrayBuffer(record.blob)
  const thumbnailBuffer = record.thumbnailBlob
    ? await blobToArrayBuffer(record.thumbnailBlob)
    : undefined
  return {
    id: record.id,
    mimeType: record.mimeType,
    fileName: record.fileName,
    sizeBytes: record.sizeBytes,
    width: record.width,
    height: record.height,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    source: record.source,
    formatVersion: record.formatVersion,
    blobBuffer,
    thumbnailBuffer,
  }
}

const toStored = serializeMediaAsset

export function deserializeMediaAsset(row: MediaAssetStored): MediaAssetRecord {
  return {
    id: row.id,
    mimeType: row.mimeType,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    source: row.source,
    formatVersion: row.formatVersion,
    blob: new Blob([row.blobBuffer], { type: row.mimeType }),
    thumbnailBlob: row.thumbnailBuffer
      ? new Blob([row.thumbnailBuffer], {
          type: row.mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
        })
      : undefined,
  }
}

const fromStored = deserializeMediaAsset

/** Normalizza un record letto da IDB (recovery o assets). */
export function normalizeMediaRecord(row: unknown): MediaAssetRecord {
  return normalizeRecord(row)
}

function isArrayBufferLike(value: unknown): value is ArrayBuffer {
  return (
    value instanceof ArrayBuffer ||
    Object.prototype.toString.call(value) === '[object ArrayBuffer]'
  )
}

function normalizeRecord(row: unknown): MediaAssetRecord {
  const r = row as MediaAssetStored & Partial<MediaAssetRecord>
  if (isArrayBufferLike(r.blobBuffer)) {
    return fromStored({
      ...(r as MediaAssetStored),
      blobBuffer: r.blobBuffer,
      thumbnailBuffer: isArrayBufferLike(r.thumbnailBuffer)
        ? r.thumbnailBuffer
        : undefined,
    })
  }
  // Legacy / test: già Blob
  if (r.blob instanceof Blob) {
    return r as MediaAssetRecord
  }
  throw new MediaDbError('transaction_failed', 'Record media corrotti.')
}

export async function getMediaAsset(
  id: string,
): Promise<MediaAssetRecord | null> {
  return runMediaTransaction('readonly', async (store) => {
    const row = await idbRequest(store.get(id))
    if (!row) return null
    return normalizeRecord(row as MediaAssetRecord)
  })
}

export async function listMediaAssets(): Promise<MediaAssetMeta[]> {
  return runMediaTransaction('readonly', async (store) => {
    const all = (await idbRequest(store.getAll())) as MediaAssetRecord[]
    return all.map((r) => toMeta(normalizeRecord(r)))
  })
}

export async function getLibraryStats(): Promise<{
  count: number
  totalBytes: number
}> {
  const list = await listMediaAssets()
  return {
    count: list.length,
    totalBytes: list.reduce((s, a) => s + a.sizeBytes, 0),
  }
}

export type CreateMediaFromFileOptions = {
  source?: MediaAssetSource
  /** Se impostato, aggiorna l’asset esistente (stesso id). */
  replaceId?: string
  /** ID forzato (import backup). */
  forceId?: string
}

export async function createMediaFromFile(
  file: File,
  options: CreateMediaFromFileOptions = {},
): Promise<MediaAssetRecord> {
  const check = validateUploadFile(file)
  if (!check.ok) throw new Error(check.message)

  const processed = await processImageFile(file)
  const stats = await getLibraryStats()
  let currentBytes = stats.totalBytes

  if (options.replaceId) {
    const existing = await getMediaAsset(options.replaceId)
    if (existing) {
      currentBytes -= existing.sizeBytes
    }
  }

  const capacity = validateLibraryCapacity({
    currentCount: stats.count,
    currentBytes,
    nextBytes: processed.sizeBytes,
    replacingId: options.replaceId ?? null,
  })
  if (!capacity.ok) throw new Error(capacity.message)

  const now = new Date().toISOString()
  let createdAt = now
  const id = options.forceId ?? options.replaceId ?? newMediaAssetId()

  if (options.replaceId) {
    const prev = await getMediaAsset(options.replaceId)
    if (prev) createdAt = prev.createdAt
  }

  const record: MediaAssetRecord = {
    id,
    blob: processed.blob,
    mimeType: processed.mimeType,
    fileName: file.name || `image.${processed.mimeType.split('/')[1]}`,
    sizeBytes: processed.sizeBytes,
    width: processed.width,
    height: processed.height,
    createdAt,
    updatedAt: now,
    source: options.source ?? 'upload',
    thumbnailBlob: processed.thumbnailBlob,
    formatVersion: MEDIA_ASSET_FORMAT_VERSION,
  }

  try {
    await putMediaAsset(record)
  } catch (err) {
    throw new Error(humanMediaError(err))
  }
  return record
}

export async function putMediaAsset(record: MediaAssetRecord): Promise<void> {
  try {
    const stored = await toStored(record)
    await runMediaTransaction('readwrite', async (store) => {
      await idbRequest(store.put(stored))
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new MediaDbError('quota', 'Spazio di archiviazione insufficiente.')
    }
    throw err
  }
}

export async function deleteMediaAsset(id: string): Promise<void> {
  await runMediaTransaction('readwrite', async (store) => {
    await idbRequest(store.delete(id))
  })
}

/**
 * Eliminazione protetta: rifiuta se `isReferenced` è true.
 * La verifica riferimenti è responsabilità del chiamante (mediaReferences).
 */
export async function deleteMediaAssetProtected(
  id: string,
  isReferenced: boolean,
): Promise<{ deleted: boolean; reason?: string }> {
  if (isReferenced) {
    return {
      deleted: false,
      reason: 'L’immagine è ancora collegata a un elemento.',
    }
  }
  const existing = await getMediaAsset(id)
  if (!existing) {
    return { deleted: false, reason: 'Immagine non trovata.' }
  }
  await deleteMediaAsset(id)
  return { deleted: true }
}

/** Sostituisce tutti gli asset (import staged commit). */
export async function replaceAllMediaAssets(
  records: MediaAssetRecord[],
): Promise<void> {
  const stored = await Promise.all(records.map((r) => toStored(r)))
  await runMediaTransaction('readwrite', async (store) => {
    await idbRequest(store.clear())
    for (const r of stored) {
      await idbRequest(store.put(r))
    }
  })
}

export async function clearAllMediaAssets(): Promise<void> {
  await runMediaTransaction('readwrite', async (store) => {
    await idbRequest(store.clear())
  })
}

/** Snapshot completo per backup. */
export async function exportAllMediaRecords(): Promise<MediaAssetRecord[]> {
  return runMediaTransaction('readonly', async (store) => {
    const all = (await idbRequest(store.getAll())) as MediaAssetRecord[]
    return all.map(normalizeRecord)
  })
}
