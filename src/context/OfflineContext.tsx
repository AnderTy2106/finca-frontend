import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import {
  enqueueOfflineOperation,
  getAllQueuedItems,
  removeQueuedItem,
  retrySingleQueuedItem,
  syncPendingQueue,
  type SyncOperationKind,
  type SyncPayloadMap,
  type SyncQueueItem,
} from '../offline/syncQueue'

export interface OfflineContextValue {
  isOnline: boolean
  isSyncing: boolean
  queueItems: SyncQueueItem[]
  pendingCount: number
  failedCount: number
  lastSyncedAt: number | null
  enqueueOperation: <K extends SyncOperationKind>(
    kind: K,
    label: string,
    payload: SyncPayloadMap[K]
  ) => Promise<SyncQueueItem<K>>
  syncNow: (silentIfEmpty?: boolean) => Promise<void>
  discardItem: (id: string) => Promise<void>
  retryItem: (item: SyncQueueItem) => Promise<void>
}

export const OfflineContext = createContext<OfflineContextValue | undefined>(
  undefined
)

export function OfflineProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const { showSuccess, showError } = useToast()

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [isSyncing, setIsSyncing] = useState(false)
  const [queueItems, setQueueItems] = useState<SyncQueueItem[]>([])
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null)
  const isSyncingRef = useRef(false)

  const refreshQueue = useCallback(async () => {
    try {
      const items = await getAllQueuedItems()
      setQueueItems(items)
    } catch {
      // Ignorar si IndexedDB no está disponible
    }
  }, [])

  const syncNow = useCallback(
    async (silentIfEmpty = false) => {
      if (!isAuthenticated || isSyncingRef.current) return

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silentIfEmpty) {
          showError(
            'No hay conexión a internet para sincronizar los movimientos.',
            'Sin conexión'
          )
        }
        return
      }

      isSyncingRef.current = true
      setIsSyncing(true)
      try {
        const before = await getAllQueuedItems()
        const pendingBefore = before.filter((i) => i.status === 'PENDING')
        if (pendingBefore.length === 0) {
          setQueueItems(before)
          if (!silentIfEmpty) {
            showSuccess('No hay movimientos pendientes por sincronizar.', 'Cola al día')
          }
          return
        }

        const result = await syncPendingQueue()
        const after = await getAllQueuedItems()
        setQueueItems(after)

        if (result.syncedCount > 0) {
          setLastSyncedAt(Date.now())
          showSuccess(
            `Se sincronizaron ${result.syncedCount} ${
              result.syncedCount === 1 ? 'movimiento pendiente' : 'movimientos pendientes'
            }.`,
            'Sincronización completada'
          )
        }

        for (const failed of result.failedItems) {
          showError(
            `${failed.item.label}: ${failed.errorMessage}`,
            'Error de negocio al sincronizar'
          )
        }

        if (result.abortedByNetwork && !silentIfEmpty) {
          showError(
            'Se perdió la conexión con el servidor durante la sincronización.',
            'Sincronización interrumpida'
          )
        }
      } finally {
        isSyncingRef.current = false
        setIsSyncing(false)
      }
    },
    [isAuthenticated, showError, showSuccess]
  )

  useEffect(() => {
    void refreshQueue()
  }, [refreshQueue])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      if (isAuthenticated) {
        void syncNow(true)
      }
    }

    const handleOffline = () => {
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [isAuthenticated, syncNow])

  useEffect(() => {
    if (isAuthenticated && isOnline) {
      void syncNow(true)
    }
  }, [isAuthenticated, isOnline, syncNow])

  const enqueueOperation = useCallback(
    async <K extends SyncOperationKind>(
      kind: K,
      label: string,
      payload: SyncPayloadMap[K]
    ): Promise<SyncQueueItem<K>> => {
      const created = await enqueueOfflineOperation(kind, label, payload)
      await refreshQueue()
      return created
    },
    [refreshQueue]
  )

  const discardItem = useCallback(
    async (id: string) => {
      await removeQueuedItem(id)
      await refreshQueue()
      showSuccess('Registro descartado de la cola local.', 'Cola actualizada')
    },
    [refreshQueue, showSuccess]
  )

  const retryItem = useCallback(
    async (item: SyncQueueItem) => {
      if (isSyncingRef.current) return
      isSyncingRef.current = true
      setIsSyncing(true)
      try {
        const res = await retrySingleQueuedItem(item)
        await refreshQueue()
        if (res.ok) {
          setLastSyncedAt(Date.now())
          showSuccess(
            `${item.label} sincronizado correctamente.`,
            'Sincronización completada'
          )
        } else if (res.errorMessage) {
          showError(`${item.label}: ${res.errorMessage}`, 'No se pudo sincronizar')
        }
      } finally {
        isSyncingRef.current = false
        setIsSyncing(false)
      }
    },
    [refreshQueue, showError, showSuccess]
  )

  const pendingCount = useMemo(
    () => queueItems.filter((item) => item.status === 'PENDING').length,
    [queueItems]
  )

  const failedCount = useMemo(
    () => queueItems.filter((item) => item.status === 'FAILED').length,
    [queueItems]
  )

  const value = useMemo<OfflineContextValue>(
    () => ({
      isOnline,
      isSyncing,
      queueItems,
      pendingCount,
      failedCount,
      lastSyncedAt,
      enqueueOperation,
      syncNow,
      discardItem,
      retryItem,
    }),
    [
      isOnline,
      isSyncing,
      queueItems,
      pendingCount,
      failedCount,
      lastSyncedAt,
      enqueueOperation,
      syncNow,
      discardItem,
      retryItem,
    ]
  )

  return (
    <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
  )
}
