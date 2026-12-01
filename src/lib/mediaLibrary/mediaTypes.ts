/**
 * Tipi Media Library personale (IndexedDB).
 * I Blob vivono solo in IndexedDB; in AppState restano solo gli ID.
 */

export const MEDIA_ASSET_ID_PREFIX = 'media-'
export const MEDIA_DB_NAME = 'piano30-media-v1'
/** v2: store `recovery` per snapshot pre-import (Sprint 4.1). */
export const MEDIA_DB_VERSION = 2
export const MEDIA_STORE = 'assets'
export const MEDIA_RECOVERY_STORE = 'recovery'
/** Journal localStorage (non Schema 5): stato import cross-storage. */
export const MEDIA_IMPORT_JOURNAL_KEY = 'piano30.mediaImport.journal.v1'

/** Formato asset (versionato per future migrazioni IndexedDB). */
export const MEDIA_ASSET_FORMAT_VERSION = 1 as const

export type MediaAssetSource = 'upload' | 'generated'

export type MediaMimeType = 'image/jpeg' | 'image/png' | 'image/webp'

export const ALLOWED_MEDIA_MIME: readonly MediaMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

/** Limiti mobile-first documentati (Sprint 4). */
export const MEDIA_LIMITS = {
  /** Dimensione massima file in ingresso (prima dell’eventuale ottimizzazione). */
  maxUploadBytes: 4 * 1024 * 1024,
  /** Dimensione massima blob persistito (dopo processamento). */
  maxStoredBytes: 1_200_000,
  /** Lato lungo massimo in pixel dopo resize locale. */
  maxEdgePx: 1600,
  /** Thumbnail lato lungo. */
  thumbEdgePx: 320,
  /** Numero massimo di asset in libreria. */
  maxAssets: 80,
  /** Dimensione complessiva stimata (somma sizeBytes). */
  maxLibraryBytes: 40 * 1024 * 1024,
  /** Qualità JPEG/WebP in output ottimizzato (0–1). */
  outputQuality: 0.82,
} as const

export type MediaAssetRecord = {
  id: string
  /** Blob principale. */
  blob: Blob
  mimeType: MediaMimeType
  fileName: string
  sizeBytes: number
  width: number
  height: number
  createdAt: string
  updatedAt: string
  source: MediaAssetSource
  thumbnailBlob?: Blob
  formatVersion: typeof MEDIA_ASSET_FORMAT_VERSION
}

/** Metadati senza blob (manifest / UI). */
export type MediaAssetMeta = Omit<MediaAssetRecord, 'blob' | 'thumbnailBlob'> & {
  hasThumbnail: boolean
}

export type MediaBackupEntry = {
  id: string
  mimeType: MediaMimeType
  fileName: string
  sizeBytes: number
  width: number
  height: number
  createdAt: string
  updatedAt: string
  source: MediaAssetSource
  formatVersion: number
  /** Base64 del blob principale. */
  dataBase64: string
  thumbBase64?: string
}

/**
 * Backup V4 esteso (backward-compatible).
 * I vecchi backup V4 restano JSON di solo AppState.
 * Questo formato aggiunge `mediaBundle` opzionale.
 */
export type MediaEnrichedBackupV4 = {
  /** Discriminante opzionale; assente = backup V4 classico. */
  piano30BackupKind?: 'v4' | 'v4-media'
  /** Stato applicativo (stesso shape di exportJson / Schema 4). */
  state?: unknown
  mediaBundle?: {
    formatVersion: number
    assets: MediaBackupEntry[]
  }
}

export function newMediaAssetId(): string {
  return `${MEDIA_ASSET_ID_PREFIX}${crypto.randomUUID()}`
}

export function isMediaAssetId(id: string): boolean {
  return id.startsWith(MEDIA_ASSET_ID_PREFIX)
}
