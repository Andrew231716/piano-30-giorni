/**
 * Smoke test reale: esegue un grapho ONNX minimo via onnxruntime-web (WASM).
 * Non è text-to-image; dimostra che l'inferenza locale funziona senza cloud.
 */

// Usa il build webgpu: include anche WASM EP e non “sporca” window.ort.
const ORT_CDN =
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort.webgpu.min.js'

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.ort?.env) {
      resolve(window.ort)
      return
    }
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve(window.ort)
    s.onerror = () => reject(new Error(`Impossibile caricare ${src}`))
    document.head.appendChild(s)
  })
}

export async function runOrtWasmSmoke({ modelUrl = './models/tiny-add.onnx' } = {}) {
  const started = performance.now()
  const ort = await loadScript(ORT_CDN)
  ort.env.wasm.numThreads = 1
  ort.env.wasm.simd = true
  ort.env.wasm.wasmPaths =
    'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/'

  const session = await ort.InferenceSession.create(modelUrl, {
    executionProviders: ['wasm'],
  })

  const input = new ort.Tensor(
    'float32',
    Float32Array.from([1, 2, 3, 4]),
    [1, 4],
  )
  const out = await session.run({ X: input })
  const y = Array.from(out.Y.data)
  const ms = Math.round(performance.now() - started)

  return {
    ok: y.length === 4 && y.every((v, i) => Math.abs(v - (i + 2)) < 1e-5),
    output: y,
    expected: [2, 3, 4, 5],
    provider: 'wasm',
    durationMs: ms,
    modelUrl,
  }
}
