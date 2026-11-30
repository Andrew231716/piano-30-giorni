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
 * Registry: solo asset realmente presenti in public/media.
 * Sprint 2: 32 ricette WebP locali.
 */
export const MEDIA_REGISTRY: Partial<Record<`${MediaKind}:${string}`, string>> = {
  'recipe:bf-yogurt-avena': '/media/recipes/bf-yogurt-avena.webp',
  'recipe:bf-uova-pane': '/media/recipes/bf-uova-pane.webp',
  'recipe:bf-fiocchi-latte': '/media/recipes/bf-fiocchi-latte.webp',
  'recipe:bf-ricotta-fichi': '/media/recipes/bf-ricotta-fichi.webp',
  'recipe:bf-toast-avocado': '/media/recipes/bf-toast-avocado.webp',
  'recipe:bf-skyr-frutta': '/media/recipes/bf-skyr-frutta.webp',
  'recipe:ms-frutto-yogurt': '/media/recipes/ms-frutto-yogurt.webp',
  'recipe:ms-crackers-feta': '/media/recipes/ms-crackers-feta.webp',
  'recipe:ms-smoothie': '/media/recipes/ms-smoothie.webp',
  'recipe:ms-pane-marmellata': '/media/recipes/ms-pane-marmellata.webp',
  'recipe:lu-riso-pollo': '/media/recipes/lu-riso-pollo.webp',
  'recipe:lu-pasta-tonno': '/media/recipes/lu-pasta-tonno.webp',
  'recipe:lu-couscous-tacchino': '/media/recipes/lu-couscous-tacchino.webp',
  'recipe:lu-riso-salmone': '/media/recipes/lu-riso-salmone.webp',
  'recipe:lu-pasta-legumi': '/media/recipes/lu-pasta-legumi.webp',
  'recipe:lu-insalata-ceci': '/media/recipes/lu-insalata-ceci.webp',
  'recipe:lu-patate-merluzzo': '/media/recipes/lu-patate-merluzzo.webp',
  'recipe:lu-farro-pollo': '/media/recipes/lu-farro-pollo.webp',
  'recipe:lu-weekend-pizza': '/media/recipes/lu-weekend-pizza.webp',
  'recipe:lu-weekend-pasta': '/media/recipes/lu-weekend-pasta.webp',
  'recipe:as-skyr': '/media/recipes/as-skyr.webp',
  'recipe:as-frutta-noci': '/media/recipes/as-frutta-noci.webp',
  'recipe:as-cioccolato-yogurt': '/media/recipes/as-cioccolato-yogurt.webp',
  'recipe:as-hummus-carote': '/media/recipes/as-hummus-carote.webp',
  'recipe:dn-pesce-patate': '/media/recipes/dn-pesce-patate.webp',
  'recipe:dn-omelette-insalata': '/media/recipes/dn-omelette-insalata.webp',
  'recipe:dn-tacchino-quinoa': '/media/recipes/dn-tacchino-quinoa.webp',
  'recipe:dn-zuppa-ceci': '/media/recipes/dn-zuppa-ceci.webp',
  'recipe:dn-pollo-insalata': '/media/recipes/dn-pollo-insalata.webp',
  'recipe:dn-uova-verdure': '/media/recipes/dn-uova-verdure.webp',
  'recipe:dn-salmone-insalata': '/media/recipes/dn-salmone-insalata.webp',
  'recipe:dn-weekend-gelato': '/media/recipes/dn-weekend-gelato.webp',
}

export function resolveMediaSrc(ref: MediaRef): string | null {
  const key = `${ref.kind}:${ref.id}` as const
  const registered = MEDIA_REGISTRY[key]
  if (registered) return registered
  return null
}

export function mediaAlt(kind: MediaKind, label: string): string {
  if (kind === 'recipe') return `Foto ricetta: ${label}`
  if (kind === 'exercise') return `Illustrazione esercizio: ${label}`
  return label
}

/** Elenco ID ricetta con asset registrato (per test di copertura). */
export function registeredRecipeIds(): string[] {
  return Object.keys(MEDIA_REGISTRY)
    .filter((k) => k.startsWith('recipe:'))
    .map((k) => k.slice('recipe:'.length))
}
