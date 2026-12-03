import { useContext } from 'react'
import { OfflineContext, type OfflineContextValue } from '../context/OfflineContext'

export function useOffline(): OfflineContextValue {
  const context = useContext(OfflineContext)
  if (!context) {
    throw new Error('useOffline debe utilizarse dentro de un OfflineProvider.')
  }
  return context
}
