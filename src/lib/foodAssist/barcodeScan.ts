/**
 * Scansione barcode gratis via BarcodeDetector nativo (Chrome/Edge/Android).
 * Fallback: l’utente digita il codice.
 */

export type BarcodeScanResult =
  | { ok: true; code: string }
  | { ok: false; error: string }

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>
}

function getDetector(): BarcodeDetectorLike | null {
  const Ctor = (
    globalThis as unknown as {
      BarcodeDetector?: new (opts?: {
        formats?: string[]
      }) => BarcodeDetectorLike
    }
  ).BarcodeDetector
  if (!Ctor) return null
  try {
    return new Ctor({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
    })
  } catch {
    try {
      return new Ctor()
    } catch {
      return null
    }
  }
}

export function isBarcodeDetectorAvailable(): boolean {
  return getDetector() != null
}

/** Legge un barcode da file immagine (foto etichetta). */
export async function detectBarcodeFromFile(
  file: File,
): Promise<BarcodeScanResult> {
  const detector = getDetector()
  if (!detector) {
    return {
      ok: false,
      error:
        'Scansione automatica non supportata su questo browser. Digita il codice a barre.',
    }
  }
  try {
    const bitmap = await createImageBitmap(file)
    try {
      const codes = await detector.detect(bitmap)
      const raw = codes[0]?.rawValue?.trim()
      if (!raw) {
        return {
          ok: false,
          error: 'Nessun codice a barre riconosciuto nella foto.',
        }
      }
      return { ok: true, code: raw.replace(/\s/g, '') }
    } finally {
      bitmap.close()
    }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Lettura barcode fallita.',
    }
  }
}

/**
 * Avvia preview fotocamera e legge il primo barcode.
 * Chiama `onFrame` opzionale; restituisce stop().
 */
export async function startLiveBarcodeScan(opts: {
  video: HTMLVideoElement
  onCode: (code: string) => void
  onError?: (message: string) => void
}): Promise<{ stop: () => void }> {
  const detector = getDetector()
  if (!detector) {
    opts.onError?.(
      'Fotocamera barcode non supportata. Usa foto etichetta o digita il codice.',
    )
    return { stop: () => undefined }
  }
  let stream: MediaStream | null = null
  let timer: number | null = null
  let stopped = false
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
    opts.video.srcObject = stream
    await opts.video.play()
  } catch (e) {
    opts.onError?.(
      e instanceof Error
        ? e.message
        : 'Impossibile aprire la fotocamera.',
    )
    return { stop: () => undefined }
  }

  const tick = async () => {
    if (stopped) return
    try {
      if (opts.video.readyState >= 2) {
        const codes = await detector.detect(opts.video)
        const raw = codes[0]?.rawValue?.trim()
        if (raw) {
          opts.onCode(raw.replace(/\s/g, ''))
          stop()
          return
        }
      }
    } catch {
      // frame skip
    }
    timer = window.setTimeout(tick, 350)
  }

  function stop() {
    stopped = true
    if (timer != null) window.clearTimeout(timer)
    timer = null
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    opts.video.srcObject = null
  }

  void tick()
  return { stop }
}
