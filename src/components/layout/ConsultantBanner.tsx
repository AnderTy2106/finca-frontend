import { AlertTriangle } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

export function ConsultantBanner() {
  const { isConsultant } = useAuth()

  if (!isConsultant) {
    return null
  }

  return (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs text-amber-900 font-medium flex items-center justify-center gap-1.5 no-print"
    >
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      <span>
        <span className="font-bold">Modo Consultor</span> — Los registros de movimientos
        están deshabilitados.
      </span>
    </div>
  )
}
