import type { FoodCategory } from '../personalization/types'
import { assessLocalImageGenCapability } from './capability'

export type ComposeImageInput = {
  title: string
  description?: string
  category?: FoodCategory | string
  ingredients?: string[]
  kind: 'food' | 'recipe'
}

export type ComposeImageResult =
  | { ok: true; blob: Blob; fileName: string; mode: 'premium_compose' }
  | { ok: false; error: string; code: 'unsupported' | 'invalid' | 'failed' }

const CATEGORY_HUE: Record<string, [string, string]> = {
  protein: ['#1f4d3a', '#3d7a5f'],
  carb: ['#5c4a1f', '#a68b3d'],
  vegetable: ['#1e5c2e', '#4f9a5a'],
  fruit: ['#7a3a2a', '#c46b4a'],
  dairy: ['#3a4a5c', '#7a92a8'],
  fat: ['#5c3d1f', '#b8894a'],
  other: ['#2a3d36', '#5a7a6c'],
  recipe: ['#1a3d32', '#4a7a68'],
}

/**
 * Generazione locale GRATUITA: composizione Premium da titolo/descrizione.
 * NON è un modello fotografico AI e non viene presentata come tale.
 * Disponibile ovunque c’è Canvas 2D (anche senza WebGPU).
 */
export async function composeLocalContentImage(
  input: ComposeImageInput,
): Promise<ComposeImageResult> {
  const title = input.title.trim()
  if (title.length < 2) {
    return {
      ok: false,
      code: 'invalid',
      error: 'Inserisci almeno un titolo (2+ caratteri) prima di generare.',
    }
  }
  if (typeof document === 'undefined') {
    return {
      ok: false,
      code: 'unsupported',
      error: 'Canvas non disponibile in questo ambiente.',
    }
  }

  try {
    const width = 1024
    const height = 768
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return { ok: false, code: 'unsupported', error: 'Canvas 2D non disponibile.' }
    }

    const key =
      input.kind === 'recipe'
        ? 'recipe'
        : String(input.category ?? 'other')
    const [c0, c1] = CATEGORY_HUE[key] ?? CATEGORY_HUE.other!

    const grad = ctx.createLinearGradient(0, 0, width, height)
    grad.addColorStop(0, c0)
    grad.addColorStop(1, c1)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)

    // Soft light orbs (atmosfera, non foto AI).
    for (let i = 0; i < 5; i++) {
      const x = (width * (0.15 + i * 0.18)) % width
      const y = height * (0.2 + (i % 3) * 0.22)
      const r = 120 + i * 30
      const g = ctx.createRadialGradient(x, y, 10, x, y, r)
      g.addColorStop(0, 'rgba(255,255,255,0.18)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, width, height)
    }

    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(48, height - 280, width - 96, 220)

    ctx.fillStyle = '#f4f7f5'
    ctx.font = '600 54px Georgia, "Times New Roman", serif'
    wrapText(ctx, title, 72, height - 200, width - 144, 62, 2)

    const detail =
      input.description?.trim() ||
      (input.ingredients && input.ingredients.length
        ? input.ingredients.slice(0, 6).join(' · ')
        : '')
    if (detail) {
      ctx.fillStyle = 'rgba(244,247,245,0.85)'
      ctx.font = '400 28px system-ui, sans-serif'
      wrapText(ctx, detail, 72, height - 100, width - 144, 36, 2)
    }

    ctx.fillStyle = 'rgba(244,247,245,0.55)'
    ctx.font = '500 18px system-ui, sans-serif'
    ctx.fillText(
      input.kind === 'recipe'
        ? 'Composizione Premium locale · non foto AI'
        : 'Composizione Premium locale · non foto AI',
      72,
      56,
    )

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
    )
    if (!blob) {
      return { ok: false, code: 'failed', error: 'Export immagine fallito.' }
    }
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
    return {
      ok: true,
      blob,
      fileName: `${input.kind}-${slug || 'immagine'}.jpg`,
      mode: 'premium_compose',
    }
  } catch (e) {
    return {
      ok: false,
      code: 'failed',
      error: e instanceof Error ? e.message : 'Generazione composizione fallita.',
    }
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.split(/\s+/)
  let line = ''
  let lineCount = 0
  let cy = y
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy)
      line = w
      cy += lineHeight
      lineCount++
      if (lineCount >= maxLines) return
    } else {
      line = test
    }
  }
  if (line && lineCount < maxLines) ctx.fillText(line, x, cy)
}

/** AI fotografica on-device: solo se WebGPU desktop; non inclusa come modello in bundle. */
export function describeAiGenerationAvailability(): {
  canAttempt: boolean
  message: string
} {
  const cap = assessLocalImageGenCapability()
  if (!cap.canAttemptAiGeneration) {
    return {
      canAttempt: false,
      message:
        cap.reasonIfBlocked ??
        'Generazione fotografica AI locale non disponibile su questo dispositivo.',
    }
  }
  return {
    canAttempt: true,
    message:
      'WebGPU rilevato. La generazione fotografica AI on-device richiederebbe il download di un modello dedicato (centinaia di MB) e non è abilitata in questa build per non appesantire l’app. Usa composizione Premium locale o carica una foto.',
  }
}
