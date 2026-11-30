/**
 * Architettura asset locali Premium Wellness.
 * Nessuna API esterna a runtime: solo path sotto /media/.
 */

export type MediaKind = 'recipe' | 'exercise' | 'decor'

export type MediaRef = {
  kind: MediaKind
  /** Identificativo stabile (es. mealId o exerciseId). */
  id: string
  /** Estensione preferita; default webp. */
  ext?: 'webp' | 'jpg' | 'png' | 'svg'
}

const KIND_DIR: Record<MediaKind, string> = {
  recipe: 'recipes',
  exercise: 'exercises',
  decor: 'decor',
}

/** Path pubblico per un asset locale. Non verifica l’esistenza a build-time. */
export function mediaPath(ref: MediaRef): string {
  const ext = ref.ext ?? 'webp'
  const safeId = ref.id.replace(/[^a-zA-Z0-9_-]/g, '-')
  return `/media/${KIND_DIR[ref.kind]}/${safeId}.${ext}`
}

/**
 * Registry opzionale: mappa id → path quando l’asset esiste.
 * Sprint 1: vuoto; Sprint 2/3 popolano ricette/esercizi reali.
 */
export const MEDIA_REGISTRY: Partial<Record<`${MediaKind}:${string}`, string>> =
  {}

export function resolveMediaSrc(ref: MediaRef): string | null {
  const key = `${ref.kind}:${ref.id}` as const
  const registered = MEDIA_REGISTRY[key]
  if (registered) return registered
  // Senza registry non inventiamo URL: il componente usa il fallback.
  return null
}

export function mediaAlt(kind: MediaKind, label: string): string {
  if (kind === 'recipe') return `Foto ricetta: ${label}`
  if (kind === 'exercise') return `Illustrazione esercizio: ${label}`
  return label
}
