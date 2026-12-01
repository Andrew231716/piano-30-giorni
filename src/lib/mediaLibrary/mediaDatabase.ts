/**
 * Apertura IndexedDB per la media library.
 * Se IndexedDB non è disponibile, le operazioni falliscono in modo controllato.
 */

import { MEDIA_DB_NAME, MEDIA_DB_VERSION, MEDIA_STORE } from './mediaTypes'

export type MediaDbErrorCode =
  | 'unavailable'
  | 'open_failed'
  | 'transaction_failed'
  | 'not_found'
  | 'quota'

export class MediaDbError extends Error {
  readonly code: MediaDbErrorCode
  constructor(code: MediaDbErrorCode, message: string) {
    super(message)
    this.name = 'MediaDbError'
    this.code = code
  }
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null
  } catch {
    return false
  }
}

let dbInstance: IDBDatabase | null = null
let dbPromise: Promise<IDBDatabase> | null = null

export function resetMediaDbConnection(): void {
  if (dbInstance) {
    try {
      dbInstance.close()
    } catch {
      /* ignore */
    }
  }
  dbInstance = null
  dbPromise = null
}

export async function openMediaDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    throw new MediaDbError(
      'unavailable',
      'IndexedDB non disponibile in questo ambiente.',
    )
  }
  if (dbInstance) return dbInstance
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      let req: IDBOpenDBRequest
      try {
        req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION)
      } catch (err) {
        reject(
          new MediaDbError(
            'open_failed',
            err instanceof Error ? err.message : 'Apertura IndexedDB fallita.',
          ),
        )
        return
      }
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(MEDIA_STORE)) {
          db.createObjectStore(MEDIA_STORE, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => {
        dbInstance = req.result
        dbInstance.onversionchange = () => {
          dbInstance?.close()
          dbInstance = null
          dbPromise = null
        }
        resolve(dbInstance)
      }
      req.onerror = () =>
        reject(
          new MediaDbError(
            'open_failed',
            req.error?.message ?? 'Apertura IndexedDB fallita.',
          ),
        )
      req.onblocked = () =>
        reject(
          new MediaDbError(
            'open_failed',
            'Apertura IndexedDB bloccata da un’altra scheda.',
          ),
        )
    })
  }
  return dbPromise
}

/**
 * Esegue lavoro su object store in una singola transazione.
 * `fn` deve schedulare tutte le IDBRequest in modo sincrono (senza await
 * tra una request e la successiva), altrimenti la transazione si chiude.
 */
export async function runMediaTransaction<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore, tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await openMediaDatabase()
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction
    try {
      tx = db.transaction(MEDIA_STORE, mode)
    } catch (err) {
      reject(
        new MediaDbError(
          'transaction_failed',
          err instanceof Error ? err.message : 'Transazione IndexedDB fallita.',
        ),
      )
      return
    }
    const store = tx.objectStore(MEDIA_STORE)
    let result: T
    let settled = false

    tx.oncomplete = () => {
      if (!settled) {
        settled = true
        resolve(result)
      }
    }
    tx.onerror = () => {
      if (!settled) {
        settled = true
        reject(
          new MediaDbError(
            'transaction_failed',
            tx.error?.message ?? 'Transazione IndexedDB fallita.',
          ),
        )
      }
    }
    tx.onabort = () => {
      if (!settled) {
        settled = true
        reject(
          new MediaDbError(
            'transaction_failed',
            tx.error?.message ?? 'Transazione IndexedDB interrotta.',
          ),
        )
      }
    }

    Promise.resolve(fn(store, tx))
      .then((value) => {
        result = value
      })
      .catch((err) => {
        if (!settled) {
          settled = true
          try {
            tx.abort()
          } catch {
            /* ignore */
          }
          reject(err)
        }
      })
  })
}

export function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () =>
      reject(
        new MediaDbError(
          'transaction_failed',
          req.error?.message ?? 'Operazione IndexedDB fallita.',
        ),
      )
  })
}

/** Elimina il database (test). Chiude prima la connessione attiva. */
export async function deleteMediaDatabase(): Promise<void> {
  resetMediaDbConnection()
  if (!isIndexedDbAvailable()) return
  await new Promise<void>((resolve, reject) => {
    const del = indexedDB.deleteDatabase(MEDIA_DB_NAME)
    del.onsuccess = () => resolve()
    del.onerror = () =>
      reject(del.error ?? new Error('deleteDatabase failed'))
    del.onblocked = () => resolve()
  })
}
