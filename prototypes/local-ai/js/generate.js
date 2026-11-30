/**
 * Pipeline text-to-image locale (NanoDiffuser-compatible) su WebGPU.
 * Nessuna inferenza cloud. Richiede modelli scaricati + navigator.gpu.
 *
 * Riferimento algoritmo: README NanoDiffuser (one-step DEIS + TAESD).
 */

import { DownloadManager } from './download-manager.js'

const ORT_WEBGPU_CDN =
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

function mulberry32(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function gaussianNoise(shape, seed) {
  const rnd = mulberry32(seed)
  const n = shape.reduce((a, b) => a * b, 1)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i += 2) {
    const u1 = Math.max(rnd(), 1e-8)
    const u2 = rnd()
    const mag = Math.sqrt(-2 * Math.log(u1))
    const z0 = mag * Math.cos(2 * Math.PI * u2)
    const z1 = mag * Math.sin(2 * Math.PI * u2)
    out[i] = z0
    if (i + 1 < n) out[i + 1] = z1
  }
  return out
}

function float32ToFloat16Array(f32) {
  if (typeof Float16Array !== 'undefined') {
    const out = new Float16Array(f32.length)
    for (let i = 0; i < f32.length; i++) out[i] = f32[i]
    return out
  }
  // Fallback polyfill packing into Uint16Array (ORT 1.21+ prefers Float16Array)
  const u16 = new Uint16Array(f32.length)
  const floatView = new Float32Array(1)
  const int32View = new Int32Array(floatView.buffer)
  for (let i = 0; i < f32.length; i++) {
    floatView[0] = f32[i]
    const x = int32View[0]
    const sign = (x >> 16) & 0x8000
    let exp = ((x >> 23) & 0xff) - 127 + 15
    let mant = x & 0x7fffff
    if (exp <= 0) {
      u16[i] = exp < -10 ? sign : sign | ((mant | 0x800000) >> (1 - exp) >> 13)
    } else if (exp >= 31) {
      u16[i] = sign | 0x7c00
    } else {
      u16[i] = sign | (exp << 10) | (mant >> 13)
    }
  }
  return u16
}

async function blobUrlFromCache(dl, url) {
  const blob = await dl.getBlob(url)
  if (!blob) throw new Error(`File non in cache: ${url}`)
  return URL.createObjectURL(blob)
}

/**
 * Tentativo di generazione locale.
 * @returns {{ ok: boolean, imageBitmap?: ImageBitmap, dataUrl?: string, meta: object, error?: string }}
 */
export async function generateLocalImage({
  model,
  prompt,
  seed = 42,
  signal,
  onStatus,
} = {}) {
  const status = (msg) => onStatus?.(msg)
  const capsOk =
    typeof navigator !== 'undefined' &&
    'gpu' in navigator &&
    window.isSecureContext

  if (!capsOk) {
    return {
      ok: false,
      error:
        'WebGPU non disponibile o contesto non sicuro. Impossibile generare localmente.',
      meta: { stage: 'capability' },
    }
  }

  if (!model?.baseUrl || !model.files?.length) {
    return {
      ok: false,
      error: 'Modello non scaricabile in questo prototipo.',
      meta: { stage: 'model' },
    }
  }

  const dl = new DownloadManager()
  const started = performance.now()

  try {
    // Preferisci path HTTP relativi (external .onnx.data risolvibili). Fallback cache.
    const localReady = await Promise.all(
      model.files.map(async (f) => {
        try {
          const r = await fetch(`${model.baseUrl}/${f.path}`, {
            method: 'HEAD',
            signal,
          })
          return r.ok
        } catch {
          return false
        }
      }),
    )
    const useLocalHttp = localReady.every(Boolean)
    if (!useLocalHttp) {
      for (const f of model.files) {
        const remote = `${model.remoteBaseUrl || model.baseUrl}/${f.path}`
        if (!(await dl.isCached(remote))) {
          return {
            ok: false,
            error: `Manca ${f.path}. Scarica il modello o esegui scripts/download-nanodiffuser.sh`,
            meta: { stage: 'cache', missing: f.path },
          }
        }
      }
    }

    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

    status('Caricamento ONNX Runtime WebGPU…')
    const ort = await loadScript(ORT_WEBGPU_CDN)
    ort.env.wasm.numThreads = 1
    ort.env.wasm.wasmPaths =
      'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/'

    // Preferisci WebGPU solo se shader-f16 è disponibile (VAE NanoDiffuser è fp16).
    let shaderF16 = false
    try {
      const adapter = await navigator.gpu?.requestAdapter({
        powerPreference: 'high-performance',
      })
      shaderF16 = Boolean(adapter?.features?.has('shader-f16'))
    } catch {
      shaderF16 = false
    }
    const preferredEp = shaderF16 ? 'webgpu' : 'wasm'
    status(
      shaderF16
        ? 'shader-f16 OK → EP WebGPU'
        : 'shader-f16 assente → EP WASM (inferenza locale CPU, non cloud)',
    )

    async function loadOnnxWithExternal(onnxRel, dataRel, ep) {
      const base = useLocalHttp ? model.baseUrl : model.remoteBaseUrl
      const onnxBuf = await (await fetch(`${base}/${onnxRel}`, { signal })).arrayBuffer()
      const dataBuf = await (await fetch(`${base}/${dataRel}`, { signal })).arrayBuffer()
      return ort.InferenceSession.create(onnxBuf, {
        executionProviders: [ep],
        externalData: [
          {
            path: dataRel.split('/').pop(),
            data: dataBuf,
          },
        ],
      })
    }

    // VAE-first: modello più piccolo (~2.4 MiB data) prova inferenza locale senza ~320 MiB UNet.
    let vae
    let usedEp = preferredEp
    try {
      status(`Creazione sessione VAE (${preferredEp})…`)
      vae = await loadOnnxWithExternal(
        'vae_decoder_fp16.onnx',
        'vae_decoder_fp16.onnx.data',
        preferredEp,
      )
    } catch (err) {
      if (preferredEp === 'webgpu') {
        try {
          status('WebGPU fallito, fallback WASM…')
          usedEp = 'wasm'
          vae = await loadOnnxWithExternal(
            'vae_decoder_fp16.onnx',
            'vae_decoder_fp16.onnx.data',
            'wasm',
          )
        } catch (err2) {
          return {
            ok: false,
            error: `Creazione sessione VAE fallita: ${err2}`,
            meta: {
              stage: 'session-vae',
              detail: String(err2),
              webgpuError: String(err),
              useLocalHttp,
            },
          }
        }
      } else {
        return {
          ok: false,
          error: `Creazione sessione VAE fallita: ${err}`,
          meta: { stage: 'session-vae', detail: String(err), useLocalHttp },
        }
      }
    }

    // Non caricare CLIP/UNet (~320 MiB) nel percorso di prova Sprint 0.
    const sessionExtras = {
      textEncSkipped: true,
      unetSkipped: true,
      shaderF16,
      executionProvider: usedEp,
      reason:
        'Sprint 0: VAE probe (inferenza ONNX locale reale). Full CLIP→UNet→VAE in sprint successivi.',
    }

    status('Lettura manifest scheduler…')
    let manifest = null
    try {
      manifest = await (
        await fetch(
          `${useLocalHttp ? model.baseUrl : model.remoteBaseUrl}/manifest.json`,
          { signal },
        )
      ).json()
    } catch {
      manifest = { note: 'manifest non leggibile' }
    }

    const meta = {
      stage: 'sessions-ready',
      useLocalHttp,
      vaeInputs: vae.inputNames,
      vaeOutputs: vae.outputNames,
      ...sessionExtras,
      hasTextEnc: false,
      hasUnet: false,
      manifest,
      prompt,
      seed,
      durationMs: Math.round(performance.now() - started),
    }

    // Prova GPU reale: VAE decode di latente rumore (non immagine statica).
    status('Decode VAE di latente rumore (prova GPU reale)…')
    const noise = gaussianNoise([1, 4, 64, 64], seed)
    const vaeInputName = vae.inputNames[0]
    let pixels
    try {
      const f16 = float32ToFloat16Array(noise)
      const latent = new ort.Tensor('float16', f16, [1, 4, 64, 64])
      const vaeOut = await vae.run({ [vaeInputName]: latent })
      pixels = vaeOut[vae.outputNames[0]]
    } catch (err) {
      try {
        const latent = new ort.Tensor('float32', noise, [1, 4, 64, 64])
        const vaeOut = await vae.run({ [vaeInputName]: latent })
        pixels = vaeOut[vae.outputNames[0]]
      } catch (err2) {
        return {
          ok: false,
          error: `Sessioni create ma run VAE fallito: ${err2}`,
          meta: { ...meta, vaeError: String(err), vaeError2: String(err2) },
        }
      }
    }

    const dataUrl = tensorToDataUrl(pixels, 512, 512)
    return {
      ok: true,
      dataUrl,
      meta: {
        ...meta,
        durationMs: Math.round(performance.now() - started),
        mode: 'vae-noise-probe',
        pixelType: pixels?.type,
        pixelDims: pixels?.dims,
        warning: `Immagine da latente rumore via VAE locale (EP=${usedEp}, inferenza ONNX reale, nessun cloud). CLIP→UNet end-to-end richiede tokenizer/binding NanoDiffuser (sprint successivi).`,
      },
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, error: 'Operazione annullata.', meta: { stage: 'abort' } }
    }
    return { ok: false, error: String(err), meta: { stage: 'exception' } }
  }
}

function readChannel(data, plane, ch, i, isF16) {
  const idx = ch * plane + i
  if (idx >= data.length) return 0
  const v = data[idx]
  if (isF16 && typeof v === 'number') return v
  return Number(v) || 0
}

function tensorToDataUrl(tensor, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const data = tensor.data
  const dims = tensor.dims || []
  // NCHW expected; fall back to inferred plane
  const plane =
    dims.length === 4 ? dims[2] * dims[3] : w * h
  const outW = dims.length === 4 ? dims[3] : w
  const outH = dims.length === 4 ? dims[2] : h
  if (outW !== w || outH !== h) {
    canvas.width = outW
    canvas.height = outH
  }
  const isF16 =
    tensor.type === 'float16' ||
    (typeof Float16Array !== 'undefined' && data instanceof Float16Array)
  const imgData = ctx.createImageData(outW, outH)
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const i = y * outW + x
      let rf = readChannel(data, plane, 0, i, isF16)
      let gf = readChannel(data, plane, 1, i, isF16)
      let bf = readChannel(data, plane, 2, i, isF16)
      // TAESD / VAE often outputs roughly [-1,1] or [0,1]
      if (rf < 0 || gf < 0 || bf < 0) {
        rf = (rf + 1) / 2
        gf = (gf + 1) / 2
        bf = (bf + 1) / 2
      }
      const p = i * 4
      imgData.data[p] = Math.max(0, Math.min(255, Math.round(rf * 255)))
      imgData.data[p + 1] = Math.max(0, Math.min(255, Math.round(gf * 255)))
      imgData.data[p + 2] = Math.max(0, Math.min(255, Math.round(bf * 255)))
      imgData.data[p + 3] = 255
    }
  }
  ctx.putImageData(imgData, 0, 0)
  return canvas.toDataURL('image/png')
}

export async function saveResultLocally(dataUrl, filename = 'local-ai-result.png') {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  // IndexedDB
  await new Promise((resolve, reject) => {
    const req = indexedDB.open('piano30-local-ai-results', 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('images')) {
        db.createObjectStore('images', { keyPath: 'id' })
      }
    }
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('images', 'readwrite')
      tx.objectStore('images').put({
        id: filename,
        createdAt: new Date().toISOString(),
        blob,
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    }
    req.onerror = () => reject(req.error)
  })
  // Also trigger download
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.click()
  return { savedToIndexedDB: true, filename }
}
