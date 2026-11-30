import { formatBytes } from './models-catalog.js'

const CACHE_NAME = 'piano30-local-ai-models-v1'

/**
 * Download esplicito di file modello in Cache API (fallback: memoria sessione).
 * Supporta AbortSignal. Non avvia download senza azione utente.
 */
export class DownloadManager {
  constructor({ onProgress } = {}) {
    this.onProgress = onProgress || (() => {})
    this.memoryFallback = new Map()
  }

  async hasCacheApi() {
    return typeof caches !== 'undefined'
  }

  async isCached(url) {
    if (!(await this.hasCacheApi())) {
      return this.memoryFallback.has(url)
    }
    const cache = await caches.open(CACHE_NAME)
    const hit = await cache.match(url)
    return Boolean(hit)
  }

  async getBlob(url) {
    if (await this.hasCacheApi()) {
      const cache = await caches.open(CACHE_NAME)
      const hit = await cache.match(url)
      if (hit) return hit.blob()
    }
    return this.memoryFallback.get(url) || null
  }

  async downloadFile(url, { signal, expectedBytes } = {}) {
    this.onProgress({
      phase: 'start',
      url,
      loaded: 0,
      total: expectedBytes ?? null,
      label: `Download ${url.split('/').pop()}…`,
    })

    const res = await fetch(url, { signal, mode: 'cors' })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} per ${url}`)
    }

    const total =
      Number(res.headers.get('content-length')) || expectedBytes || null
    const reader = res.body?.getReader()
    if (!reader) {
      const blob = await res.blob()
      await this.#store(url, blob)
      this.onProgress({
        phase: 'done',
        url,
        loaded: blob.size,
        total: blob.size,
        label: `Completato ${formatBytes(blob.size)}`,
      })
      return blob
    }

    const chunks = []
    let loaded = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.byteLength
      this.onProgress({
        phase: 'progress',
        url,
        loaded,
        total,
        label: total
          ? `${formatBytes(loaded)} / ${formatBytes(total)}`
          : formatBytes(loaded),
      })
    }
    const blob = new Blob(chunks)
    await this.#store(url, blob)
    this.onProgress({
      phase: 'done',
      url,
      loaded: blob.size,
      total: blob.size,
      label: `Completato ${formatBytes(blob.size)}`,
    })
    return blob
  }

  resolveFileUrl(model, path) {
    return `${model.baseUrl}/${path}`
  }

  async downloadModel(model, { signal } = {}) {
    if (!model.baseUrl || !model.files?.length) {
      throw new Error(
        `Il modello ${model.id} non ha un pacchetto scaricabile in questo prototipo.`,
      )
    }
    const results = []
    for (const file of model.files) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const localUrl = this.resolveFileUrl(model, file.path)
      // Se il file è già servito localmente (mirror), marca come pronto.
      try {
        const head = await fetch(localUrl, { method: 'HEAD', signal })
        if (head.ok) {
          this.onProgress({
            phase: 'cached',
            url: localUrl,
            loaded: file.approxBytes,
            total: Number(head.headers.get('content-length')) || file.approxBytes,
            label: `Disponibile in locale: ${file.path}`,
          })
          results.push({ path: file.path, fromCache: true, source: 'local' })
          continue
        }
      } catch {
        /* fallback remote */
      }

      const remoteBase = model.remoteBaseUrl || model.baseUrl
      const url = `${remoteBase}/${file.path}`
      if (await this.isCached(url)) {
        this.onProgress({
          phase: 'cached',
          url,
          loaded: file.approxBytes,
          total: file.approxBytes,
          label: `Già in cache: ${file.path}`,
        })
        results.push({ path: file.path, fromCache: true, source: 'cache' })
        continue
      }
      await this.downloadFile(url, {
        signal,
        expectedBytes: file.approxBytes,
      })
      results.push({ path: file.path, fromCache: false, source: 'remote' })
    }
    return results
  }

  async #store(url, blob) {
    if (await this.hasCacheApi()) {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(url, new Response(blob, { status: 200 }))
    } else {
      this.memoryFallback.set(url, blob)
    }
  }
}
