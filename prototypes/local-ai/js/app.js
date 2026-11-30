import { detectCapabilities } from './feature-detect.js'
import { MODELS, formatBytes } from './models-catalog.js'
import { DownloadManager } from './download-manager.js'
import { runOrtWasmSmoke } from './ort-smoke.js'
import { generateLocalImage, saveResultLocally } from './generate.js'

const $ = (sel) => document.querySelector(sel)
const logEl = () => $('#log')

function log(msg, kind = 'info') {
  const line = document.createElement('div')
  line.className = `log-line log-${kind}`
  line.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`
  logEl().prepend(line)
}

function setCapsView(caps) {
  $('#caps-json').textContent = JSON.stringify(caps, null, 2)
  const v = caps.verdict
  const canGen = v.canAttemptLocalT2I || v.canAttemptLocalVaeProbe
  $('#verdict').textContent = v.canAttemptLocalT2I
    ? 'Compatibile per tentativo T2I locale (WebGPU + shader-f16).'
    : canGen
      ? `T2I WebGPU non completo. Probe VAE locale disponibile. Note: ${v.blockers.join(' ') || 'n/d'}`
      : `Non pronto. Blocchi: ${v.blockers.join(' ') || 'n/d'}`
  $('#verdict').className = v.canAttemptLocalT2I ? 'ok' : 'warn'
  $('#btn-generate').disabled = !canGen
  $('#btn-smoke').disabled = !v.canRunOrtWasmSmoke
}

function fillModelSelect() {
  const sel = $('#model')
  sel.innerHTML = ''
  for (const m of MODELS) {
    const opt = document.createElement('option')
    opt.value = m.id
    opt.textContent = `${m.name} (${m.approxLabel})`
    sel.appendChild(opt)
  }
  sel.addEventListener('change', () => showModelInfo())
  showModelInfo()
}

function selectedModel() {
  return MODELS.find((m) => m.id === $('#model').value)
}

function showModelInfo() {
  const m = selectedModel()
  $('#model-info').innerHTML = `
    <p><strong>Licenza:</strong> ${m.license}</p>
    <p><strong>Download stimato:</strong> ${m.approxLabel}</p>
    <p><strong>WebGPU:</strong> ${m.requiresWebGPU ? 'obbligatorio' : 'no'}${
      m.requiresShaderF16 ? ' · shader-f16 consigliato' : ''
    }</p>
    <p>${m.description}</p>
    <p class="muted">${m.notes}</p>
    <p><a href="${m.licenseUrl}" target="_blank" rel="noopener">Scheda modello / licenza</a></p>
  `
  $('#btn-download').disabled = !m.baseUrl || !m.files?.length
}

let abortCtrl = null
let lastCaps = null
let lastDataUrl = null

async function main() {
  fillModelSelect()
  log('Avvio feature detection…')
  lastCaps = await detectCapabilities()
  setCapsView(lastCaps)
  log(
    `WebGPU=${lastCaps.webgpu.apiPresent} deviceOk=${lastCaps.webgpu.deviceOk} wasm=${lastCaps.wasm}`,
    lastCaps.verdict.canAttemptLocalT2I ? 'ok' : 'warn',
  )

  $('#btn-refresh-caps').onclick = async () => {
    lastCaps = await detectCapabilities()
    setCapsView(lastCaps)
    log('Capabilities aggiornate.')
  }

  $('#btn-smoke').onclick = async () => {
    $('#btn-smoke').disabled = true
    try {
      log('ORT WASM smoke test…')
      const r = await runOrtWasmSmoke()
      log(
        `Smoke ${r.ok ? 'OK' : 'FAIL'} in ${r.durationMs}ms → ${JSON.stringify(r.output)}`,
        r.ok ? 'ok' : 'err',
      )
      $('#smoke-result').textContent = JSON.stringify(r, null, 2)
    } catch (err) {
      log(`Smoke error: ${err}`, 'err')
      $('#smoke-result').textContent = String(err)
    } finally {
      $('#btn-smoke').disabled = !lastCaps?.verdict.canRunOrtWasmSmoke
    }
  }

  $('#btn-download').onclick = async () => {
    const model = selectedModel()
    if (!model.baseUrl) return
    abortCtrl = new AbortController()
    $('#btn-download').disabled = true
    $('#btn-cancel').disabled = false
    const bar = $('#progress')
    bar.value = 0
    const dl = new DownloadManager({
      onProgress: (p) => {
        $('#progress-label').textContent = p.label
        if (p.total) bar.value = Math.min(100, (100 * p.loaded) / p.total)
        else bar.removeAttribute('value')
      },
    })
    try {
      log(`Download modello ${model.id} (${model.approxLabel})…`, 'warn')
      const files = await dl.downloadModel(model, { signal: abortCtrl.signal })
      log(`Download completato: ${files.length} file.`, 'ok')
      $('#download-result').textContent = JSON.stringify(files, null, 2)
    } catch (err) {
      log(`Download: ${err}`, err?.name === 'AbortError' ? 'warn' : 'err')
    } finally {
      $('#btn-download').disabled = false
      $('#btn-cancel').disabled = true
      abortCtrl = null
    }
  }

  $('#btn-cancel').onclick = () => {
    abortCtrl?.abort()
    log('Annullamento richiesto…', 'warn')
  }

  $('#btn-generate').onclick = async () => {
    const model = selectedModel()
    abortCtrl = new AbortController()
    $('#btn-generate').disabled = true
    $('#btn-cancel').disabled = false
    $('#gen-meta').textContent = 'In corso…'
    try {
      const result = await generateLocalImage({
        model,
        prompt: $('#prompt').value.trim() || 'sage green wellness illustration',
        seed: Number($('#seed').value) || 42,
        signal: abortCtrl.signal,
        onStatus: (m) => log(m),
      })
      $('#gen-meta').textContent = JSON.stringify(result.meta || result, null, 2)
      if (result.ok && result.dataUrl) {
        lastDataUrl = result.dataUrl
        $('#preview').src = result.dataUrl
        $('#btn-save').disabled = false
        log('Generazione completata (inferenza locale).', 'ok')
        if (result.meta?.warning) log(result.meta.warning, 'warn')
      } else {
        log(result.error || 'Generazione fallita', 'err')
      }
    } catch (err) {
      log(String(err), 'err')
    } finally {
      const canGen =
        lastCaps?.verdict.canAttemptLocalT2I ||
        lastCaps?.verdict.canAttemptLocalVaeProbe
      $('#btn-generate').disabled = !canGen
      $('#btn-cancel').disabled = true
      abortCtrl = null
    }
  }

  $('#btn-save').onclick = async () => {
    if (!lastDataUrl) return
    try {
      const r = await saveResultLocally(lastDataUrl)
      log(`Salvato: ${r.filename} (IndexedDB + download)`, 'ok')
    } catch (err) {
      log(`Salvataggio: ${err}`, 'err')
    }
  }

  $('#btn-offline-check').onclick = async () => {
    const online = navigator.onLine
    log(`navigator.onLine=${online}`)
    const model = selectedModel()
    if (!model.baseUrl) return
    const dl = new DownloadManager()
    const missing = []
    for (const f of model.files) {
      const url = `${model.baseUrl}/${f.path}`
      if (!(await dl.isCached(url))) missing.push(f.path)
    }
    log(
      missing.length
        ? `Cache incompleta: ${missing.join(', ')}`
        : 'Tutti i file modello risultano in cache locale.',
      missing.length ? 'warn' : 'ok',
    )
  }
}

main().catch((err) => log(String(err), 'err'))
