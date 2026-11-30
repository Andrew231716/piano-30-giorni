/**
 * Feature detection reale per generazione locale in-browser.
 * Non presume compatibilità: interroga le API del runtime.
 */

export async function detectCapabilities() {
  const result = {
    at: new Date().toISOString(),
    userAgent: navigator.userAgent,
    platform: navigator.platform || null,
    isSecureContext: window.isSecureContext,
    wasm: typeof WebAssembly !== 'undefined',
    workers: typeof Worker !== 'undefined',
    caches: typeof caches !== 'undefined',
    indexedDB: typeof indexedDB !== 'undefined',
    storageEstimate: null,
    webgpu: {
      apiPresent: typeof navigator !== 'undefined' && 'gpu' in navigator,
      adapter: null,
      deviceOk: false,
      shaderF16: false,
      features: [],
      limits: null,
      error: null,
    },
    verdict: {
      canRunOrtWasmSmoke: false,
      canAttemptLocalT2I: false,
      blockers: [],
    },
  }

  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate()
      result.storageEstimate = {
        quota: e.quota ?? null,
        usage: e.usage ?? null,
      }
    }
  } catch (err) {
    result.storageEstimate = { error: String(err) }
  }

  if (!result.webgpu.apiPresent) {
    result.verdict.blockers.push('WebGPU API assente (navigator.gpu).')
  } else if (!result.isSecureContext) {
    result.verdict.blockers.push(
      'Contesto non sicuro: WebGPU richiede HTTPS o localhost.',
    )
  } else {
    try {
      const adapter = await navigator.gpu.requestAdapter({
        powerPreference: 'high-performance',
      })
      if (!adapter) {
        result.verdict.blockers.push(
          'requestAdapter() ha restituito null (GPU non esposta).',
        )
      } else {
        const info = adapter.info || {}
        result.webgpu.adapter = {
          vendor: info.vendor ?? null,
          architecture: info.architecture ?? null,
          description: info.description ?? null,
          device: info.device ?? null,
        }
        result.webgpu.features = [...adapter.features]
        result.webgpu.shaderF16 = adapter.features.has('shader-f16')
        result.webgpu.limits = {
          maxBufferSize: adapter.limits.maxBufferSize,
          maxStorageBufferBindingSize:
            adapter.limits.maxStorageBufferBindingSize,
          maxComputeWorkgroupStorageSize:
            adapter.limits.maxComputeWorkgroupStorageSize,
        }
        const requiredFeatures = []
        if (adapter.features.has('shader-f16')) {
          requiredFeatures.push('shader-f16')
        }
        const device = await adapter.requestDevice({ requiredFeatures })
        result.webgpu.deviceOk = true
        result.webgpu.requestedFeatures = requiredFeatures
        device.destroy()
      }
    } catch (err) {
      result.webgpu.error = String(err)
      result.verdict.blockers.push(`WebGPU error: ${err}`)
    }
  }

  result.verdict.canRunOrtWasmSmoke = result.wasm
  // T2I “pieno” su WebGPU richiede tipicamente shader-f16 (pesi fp16).
  // Senza f16 il prototipo può ancora fare probe VAE su WASM.
  result.verdict.canAttemptLocalT2I =
    result.webgpu.apiPresent &&
    result.webgpu.deviceOk &&
    result.webgpu.shaderF16 &&
    result.wasm &&
    result.isSecureContext
  result.verdict.canAttemptLocalVaeProbe =
    result.wasm && result.isSecureContext && result.indexedDB

  if (!result.webgpu.shaderF16 && result.webgpu.deviceOk) {
    result.verdict.blockers.push(
      'WebGPU presente ma senza shader-f16: T2I fp16 non affidabile; probe VAE via WASM possibile.',
    )
  }

  if (!result.wasm) {
    result.verdict.blockers.push('WebAssembly non disponibile.')
  }

  const quota = result.storageEstimate?.quota
  if (typeof quota === 'number' && quota < 500 * 1024 * 1024) {
    result.verdict.blockers.push(
      `Storage quota stimata bassa (${quota} B) per modelli ~400 MiB+.`,
    )
  }

  return result
}
