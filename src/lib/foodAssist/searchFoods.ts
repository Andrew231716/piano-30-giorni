import { searchLocalCatalog } from './localCatalog'
import { searchOpenFoodFacts } from './openFoodFacts'
import type { FoodSuggestion } from './types'

/**
 * Ricerca ibrida gratis: catalogo locale (subito) + Open Food Facts (rete).
 */
export async function searchFoodSuggestions(
  query: string,
  opts?: { offlineOnly?: boolean; limit?: number; signal?: AbortSignal },
): Promise<{
  suggestions: FoodSuggestion[]
  remoteError?: string
}> {
  const limit = opts?.limit ?? 10
  const local = searchLocalCatalog(query, limit)
  if (opts?.offlineOnly) {
    return { suggestions: local }
  }
  const remote = await searchOpenFoodFacts(query, Math.min(6, limit), {
    signal: opts?.signal,
  })
  if (!remote.ok) {
    return { suggestions: local, remoteError: remote.error }
  }
  const seen = new Set(local.map((s) => s.name.toLowerCase()))
  const merged = [...local]
  for (const s of remote.suggestions) {
    const k = s.name.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    merged.push(s)
    if (merged.length >= limit) break
  }
  return { suggestions: merged }
}
