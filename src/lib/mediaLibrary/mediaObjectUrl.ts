/**
 * Lifecycle Object URL per asset IndexedDB (Sprint 4.1).
 * Ref-counting per cacheKey (assetId + updatedAt + variante).
 * Non revoca mentre refs > 0; sostituzione blob → nuova cacheKey.
 */

type CacheEntry = { url: string; refs: number }

const urls = new Map<string, CacheEntry>()

/**
 * Cache key stabile per un blob visualizzato.
 * Include updatedAt così una sostituzione (stesso id) non riusa URL obsoleti.
 */
export function mediaObjectCacheKey(
  assetId: string,
  updatedAt: string,
  variant: 'full' | 'thumb' = 'full',
): string {
  return `${assetId}::${updatedAt}::${variant}`
}

export function retainMediaObjectUrl(cacheKey: string, blob: Blob): string {
  const existing = urls.get(cacheKey)
  if (existing) {
    existing.refs += 1
    return existing.url
  }
  const url = URL.createObjectURL(blob)
  urls.set(cacheKey, { url, refs: 1 })
  return url
}

export function releaseMediaObjectUrl(cacheKey: string): void {
  const existing = urls.get(cacheKey)
  if (!existing) return
  existing.refs -= 1
  if (existing.refs <= 0) {
    URL.revokeObjectURL(existing.url)
    urls.delete(cacheKey)
  }
}

/** Solo test / reset. */
export function clearMediaObjectUrlCache(): void {
  for (const entry of urls.values()) {
    URL.revokeObjectURL(entry.url)
  }
  urls.clear()
}

export function mediaObjectUrlCacheSize(): number {
  return urls.size
}

export function mediaObjectUrlRefCount(cacheKey: string): number {
  return urls.get(cacheKey)?.refs ?? 0
}

/** Diagnostica: elenco chiavi (test). */
export function mediaObjectUrlKeys(): string[] {
  return [...urls.keys()]
}
