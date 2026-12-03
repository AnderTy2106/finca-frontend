import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import type { ToastItem } from '../../context/ToastContext'

interface ToastContainerProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) {
    return null
  }

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-full max-w-sm px-4 sm:px-0 pointer-events-none no-print"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.variant === 'success'
        return (
          <div
            key={toast.id}
            role={isSuccess ? 'status' : 'alert'}
            className={`pointer-events-auto fade-in rounded-2xl border p-4 shadow-lg bg-white flex items-start gap-3 ${
              isSuccess
                ? 'border-emerald-200 ring-1 ring-emerald-100'
                : 'border-rose-200 ring-1 ring-rose-100'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isSuccess
                  ? 'bg-emerald-50 text-finca-green border border-emerald-100'
                  : 'bg-rose-50 text-rose-600 border border-rose-100'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {toast.title && (
                <p
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isSuccess ? 'text-finca-green' : 'text-rose-700'
                  }`}
                >
                  {toast.title}
                </p>
              )}
              <p className="text-sm font-medium text-slate-700 mt-0.5 break-words">
                {toast.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar notificación"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
