/**
 * Stima spazio storage (Sprint 4.1).
 * Distingue: limite applicativo, stima browser, quota garantita (spesso sconosciuta).
 */

import { MEDIA_LIMITS } from './mediaTypes'
import { getLibraryStats } from './mediaRepository'
import { isIndexedDbAvailable } from './mediaDatabase'

export type MediaStorageEstimate = {
  /** Limiti definiti dall’app (sempre noti). */
  appLimits: {
    maxAssets: number
    maxLibraryBytes: number
    maxStoredBytes: number
  }
  library: {
    assetCount: number
    usedBytes: number
    remainingAssets: number
    remainingAppBytes: number
  }
  browser: {
    /** navigator.storage.estimate disponibile? */
    estimateAvailable: boolean
    usageBytes: number | null
    quotaBytes: number | null
    /** Spazio stimato rimanente nel browser (null se sconosciuto). */
    remainingBrowserBytes: number | null
    /** true se la quota browser sembra più stretta del limite app. */
    browserTighterThanApp: boolean
  }
  indexedDbAvailable: boolean
}

export async function estimateMediaStorage(): Promise<MediaStorageEstimate> {
  const indexedDbAvailable = isIndexedDbAvailable()
  let assetCount = 0
  let usedBytes = 0
  if (indexedDbAvailable) {
    try {
      const stats = await getLibraryStats()
      assetCount = stats.count
      usedBytes = stats.totalBytes
    } catch {
      /* ignore */
    }
  }

  const remainingAssets = Math.max(0, MEDIA_LIMITS.maxAssets - assetCount)
  const remainingAppBytes = Math.max(0, MEDIA_LIMITS.maxLibraryBytes - usedBytes)

  let estimateAvailable = false
  let usageBytes: number | null = null
  let quotaBytes: number | null = null
  let remainingBrowserBytes: number | null = null

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate()
      estimateAvailable = true
      usageBytes = typeof est.usage === 'number' ? est.usage : null
      quotaBytes = typeof est.quota === 'number' ? est.quota : null
      if (usageBytes != null && quotaBytes != null) {
        remainingBrowserBytes = Math.max(0, quotaBytes - usageBytes)
      }
    }
  } catch {
    estimateAvailable = false
  }

  const browserTighterThanApp =
    remainingBrowserBytes != null &&
    remainingBrowserBytes < remainingAppBytes

  return {
    appLimits: {
      maxAssets: MEDIA_LIMITS.maxAssets,
      maxLibraryBytes: MEDIA_LIMITS.maxLibraryBytes,
      maxStoredBytes: MEDIA_LIMITS.maxStoredBytes,
    },
    library: {
      assetCount,
      usedBytes,
      remainingAssets,
      remainingAppBytes,
    },
    browser: {
      estimateAvailable,
      usageBytes,
      quotaBytes,
      remainingBrowserBytes,
      browserTighterThanApp,
    },
    indexedDbAvailable,
  }
}

/** Messaggio UI non tecnico per errori di spazio. */
export function quotaUserMessage(
  kind: 'app_count' | 'app_bytes' | 'browser_quota' | 'unavailable',
): string {
  switch (kind) {
    case 'app_count':
      return `Hai raggiunto il limite di ${MEDIA_LIMITS.maxAssets} immagini. Rimuovi qualche foto e riprova.`
    case 'app_bytes':
      return 'Spazio immagini esaurito nell’app. Rimuovi alcune foto e riprova.'
    case 'browser_quota':
      return 'Il dispositivo non ha abbastanza spazio per salvare le immagini. Libera memoria e riprova.'
    case 'unavailable':
      return 'Archivio immagini non disponibile su questo dispositivo.'
  }
}

export function classifyStorageError(err: unknown): {
  kind: 'app_count' | 'app_bytes' | 'browser_quota' | 'unavailable' | 'other'
  message: string
} {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: string }).code
    if (code === 'unavailable') {
      return { kind: 'unavailable', message: quotaUserMessage('unavailable') }
    }
    if (code === 'quota') {
      return { kind: 'browser_quota', message: quotaUserMessage('browser_quota') }
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '')
  if (/limite di \d+ immagini/i.test(msg)) {
    return { kind: 'app_count', message: quotaUserMessage('app_count') }
  }
  if (/Spazio media esaurito|troppo pesante|oltre il limite/i.test(msg)) {
    return { kind: 'app_bytes', message: quotaUserMessage('app_bytes') }
  }
  if (/QuotaExceeded|spazio di archiviazione insufficiente/i.test(msg)) {
    return { kind: 'browser_quota', message: quotaUserMessage('browser_quota') }
  }
  return {
    kind: 'other',
    message: msg || 'Operazione media non riuscita.',
  }
}
