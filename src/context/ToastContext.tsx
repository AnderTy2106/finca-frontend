import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { extractApiError } from '../api/client'
import { ToastContainer } from '../components/ui/ToastContainer'

export type ToastVariant = 'success' | 'error'

export interface ToastItem {
  id: string
  variant: ToastVariant
  title?: string
  message: string
}

export interface ToastContextValue {
  toasts: ToastItem[]
  showToast: (variant: ToastVariant, message: string, title?: string) => void
  showSuccess: (message: string, title?: string) => void
  showError: (message: string, title?: string) => void
  showApiError: (error: unknown, fallbackTitle?: string) => void
  dismissToast: (id: string) => void
}

export const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const DEFAULT_DURATION_MS = 4500

interface ToastProviderProps {
  children: ReactNode
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, number>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (variant: ToastVariant, message: string, title?: string) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`

      setToasts((prev) => [...prev, { id, variant, message, title }])

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id)
        setToasts((prev) => prev.filter((toast) => toast.id !== id))
      }, DEFAULT_DURATION_MS)

      timersRef.current.set(id, timer)
    },
    []
  )

  const showSuccess = useCallback(
    (message: string, title = 'Operación exitosa') => {
      showToast('success', message, title)
    },
    [showToast]
  )

  const showError = useCallback(
    (message: string, title = 'Error') => {
      showToast('error', message, title)
    },
    [showToast]
  )

  const showApiError = useCallback(
    (error: unknown, fallbackTitle = 'No se pudo completar la operación') => {
      const apiError = extractApiError(error)
      showToast('error', apiError.message, fallbackTitle)
    },
    [showToast]
  )

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      showToast,
      showSuccess,
      showError,
      showApiError,
      dismissToast,
    }),
    [toasts, showToast, showSuccess, showError, showApiError, dismissToast]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  )
}
