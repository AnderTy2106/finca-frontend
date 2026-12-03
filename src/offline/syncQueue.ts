import { extractApiError } from '../api/client'
import { insumosApi } from '../api/insumos'
import { tanquesApi } from '../api/tanques'
import type {
  MovimientoInsumoRequest,
  MovimientoTanqueRequest,
  TrasiegoTanqueRequest,
} from '../types'
import { formatUtcLocalDateTime } from '../utils/format'

const DB_NAME = 'finca314_offline_db'
const DB_VERSION = 1
const STORE_NAME = 'sync_queue'

export type SyncOperationKind =
  | 'MOVIMIENTO_INSUMO'
  | 'MOVIMIENTO_TANQUE'
  | 'TRASIEGO_TANQUE'

export type SyncItemStatus = 'PENDING' | 'FAILED'

export type SyncPayloadMap = {
  MOVIMIENTO_INSUMO: MovimientoInsumoRequest
  MOVIMIENTO_TANQUE: MovimientoTanqueRequest
  TRASIEGO_TANQUE: TrasiegoTanqueRequest
}

export type SyncQueueItem<K extends SyncOperationKind = SyncOperationKind> = {
  id: string
  kind: K
  label: string
  payload: SyncPayloadMap[K]
  createdAt: string
  status: SyncItemStatus
  attempts: number
  lastError?: string
}

export interface SyncBatchResult {
  syncedCount: number
  failedItems: Array<{ item: SyncQueueItem; errorMessage: string }>
  abortedByNetwork: boolean
  abortedByAuth: boolean
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('No se pudo abrir IndexedDB.'))
  })
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode)
        const store = tx.objectStore(STORE_NAME)
        const request = executor(store)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () =>
          reject(request.error ?? new Error('Error en operación de IndexedDB.'))

        tx.oncomplete = () => db.close()
        tx.onerror = () => {
          db.close()
          reject(tx.error ?? new Error('Error en transacción de IndexedDB.'))
        }
      })
  )
}

export async function getAllQueuedItems(): Promise<SyncQueueItem[]> {
  if (typeof indexedDB === 'undefined') {
    return []
  }
  const items = await runTransaction<SyncQueueItem[]>('readonly', (store) =>
    store.getAll()
  )
  return [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function enqueueOfflineOperation<K extends SyncOperationKind>(
  kind: K,
  label: string,
  payload: SyncPayloadMap[K]
): Promise<SyncQueueItem<K>> {
  const clientUuid = payload.clientUuid || crypto.randomUUID()
  const fechaCliente = payload.fechaCliente || formatUtcLocalDateTime()

  const item: SyncQueueItem<K> = {
    id: clientUuid,
    kind,
    label,
    payload: {
      ...payload,
      clientUuid,
      fechaCliente,
    },
    createdAt: new Date().toISOString(),
    status: 'PENDING',
    attempts: 0,
  }

  await runTransaction('readwrite', (store) => store.put(item))
  return item
}

export async function updateQueuedItem(item: SyncQueueItem): Promise<void> {
  await runTransaction('readwrite', (store) => store.put(item))
}

export async function removeQueuedItem(id: string): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(id))
}

async function dispatchQueuedItem(item: SyncQueueItem): Promise<void> {
  switch (item.kind) {
    case 'MOVIMIENTO_INSUMO':
      await insumosApi.registrarMovimiento(item.payload as MovimientoInsumoRequest)
      return
    case 'MOVIMIENTO_TANQUE':
      await tanquesApi.registrarMovimiento(item.payload as MovimientoTanqueRequest)
      return
    case 'TRASIEGO_TANQUE':
      await tanquesApi.registrarTrasiego(item.payload as TrasiegoTanqueRequest)
      return
  }
}

export async function syncPendingQueue(): Promise<SyncBatchResult> {
  const result: SyncBatchResult = {
    syncedCount: 0,
    failedItems: [],
    abortedByNetwork: false,
    abortedByAuth: false,
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    result.abortedByNetwork = true
    return result
  }

  const allItems = await getAllQueuedItems()
  const pendingItems = allItems.filter((item) => item.status === 'PENDING')

  for (const item of pendingItems) {
    try {
      await dispatchQueuedItem(item)
      await removeQueuedItem(item.id)
      result.syncedCount += 1
    } catch (err) {
      const apiError = extractApiError(err)

      if (apiError.status === 401) {
        result.abortedByAuth = true
        break
      }

      if (apiError.status === 0) {
        result.abortedByNetwork = true
        break
      }

      // Errores de negocio (400, 404, 409, 422, etc.): marcar como FAILED para evitar bucles infinitos
      if (apiError.status >= 400 && apiError.status < 500) {
        const failedItem: SyncQueueItem = {
          ...item,
          status: 'FAILED',
          attempts: item.attempts + 1,
          lastError: apiError.message,
        }
        await updateQueuedItem(failedItem)
        result.failedItems.push({
          item: failedItem,
          errorMessage: apiError.message,
        })
        continue
      }

      // Error 5xx transitorio: incrementar intentos pero parar el lote actual sin borrar
      await updateQueuedItem({
        ...item,
        attempts: item.attempts + 1,
        lastError: apiError.message,
      })
      result.abortedByNetwork = true
      break
    }
  }

  return result
}

export async function retrySingleQueuedItem(
  item: SyncQueueItem
): Promise<{ ok: boolean; errorMessage?: string }> {
  try {
    await dispatchQueuedItem(item)
    await removeQueuedItem(item.id)
    return { ok: true }
  } catch (err) {
    const apiError = extractApiError(err)
    await updateQueuedItem({
      ...item,
      status: apiError.status >= 400 && apiError.status < 500 ? 'FAILED' : 'PENDING',
      attempts: item.attempts + 1,
      lastError: apiError.message,
    })
    return { ok: false, errorMessage: apiError.message }
  }
}

export function isOfflineOrNetworkError(status: number): boolean {
  return (typeof navigator !== 'undefined' && !navigator.onLine) || status === 0
}
