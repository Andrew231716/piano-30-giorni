/**
 * Validazione MIME, dimensioni e limiti libreria.
 */

import {
  ALLOWED_MEDIA_MIME,
  MEDIA_LIMITS,
  type MediaMimeType,
} from './mediaTypes'

export type MediaValidationOk = { ok: true }
export type MediaValidationErr = { ok: false; message: string }
export type MediaValidationResult = MediaValidationOk | MediaValidationErr

const EXT_BY_MIME: Record<MediaMimeType, readonly string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
}

export function normalizeMimeType(raw: string): MediaMimeType | null {
  const m = raw.trim().toLowerCase()
  if (m === 'image/jpg') return 'image/jpeg'
  if ((ALLOWED_MEDIA_MIME as readonly string[]).includes(m)) {
    return m as MediaMimeType
  }
  return null
}

export function isAllowedMime(mime: string): mime is MediaMimeType {
  return normalizeMimeType(mime) !== null
}

/** SVG e formati attivi non ammessi. */
export function rejectDangerousMime(mime: string): MediaValidationResult {
  const m = mime.trim().toLowerCase()
  if (m === 'image/svg+xml' || m.includes('svg')) {
    return {
      ok: false,
      message: 'Formato SVG non consentito per motivi di sicurezza.',
    }
  }
  return { ok: true }
}

export function validateUploadFile(file: File): MediaValidationResult {
  const danger = rejectDangerousMime(file.type)
  if (!danger.ok) return danger

  const mime = normalizeMimeType(file.type)
  if (!mime) {
    return {
      ok: false,
      message: 'Formato non supportato. Usa JPEG, PNG o WebP.',
    }
  }

  if (file.size <= 0) {
    return { ok: false, message: 'Il file selezionato è vuoto.' }
  }

  if (file.size > MEDIA_LIMITS.maxUploadBytes) {
    const mb = Math.round(MEDIA_LIMITS.maxUploadBytes / (1024 * 1024))
    return {
      ok: false,
      message: `File troppo grande. Massimo ${mb} MB.`,
    }
  }

  const lower = file.name.toLowerCase()
  const exts = EXT_BY_MIME[mime]
  if (exts.length && !exts.some((e) => lower.endsWith(e))) {
    // MIME dichiarato ok ma estensione sospetta: warning soft — accettiamo se MIME ok.
  }

  return { ok: true }
}

export function validateDecodedImage(
  width: number,
  height: number,
  byteLength: number,
): MediaValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, message: 'Immagine non valida o corrotta.' }
  }
  if (byteLength <= 0) {
    return { ok: false, message: 'Immagine senza dati.' }
  }
  if (byteLength > MEDIA_LIMITS.maxStoredBytes) {
    return {
      ok: false,
      message: 'Immagine troppo pesante anche dopo l’ottimizzazione.',
    }
  }
  return { ok: true }
}

export function validateLibraryCapacity(params: {
  currentCount: number
  currentBytes: number
  nextBytes: number
  replacingId?: string | null
}): MediaValidationResult {
  const { currentCount, currentBytes, nextBytes, replacingId } = params
  const countAfter = replacingId ? currentCount : currentCount + 1
  if (countAfter > MEDIA_LIMITS.maxAssets) {
    return {
      ok: false,
      message: `Hai raggiunto il limite di ${MEDIA_LIMITS.maxAssets} immagini.`,
    }
  }
  // bytesAfter aproximato: caller passa currentBytes già netto di eventuale replace
  if (currentBytes + nextBytes > MEDIA_LIMITS.maxLibraryBytes) {
    return {
      ok: false,
      message: 'Spazio media esaurito. Rimuovi alcune immagini e riprova.',
    }
  }
  return { ok: true }
}

export function humanMediaError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: string }).code
    if (code === 'unavailable') {
      return 'Archivio immagini non disponibile su questo dispositivo.'
    }
    if (code === 'quota') {
      return 'Spazio di archiviazione insufficiente.'
    }
  }
  if (err instanceof Error && err.message) return err.message
  return 'Operazione media non riuscita.'
}
