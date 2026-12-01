/**
 * Interfaccia astratta per future sorgenti media.
 * Sprint 4: solo `upload` è implementato.
 * `generated` è riservato a una futura pipeline T2I locale (non inclusa).
 *
 * NON implementare qui text-to-image, download modelli o chiamate esterne.
 */

import type { MediaAssetRecord, MediaAssetSource } from './mediaTypes'

export type MediaSourceDescriptor = {
  id: MediaAssetSource
  label: string
  /** false finché la pipeline non è end-to-end e feature-detected. */
  available: boolean
}

export const MEDIA_SOURCES: readonly MediaSourceDescriptor[] = [
  { id: 'upload', label: 'Caricamento dispositivo', available: true },
  {
    id: 'generated',
    label: 'Generazione locale (non disponibile)',
    available: false,
  },
] as const

export type MediaIngestResult =
  | { ok: true; asset: MediaAssetRecord }
  | { ok: false; error: string }

/**
 * Contratto futuro per generatori locali.
 * Nessuna implementazione in Sprint 4.
 */
export type LocalMediaGenerator = {
  readonly source: 'generated'
  isSupported(): Promise<boolean>
  /** Non chiamare finché isSupported() === true e i requisiti hardware sono soddisfatti. */
  generate(_prompt: string): Promise<MediaIngestResult>
}
