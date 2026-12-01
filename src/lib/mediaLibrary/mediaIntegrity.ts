/**
 * Hash contenuti per verifica integrità backup (Sprint 4.1).
 * Preferisce Web Crypto; fallback deterministico non-criptografico per test/jsdom.
 */

export async function hashBytes(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const view =
    bytes instanceof Uint8Array
      ? bytes
      : new Uint8Array(bytes)

  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    try {
      // Copia isolata ArrayBuffer (evita SharedArrayBuffer / alias)
      const copy = new Uint8Array(view.byteLength)
      copy.set(view)
      const digest = await crypto.subtle.digest('SHA-256', copy)
      return bufferToHex(digest)
    } catch {
      /* fallback */
    }
  }
  return fallbackHash(view)
}

export async function hashBlob(blob: Blob): Promise<string> {
  const buf =
    typeof blob.arrayBuffer === 'function'
      ? await blob.arrayBuffer()
      : await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result as ArrayBuffer)
          reader.onerror = () => reject(new Error('Lettura blob fallita.'))
          reader.readAsArrayBuffer(blob)
        })
  return hashBytes(buf)
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, '0')
  }
  return out
}

/** FNV-1a 32-bit espanso — solo se SubtleCrypto non è disponibile. */
function fallbackHash(bytes: Uint8Array): string {
  let h = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!
    h = Math.imul(h, 0x01000193)
  }
  // Mix lunghezza per ridurre collisioni banali
  h ^= bytes.length
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return (`00000000${(h >>> 0).toString(16)}`).slice(-8) + `:${bytes.length}`
}
