import { useState } from 'react'
import {
  AlertTriangle,
  CloudOff,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
  User as UserIcon,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useOffline } from '../../hooks/useOffline'
import type { Rol } from '../../types'
import { formatDateTime } from '../../utils/format'

const ROL_LABELS: Record<Rol, string> = {
  ADMINISTRADOR: 'Administrador',
  OPERADOR: 'Operador',
  CONSULTOR: 'Consultor',
}

export function Header() {
  const { user, logout } = useAuth()
  const {
    isOnline,
    isSyncing,
    queueItems,
    pendingCount,
    failedCount,
    syncNow,
    discardItem,
    retryItem,
  } = useOffline()
  const navigate = useNavigate()
  const [showQueuePanel, setShowQueuePanel] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const totalQueueCount = queueItems.length

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shadow-sm no-print">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="flex items-center gap-3 cursor-pointer text-left focus:outline-none shrink-0"
      >
        <img
          src="/logo-finca314.jpg"
          alt="Logo Finca 314"
          className="h-10 w-auto object-contain rounded"
        />
        <span className="text-lg font-extrabold text-finca-green tracking-wider">
          FINCA 314
        </span>
      </button>

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
        {/* Indicador Online / Offline */}
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
            isOnline
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
          title={
            isOnline
              ? 'Conectado a la red'
              : 'Sin conexión: los movimientos se guardarán localmente'
          }
        >
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-600" />
          )}
          <span className="hidden sm:inline">
            {isOnline ? 'En línea' : 'Sin conexión'}
          </span>
        </div>

        {/* Cola offline y botón Sincronizar pendientes */}
        {totalQueueCount > 0 && (
          <div className="relative flex items-center gap-1.5">
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => void syncNow(false)}
                disabled={isSyncing || !isOnline}
                title={
                  isOnline
                    ? 'Enviar movimientos guardados offline'
                    : 'Conéctate a internet para sincronizar'
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-[11px] font-bold shadow-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>
                  {isSyncing
                    ? 'Sincronizando...'
                    : `Sincronizar pendientes (${pendingCount})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQueuePanel((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                failedCount > 0
                  ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
              title="Ver detalle de cola offline"
            >
              {failedCount > 0 ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>
                {failedCount > 0 ? `${failedCount} con error` : `${totalQueueCount} en cola`}
              </span>
            </button>

            {showQueuePanel && (
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    Cola Offline ({totalQueueCount})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQueuePanel(false)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-2">
                  {queueItems.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                        item.status === 'FAILED'
                          ? 'bg-rose-50/70 border-rose-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                            item.status === 'FAILED'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.status === 'FAILED' ? 'Fallido' : 'Pendiente'}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500">
                        Registrado: {formatDateTime(item.createdAt)}
                      </p>

                      {item.lastError && (
                        <p className="text-[11px] text-rose-700 font-medium">
                          {item.lastError}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        {item.status === 'FAILED' && isOnline && (
                          <button
                            type="button"
                            disabled={isSyncing}
                            onClick={() => void retryItem(item)}
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-finca-green text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reintentar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => void discardItem(item.id)}
                          className="px-2 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Descartar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="text-right leading-tight hidden sm:block">
          <span className="block text-[11px] font-bold text-slate-400">Usuario</span>
          <span className="text-sm font-bold text-slate-800">
            {user ? `${user.nombreCompleto} (${ROL_LABELS[user.rol]})` : ''}
          </span>
        </div>

        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-finca-purpleLight border border-finca-purple flex items-center justify-center text-finca-green shrink-0">
          <UserIcon className="w-5 h-5" />
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="ml-1 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  )
}
