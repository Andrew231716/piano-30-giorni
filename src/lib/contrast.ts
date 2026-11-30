/** Utility contrasto WCAG relative luminance (sRGB). */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '').trim()
  if (h.length !== 6) {
    throw new Error(`hex non valido: ${hex}`)
  }
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

function channelLum(c: number): number {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * channelLum(r) + 0.7152 * channelLum(g) + 0.0722 * channelLum(b)
}

/** Rapporto di contrasto WCAG tra due colori hex. */
export function contrastRatio(foreground: string, background: string): number {
  const L1 = relativeLuminance(foreground)
  const L2 = relativeLuminance(background)
  const lighter = Math.max(L1, L2)
  const darker = Math.min(L1, L2)
  return (lighter + 0.05) / (darker + 0.05)
}

export const WCAG_AA_NORMAL = 4.5
export const WCAG_AA_LARGE_OR_UI = 3
