import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRightLeft,
  Clock,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { tanquesApi } from '../api/tanques'
import { MovimientoTanqueModal } from '../components/liquidos/MovimientoTanqueModal'
import { TrasiegoModal } from '../components/liquidos/TrasiegoModal'
import { OfflineCacheBanner } from '../components/ui/OfflineCacheBanner'
import { useAuth } from '../hooks/useAuth'
import { useOffline } from '../hooks/useOffline'
import { useToast } from '../hooks/useToast'
import { isOfflineOrNetworkError } from '../offline/syncQueue'
import type { TanqueDTO } from '../types'
import { formatDate, formatLitros } from '../utils/format'
import { getCachedTanques } from '../utils/storage'

const PREFERRED_BRANDS = ['Don Reynaldo', 'Etelvina', 'Rosa Victoria'] as const

const BRAND_THEME: Record<
  string,
  { dot: string; text: string; bar: string; subtitle: string }
> = {
  'Don Reynaldo': {
    dot: 'bg-wine-900',
    text: 'text-wine-900',
    bar: 'bg-wine-900',
    subtitle: 'Pisco',
  },
  Etelvina: {
    dot: 'bg-amber-700',
    text: 'text-amber-800',
    bar: 'bg-amber-700',
    subtitle: 'Pisco',
  },
  'Rosa Victoria': {
    dot: 'bg-finca-purple',
    text: 'text-purple-900',
    bar: 'bg-finca-purple',
    subtitle: 'Vino',
  },
}

const ESTADO_BADGE_MAP: Record<string, string> = {
  LLENO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  EN_USO: 'bg-amber-100 text-amber-800 border-amber-200',
  VACIO: 'bg-slate-100 text-slate-600 border-slate-200',
}

const ESTADO_LABEL_MAP: Record<string, string> = {
  LLENO: 'Lleno',
  EN_USO: 'Con stock',
  VACIO: 'Vacío',
}

function sortTanquesFifo(tanques: TanqueDTO[]): TanqueDTO[] {
  return [...tanques].sort((a, b) => {
    const aEmpty = a.fechaLlenado === null
    const bEmpty = b.fechaLlenado === null

    if (aEmpty && bEmpty) {
      return a.codigo.localeCompare(b.codigo)
    }
    if (aEmpty) return 1
    if (bEmpty) return -1

    const timeA = new Date(a.fechaLlenado as string).getTime()
    const timeB = new Date(b.fechaLlenado as string).getTime()

    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return timeA - timeB
    }

    return a.codigo.localeCompare(b.codigo)
  })
}

export function LiquidosPage() {
  const navigate = useNavigate()
  const { isConsultant } = useAuth()
  const { isOnline, lastSyncedAt } = useOffline()
  const { showApiError } = useToast()

  const [tanques, setTanques] = useState<TanqueDTO[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [movModalState, setMovModalState] = useState<{
    isOpen: boolean
    tanqueId: number | null
    locked: boolean
  }>({ isOpen: false, tanqueId: null, locked: false })

  const [trasiegoModalState, setTrasiegoModalState] = useState<{
    isOpen: boolean
    origenId: number | null
  }>({ isOpen: false, origenId: null })

  const applyCachedTanques = useCallback(() => {
    const cached = getCachedTanques()
    setTanques(cached)
    setIsUsingOfflineCache(true)
    setErrorMessage(null)
  }, [])

  const loadTanques = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      applyCachedTanques()
      setIsLoading(false)
      return
    }

    try {
      const response = await tanquesApi.getAll()
      setTanques(response)
      setIsUsingOfflineCache(false)
    } catch (err) {
      const apiError = extractApiError(err)
      if (isOfflineOrNetworkError(apiError.status)) {
        applyCachedTanques()
      } else {
        setErrorMessage(apiError.message)
        showApiError(apiError, 'Error al cargar los tanques')
      }
    } finally {
      setIsLoading(false)
    }
  }, [applyCachedTanques, showApiError])

  useEffect(() => {
    void loadTanques()
  }, [loadTanques, isOnline, lastSyncedAt])

  const groupedBrands = useMemo(() => {
    const brandMap = new Map<string, TanqueDTO[]>()

    for (const brand of PREFERRED_BRANDS) {
      brandMap.set(brand, [])
    }

    for (const tanque of tanques) {
      const existing = brandMap.get(tanque.marca)
      if (existing) {
        existing.push(tanque)
      } else {
        brandMap.set(tanque.marca, [tanque])
      }
    }

    return Array.from(brandMap.entries()).map(([brand, brandTanques]) => {
      const varietyMap = new Map<string, TanqueDTO[]>()
      for (const tanque of brandTanques) {
        const list = varietyMap.get(tanque.variedad)
        if (list) {
          list.push(tanque)
        } else {
          varietyMap.set(tanque.variedad, [tanque])
        }
      }

      const varieties = Array.from(varietyMap.entries()).map(
        ([variedad, varTanques]) => ({
          variedad,
          tanques: sortTanquesFifo(varTanques),
        })
      )

      const totalLitros = brandTanques.reduce(
        (sum, t) => sum + t.volumenActualLitros,
        0
      )
      const tipoProducto = brandTanques[0]?.tipoProducto ?? BRAND_THEME[brand]?.subtitle ?? ''

      return {
        brand,
        tipoProducto,
        totalLitros,
        varieties,
      }
    })
  }, [tanques])

  const openMovementModal = (tanqueId: number | null, locked: boolean) => {
    if (isConsultant) return
    setMovModalState({ isOpen: true, tanqueId, locked })
  }

  const openTrasiegoModal = (origenId: number | null) => {
    if (isConsultant) return
    setTrasiegoModalState({ isOpen: true, origenId })
  }

  const handleMovementSuccess = (updated: TanqueDTO) => {
    setTanques((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    setMovModalState({ isOpen: false, tanqueId: null, locked: false })
    void loadTanques()
  }

  const handleTrasiegoSuccess = (updatedPair: TanqueDTO[]) => {
    const updatedById = new Map(updatedPair.map((t) => [t.id, t]))
    setTanques((prev) => prev.map((t) => updatedById.get(t.id) ?? t))
    setTrasiegoModalState({ isOpen: false, origenId: null })
    void loadTanques()
  }

  return (
    <section className="space-y-6 fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-slate-500 hover:text-finca-green font-bold flex items-center gap-1 mb-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Inicio</span>
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Productos Líquidos
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Control de tanques por marca, variedad y orden FIFO de llenado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTanques()}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            disabled={isConsultant || tanques.length < 2}
            onClick={() => openTrasiegoModal(null)}
            title={
              isConsultant
                ? 'Acción deshabilitada en Modo Consultor'
                : 'Transferir líquido entre tanques de la misma variedad'
            }
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-finca-green text-slate-800 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>Trasiego entre Tanques</span>
          </button>

          <button
            type="button"
            disabled={isConsultant || tanques.length === 0}
            onClick={() => openMovementModal(null, false)}
            title={
              isConsultant
                ? 'Acción deshabilitada en Modo Consultor'
                : 'Registrar llenado, drenado, ajuste o merma'
            }
            className="bg-finca-green hover:bg-finca-greenHover text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Movimiento</span>
          </button>
        </div>
      </div>

      {(!isOnline || isUsingOfflineCache) && <OfflineCacheBanner />}

      {errorMessage && !isLoading && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="text-sm font-medium text-rose-800">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadTanques()}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {isLoading && tanques.length === 0 ? (
        <div className="space-y-6">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-4"
            >
              <div className="h-5 w-44 bg-slate-200 rounded" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((sub) => (
                  <div key={sub} className="h-44 bg-slate-100 rounded-xl" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedBrands.map(({ brand, tipoProducto, totalLitros, varieties }) => {
            const theme = BRAND_THEME[brand] ?? {
              dot: 'bg-finca-green',
              text: 'text-finca-green',
              bar: 'bg-finca-green',
              subtitle: tipoProducto,
            }

            return (
              <div
                key={brand}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <span className={`w-3 h-3 rounded-full ${theme.dot}`} />
                    <h2 className="text-lg font-bold text-slate-900">{brand}</h2>
                    {tipoProducto && (
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {tipoProducto}
                      </span>
                    )}
                  </div>
                  <span className={`text-sm font-extrabold ${theme.text}`}>
                    Total: {formatLitros(totalLitros)}
                  </span>
                </div>

                {varieties.length === 0 ? (
                  <p className="text-sm text-slate-500 py-2">
                    No hay tanques registrados para esta marca.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {varieties.map(({ variedad, tanques: varietyTanques }) => {
                      let fifoCounter = 0
                      return (
                        <div
                          key={`${brand}-${variedad}`}
                          className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 flex flex-col"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-slate-900">
                              {variedad}
                            </h3>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {varietyTanques.length}{' '}
                              {varietyTanques.length === 1 ? 'tanque' : 'tanques'}
                            </span>
                          </div>

                          <div className="space-y-2.5 flex-1">
                            {varietyTanques.map((tank) => {
                              const hasFillDate = tank.fechaLlenado !== null
                              if (hasFillDate) {
                                fifoCounter += 1
                              }
                              const fifoOrder = hasFillDate ? fifoCounter : null

                              const pct =
                                tank.capacidadMaxLitros > 0
                                  ? Math.min(
                                      100,
                                      Math.max(
                                        0,
                                        (tank.volumenActualLitros /
                                          tank.capacidadMaxLitros) *
                                          100
                                      )
                                    )
                                  : 0

                              const badgeClass =
                                ESTADO_BADGE_MAP[tank.estado] ??
                                'bg-slate-100 text-slate-700 border-slate-200'

                              return (
                                <div
                                  key={tank.id}
                                  className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5 shadow-xs"
                                >
                                  {/* Cabecera del tanque */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-xs font-extrabold text-slate-900">
                                        {tank.codigo}
                                      </span>
                                        <span
                                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${badgeClass}`}
                                        >
                                          {ESTADO_LABEL_MAP[tank.estado] ?? tank.estado}
                                        </span>
                                      </div>

                                      <span className={`text-xs font-extrabold ${theme.text} shrink-0`}>
                                        {formatLitros(tank.volumenActualLitros)}{' '}
                                        <span className="text-[11px] text-slate-400 font-normal">
                                          / {formatLitros(tank.capacidadMaxLitros)}
                                        </span>
                                      </span>
                                    </div>

                                    {/* Barra de capacidad */}
                                    <div className="space-y-1">
                                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                        <div
                                          className={`${theme.bar} h-2 rounded-full transition-all duration-300`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                                        <span>
                                          Espacio libre:{' '}
                                          <strong className="text-slate-700">
                                            {formatLitros(tank.capacidadDisponibleLitros)}
                                          </strong>
                                        </span>
                                        <span>{pct.toFixed(0)}%</span>
                                      </div>
                                    </div>

                                  {/* Reserva y FIFO */}
                                  <div className="pt-1 border-t border-slate-100 space-y-1 text-[11px]">
                                    <div className="flex items-center justify-between text-slate-500">
                                      <span>Reservado variedad:</span>
                                      <span
                                        className={`font-bold ${
                                          tank.volumenReservadoVariedad > 0
                                            ? 'text-amber-700'
                                            : 'text-slate-700'
                                        }`}
                                      >
                                        {formatLitros(tank.volumenReservadoVariedad)}
                                      </span>
                                    </div>

                                    <div className="flex items-center justify-between text-slate-500 gap-2">
                                      <span className="flex items-center gap-1 min-w-0">
                                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                        <span className="truncate">
                                          {hasFillDate
                                            ? `Llenado: ${formatDate(tank.fechaLlenado)}`
                                            : 'Sin llenado'}
                                        </span>
                                      </span>
                                      {fifoOrder !== null && (
                                        <span
                                          className={`px-1.5 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                                            fifoOrder === 1
                                              ? 'bg-finca-purpleLight text-finca-green border border-finca-purple/50'
                                              : 'bg-slate-100 text-slate-600'
                                          }`}
                                          title="Prioridad de consumo FIFO según fecha de llenado"
                                        >
                                          FIFO #{fifoOrder}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Acciones por tanque */}
                                  <div className="pt-1.5 flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isConsultant}
                                      onClick={() => openTrasiegoModal(tank.id)}
                                      title={
                                        isConsultant
                                          ? 'Acción deshabilitada en Modo Consultor'
                                          : `Trasegar desde ${tank.codigo}`
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-finca-purpleLight hover:text-finca-green text-[11px] font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      Trasiego
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isConsultant}
                                      onClick={() => openMovementModal(tank.id, true)}
                                      title={
                                        isConsultant
                                          ? 'Acción deshabilitada en Modo Consultor'
                                          : `Registrar movimiento en ${tank.codigo}`
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-finca-green hover:text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      Movimiento
                                    </button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <MovimientoTanqueModal
        isOpen={movModalState.isOpen}
        tanques={tanques}
        initialTanqueId={movModalState.tanqueId}
        lockTanqueSelection={movModalState.locked}
        onClose={() =>
          setMovModalState({ isOpen: false, tanqueId: null, locked: false })
        }
        onSuccess={handleMovementSuccess}
      />

      <TrasiegoModal
        isOpen={trasiegoModalState.isOpen}
        tanques={tanques}
        initialOrigenId={trasiegoModalState.origenId}
        onClose={() => setTrasiegoModalState({ isOpen: false, origenId: null })}
        onSuccess={handleTrasiegoSuccess}
      />
    </section>
  )
}
