/**
 * Catalogo modelli text-to-image eseguibili in-browser (ONNX Runtime Web + WebGPU).
 * Nessun server di inferenza. Download solo su richiesta esplicita.
 */

export const MODELS = [
  {
    id: 'nanodiffuser',
    name: 'NanoDiffuser (consigliato per fattibilità)',
    description:
      'Stable Diffusion one-step quantizzato (~382 MiB). Output 512×512. Runtime: onnxruntime-web/webgpu.',
    license: 'OpenRAIL++ (pesi ereditati) + MIT (ONNX Runtime)',
    licenseUrl: 'https://huggingface.co/utkucoban/NanoDiffuser',
    requiresWebGPU: true,
    requiresShaderF16: true,
    outputSize: 512,
    steps: 1,
    approxBytes: 397_000_000,
    approxLabel: '~382 MiB (asset modello) + runtime JS/WASM',
    // Preferisci mirror locale (script download-nanodiffuser.sh); fallback Hugging Face.
    baseUrl: './models/nanodiffuser',
    remoteBaseUrl: 'https://huggingface.co/utkucoban/NanoDiffuser/resolve/main',
    files: [
      { path: 'manifest.json', approxBytes: 679 },
      { path: 'text_encoder_q4.onnx', approxBytes: 165_192 },
      { path: 'text_encoder_q4.onnx.data', approxBytes: 66_276_792 },
      { path: 'unet_mixed_q4q8.onnx', approxBytes: 58_597_136 },
      { path: 'unet_mixed_q4q8.onnx.data', approxBytes: 269_300_480 },
      { path: 'vae_decoder_fp16.onnx', approxBytes: 29_879 },
      { path: 'vae_decoder_fp16.onnx.data', approxBytes: 2_441_088 },
    ],
    notes:
      'Target dichiarato <3s post-load su GPU consumer mid-tier; non verificato su tutti i dispositivi. Cache API opzionale; offline completo non garantito senza service worker.',
  },
  {
    id: 'sd-turbo-onnx',
    name: 'SD-Turbo ONNX (WebGPU)',
    description:
      'SD-Turbo fp16 ~2.6 GB. Qualità superiore, download e VRAM molto più pesanti.',
    license: 'Stability AI Community License (uso commerciale limitato)',
    licenseUrl: 'https://huggingface.co/stabilityai/sd-turbo',
    requiresWebGPU: true,
    requiresShaderF16: true,
    outputSize: 512,
    steps: '1–8',
    approxBytes: 2_600_000_000,
    approxLabel: '~2.6 GB',
    baseUrl: null,
    files: [],
    notes:
      'Non incluso nel prototipo di download automatico (troppo grande). Valutato come opzione desktop high-end.',
  },
]

export function formatBytes(n) {
  if (n == null || Number.isNaN(n)) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KiB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MiB`
  return `${(n / 1024 ** 3).toFixed(2)} GiB`
}
