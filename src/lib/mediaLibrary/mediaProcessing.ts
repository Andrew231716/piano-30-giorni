/**
 * Decodifica e ottimizzazione locale delle immagini.
 * L’originale non viene alterato silenziosamente: si produce un blob ottimizzato
 * esplicito per lo storage, mantenendo proporzioni.
 */

import { MEDIA_LIMITS, type MediaMimeType } from './mediaTypes'
import { normalizeMimeType, validateDecodedImage } from './mediaValidation'

export type ProcessedImage = {
  blob: Blob
  thumbnailBlob: Blob
  mimeType: MediaMimeType
  width: number
  height: number
  sizeBytes: number
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Immagine non valida o corrotta.'))
    }
    img.src = url
  })
}

function fitWithin(w: number, h: number, maxEdge: number): { w: number; h: number } {
  const edge = Math.max(w, h)
  if (edge <= maxEdge) return { w, h }
  const scale = maxEdge / edge
  return {
    w: Math.max(1, Math.round(w * scale)),
    h: Math.max(1, Math.round(h * scale)),
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: MediaMimeType,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) reject(new Error('Conversione immagine fallita.'))
        else resolve(b)
      },
      mime,
      quality,
    )
  })
}

function drawToCanvas(
  img: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas non disponibile.')
  ctx.drawImage(img, 0, 0, width, height)
  return canvas
}

/**
 * Preferisce WebP se il canvas lo supporta; altrimenti JPEG (o PNG se sorgente PNG e piccola).
 */
function pickOutputMime(sourceMime: MediaMimeType): MediaMimeType {
  try {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    const webp = c.toDataURL('image/webp')
    if (webp.startsWith('data:image/webp')) return 'image/webp'
  } catch {
    /* ignore */
  }
  if (sourceMime === 'image/png') return 'image/png'
  return 'image/jpeg'
}

export async function processImageFile(file: File): Promise<ProcessedImage> {
  const sourceMime = normalizeMimeType(file.type)
  if (!sourceMime) {
    throw new Error('Formato non supportato. Usa JPEG, PNG o WebP.')
  }

  let img: HTMLImageElement
  try {
    img = await loadImageFromBlob(file)
  } catch {
    throw new Error('Immagine non valida o corrotta.')
  }

  const mainSize = fitWithin(img.naturalWidth, img.naturalHeight, MEDIA_LIMITS.maxEdgePx)
  const thumbSize = fitWithin(img.naturalWidth, img.naturalHeight, MEDIA_LIMITS.thumbEdgePx)
  const outMime = pickOutputMime(sourceMime)

  const mainCanvas = drawToCanvas(img, mainSize.w, mainSize.h)
  const thumbCanvas = drawToCanvas(img, thumbSize.w, thumbSize.h)

  const quality =
    outMime === 'image/png' ? undefined : MEDIA_LIMITS.outputQuality

  let blob = await canvasToBlob(
    mainCanvas,
    outMime,
    quality ?? MEDIA_LIMITS.outputQuality,
  )
  // Se ancora troppo grande, riprova JPEG a qualità più bassa.
  if (blob.size > MEDIA_LIMITS.maxStoredBytes && outMime !== 'image/jpeg') {
    blob = await canvasToBlob(mainCanvas, 'image/jpeg', 0.72)
  } else if (blob.size > MEDIA_LIMITS.maxStoredBytes) {
    blob = await canvasToBlob(mainCanvas, 'image/jpeg', 0.65)
  }

  const thumbMime = outMime === 'image/png' ? 'image/png' : 'image/jpeg'
  const thumbnailBlob = await canvasToBlob(
    thumbCanvas,
    thumbMime,
    MEDIA_LIMITS.outputQuality,
  )

  const finalMime = (normalizeMimeType(blob.type) ??
    (blob.type === 'image/jpeg' ? 'image/jpeg' : outMime)) as MediaMimeType

  const check = validateDecodedImage(mainSize.w, mainSize.h, blob.size)
  if (!check.ok) throw new Error(check.message)

  return {
    blob,
    thumbnailBlob,
    mimeType: finalMime,
    width: mainSize.w,
    height: mainSize.h,
    sizeBytes: blob.size,
  }
}

/** Decodifica base64 → Blob (backup). */
export function base64ToBlob(base64: string, mimeType: string): Blob {
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mimeType })
}

export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === 'function') {
    const buf = await blob.arrayBuffer()
    const bytes = new Uint8Array(buf)
    let binary = ''
    const chunk = 0x8000
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
    }
    return btoa(binary)
  }
  // Fallback (alcuni polyfill IndexedDB / jsdom)
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('Lettura blob fallita.'))
    reader.readAsDataURL(blob)
  })
}
