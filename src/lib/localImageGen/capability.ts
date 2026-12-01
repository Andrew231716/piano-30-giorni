export type LocalImageGenCapability = {
  webgpu: boolean
  /** Heuristic: Safari iOS often lacks usable WebGPU for large models. */
  likelyMobileSafari: boolean
  /** True only if we dare attempt on-device T2I. */
  canAttemptAiGeneration: boolean
  reasonIfBlocked: string | null
}

export function assessLocalImageGenCapability(
  env: {
    hasWebGPU?: boolean
    userAgent?: string
  } = {},
): LocalImageGenCapability {
  const ua = env.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  const hasWebGPU =
    env.hasWebGPU ??
    (typeof navigator !== 'undefined' && 'gpu' in navigator)
  const likelyMobileSafari = /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua)
  if (!hasWebGPU) {
    return {
      webgpu: false,
      likelyMobileSafari,
      canAttemptAiGeneration: false,
      reasonIfBlocked:
        'Generazione AI locale non disponibile: questo dispositivo non espone WebGPU. Puoi caricare una foto manualmente.',
    }
  }
  if (likelyMobileSafari) {
    return {
      webgpu: true,
      likelyMobileSafari: true,
      canAttemptAiGeneration: false,
      reasonIfBlocked:
        'Su Safari iOS la generazione AI on-device non è supportata in modo affidabile (memoria/WebGPU). Usa foto manuale o desktop compatibile.',
    }
  }
  return {
    webgpu: true,
    likelyMobileSafari: false,
    canAttemptAiGeneration: true,
    reasonIfBlocked: null,
  }
}
