/**
 * Confronto dirty senza falsi positivi da ordine chiavi / undefined / stringhe vuote.
 * Non dipende da React — testabile in isolamento.
 */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === '[object Object]'
  )
}

/** Normalizza valori “vuoti” equivalenti per il confronto editor. */
export function normalizeForDirtyCompare(value: unknown): unknown {
  if (value === undefined || value === null) return null
  if (typeof value === 'string') {
    const t = value.trim()
    return t === '' ? null : t
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'boolean') return value
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForDirtyCompare(item))
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort()
    const out: Record<string, unknown> = {}
    for (const key of keys) {
      const normalized = normalizeForDirtyCompare(value[key])
      // Ometti chiavi null equivalenti a “assente” per evitare falsi dirty
      // su proprietà opzionali non toccate.
      if (normalized !== null) out[key] = normalized
    }
    return out
  }
  return value
}

/** Serializzazione stabile (chiavi ordinate, normalizzazione vuoti). */
export function stableSerialize(value: unknown): string {
  return JSON.stringify(normalizeForDirtyCompare(value))
}

export function isDirtyAgainstBaseline(
  current: unknown,
  baselineSerialized: string,
): boolean {
  return stableSerialize(current) !== baselineSerialized
}

export function captureBaseline(value: unknown): string {
  return stableSerialize(value)
}
