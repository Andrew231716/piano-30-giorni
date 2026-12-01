/**
 * Lifecycle Object URL per asset IndexedDB.
 * Evita leak e URL revocati prematuramente con ref-counting.
 */

const urls = new Map<string, { url: string; refs: number }>()

export function retainMediaObjectUrl(assetId: string, blob: Blob): string {
  const existing = urls.get(assetId)
  if (existing) {
    existing.refs += 1
    return existing.url
  }
  const url = URL.createObjectURL(blob)
  urls.set(assetId, { url, refs: 1 })
  return url
}

export function releaseMediaObjectUrl(assetId: string): void {
  const existing = urls.get(assetId)
  if (!existing) return
  existing.refs -= 1
  if (existing.refs <= 0) {
    URL.revokeObjectURL(existing.url)
    urls.delete(assetId)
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
