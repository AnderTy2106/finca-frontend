import { WifiOff } from 'lucide-react'

export function OfflineCacheBanner() {
  return (
    <div
      role="status"
      className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-amber-900 font-medium shadow-xs"
    >
      <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
      <span>
        Modo sin conexión: mostrando últimos datos en caché. Los movimientos que
        registres se guardarán en cola.
      </span>
    </div>
  )
}
