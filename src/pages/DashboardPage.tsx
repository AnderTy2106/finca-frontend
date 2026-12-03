import { useCallback, useEffect, useState } from 'react'
import {
  AlertOctagon,
  ArrowRight,
  BarChartBig,
  Boxes,
  ClipboardList,
  RefreshCw,
  Wine,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { dashboardApi } from '../api/dashboard'
import { useToast } from '../hooks/useToast'
import type { DashboardDTO } from '../types'
import { formatLitros, formatNumber } from '../utils/format'

const ORDERED_BRANDS = ['Don Reynaldo', 'Etelvina', 'Rosa Victoria'] as const

const BRAND_STYLE_MAP: Record<string, { dot: string; bar: string; badge: string }> = {
  'Don Reynaldo': {
    dot: 'bg-wine-900',
    bar: 'bg-wine-900',
    badge: 'text-wine-900',
  },
  Etelvina: {
    dot: 'bg-amber-700',
    bar: 'bg-amber-700',
    badge: 'text-amber-800',
  },
  'Rosa Victoria': {
    dot: 'bg-finca-purple',
    bar: 'bg-finca-purple',
    badge: 'text-purple-900',
  },
}

const ORDERED_CATEGORIES = [
  'ENVASES',
  'OBTURADORES',
  'CAJAS',
  'PRECINTOS',
  'ETIQUETAS',
] as const

const CATEGORY_LABELS: Record<string, string> = {
  ENVASES: 'Total Envases',
  OBTURADORES: 'Total Obturadores',
  CAJAS: 'Total Cajas',
  PRECINTOS: 'Total Precintos',
  ETIQUETAS: 'Total Etiquetas',
}

function getOrderedEntries(
  record: Record<string, number> | undefined,
  preferredOrder: readonly string[]
): Array<[string, number]> {
  const source = record ?? {}
  const entries: Array<[string, number]> = []
  const seen = new Set<string>()

  for (const key of preferredOrder) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      entries.push([key, source[key] ?? 0])
      seen.add(key)
    } else {
      entries.push([key, 0])
      seen.add(key)
    }
  }

  for (const [key, value] of Object.entries(source)) {
    if (!seen.has(key)) {
      entries.push([key, value ?? 0])
    }
  }

  return entries
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { showApiError } = useToast()

  const [data, setData] = useState<DashboardDTO | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const response = await dashboardApi.getDashboard()
      setData(response)
    } catch (err) {
      const apiError = extractApiError(err)
      setErrorMessage(apiError.message)
      showApiError(apiError, 'Error al cargar el panel')
    } finally {
      setIsLoading(false)
    }
  }, [showApiError])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const brandEntries = getOrderedEntries(data?.litrosPorMarca, ORDERED_BRANDS)
  const categoryEntries = getOrderedEntries(data?.insumosPorCategoria, ORDERED_CATEGORIES)
  const totalLitros = data?.totalLitrosBodega ?? 0
  const hasCriticalAlerts = (data?.insumosCriticos ?? 0) > 0

  return (
    <section className="space-y-6 fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Panel de Control
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Resumen general del inventario líquido, insumos secos y actividad de bodega
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={isLoading}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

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
            onClick={() => void loadDashboard()}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {isLoading && !data ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm animate-pulse space-y-3"
              >
                <div className="h-4 w-28 bg-slate-200 rounded" />
                <div className="h-8 w-24 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm animate-pulse space-y-4 h-64"
              >
                <div className="h-5 w-40 bg-slate-200 rounded" />
                <div className="h-32 w-full bg-slate-100 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Tarjetas KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Litros en Bodega */}
            <button
              type="button"
              onClick={() => navigate('/liquidos')}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Litros en Bodega
                </span>
                <div className="w-9 h-9 rounded-xl bg-wine-50 text-wine-900 border border-wine-100 flex items-center justify-center shrink-0">
                  <Wine className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-wine-900">
                {formatNumber(totalLitros)}{' '}
                <span className="text-sm font-semibold text-slate-500">L</span>
              </p>
              <p className="mt-1 text-xs text-slate-500 group-hover:text-finca-green font-medium flex items-center gap-1 transition">
                <span>Ver tanques</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>

            {/* Insumos Críticos */}
            <button
              type="button"
              onClick={() => navigate('/alertas')}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Insumos Críticos
                </span>
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    hasCriticalAlerts
                      ? 'bg-rose-50 text-rose-700 border-rose-100'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                  }`}
                >
                  <AlertOctagon className="w-4 h-4" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-black ${
                  hasCriticalAlerts ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatNumber(data?.insumosCriticos ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500 group-hover:text-finca-green font-medium flex items-center gap-1 transition">
                <span>Revisar alertas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>

            {/* Movimientos Registrados */}
            <button
              type="button"
              onClick={() => navigate('/reportes')}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Movimientos Registrados
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center shrink-0">
                  <BarChartBig className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-indigo-900">
                {formatNumber(data?.movimientosRegistrados ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500 group-hover:text-finca-green font-medium flex items-center gap-1 transition">
                <span>Ir a reportes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>

            {/* Pedidos Reservados */}
            <button
              type="button"
              onClick={() => navigate('/pedidos')}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pedidos Reservados
                </span>
                <div className="w-9 h-9 rounded-xl bg-finca-purpleLight text-finca-green border border-finca-purple/40 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-finca-green">
                {formatNumber(data?.pedidosReservados ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500 group-hover:text-finca-green font-medium flex items-center gap-1 transition">
                <span>Gestionar pedidos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </p>
            </button>
          </div>

          {/* Tarjetas principales de desglose fieles al prototipo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Productos Líquidos */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-wine-50 text-wine-900 border border-wine-100 flex items-center justify-center shrink-0">
                    <Wine className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-wine-900 transition">
                      Productos Líquidos
                    </h2>
                    <p className="text-xs text-slate-500">
                      Distribución de volumen por marca
                    </p>
                  </div>
                </div>

                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between w-full">
                  <div className="flex flex-col items-center justify-center pb-3 mb-3 border-b border-slate-200/80">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                      Total en bodega
                    </span>
                    <span className="text-2xl font-black text-wine-900">
                      {formatNumber(totalLitros)}{' '}
                      <span className="text-sm font-medium text-slate-500">L</span>
                    </span>
                  </div>

                  <div className="flex flex-col gap-3 w-full">
                    {brandEntries.map(([brand, liters]) => {
                      const style = BRAND_STYLE_MAP[brand] ?? {
                        dot: 'bg-finca-green',
                        bar: 'bg-finca-green',
                        badge: 'text-slate-800',
                      }
                      const pct =
                        totalLitros > 0
                          ? Math.min(100, Math.max(0, (liters / totalLitros) * 100))
                          : 0

                      return (
                        <div key={brand} className="space-y-1.5">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-600 font-medium flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${style.dot}`}
                              />
                              {brand}
                            </span>
                            <span className={`font-bold ${style.badge}`}>
                              {formatLitros(liters)}
                            </span>
                          </div>
                          <div className="w-full bg-slate-200/70 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`${style.bar} h-1.5 rounded-full transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/liquidos')}
                className="mt-5 w-full py-2.5 px-3 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Acceder a Productos Líquidos</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Insumos Secos */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-finca-purple transition flex flex-col justify-between group">
              <div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-100 flex items-center justify-center shrink-0">
                    <Boxes className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-amber-800 transition">
                      Insumos Secos
                    </h2>
                    <p className="text-xs text-slate-500">
                      Stock total agrupado por categoría
                    </p>
                  </div>
                </div>

                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 flex flex-col gap-2.5 w-full">
                  {categoryEntries.map(([category, count], index) => {
                    const label = CATEGORY_LABELS[category] ?? category
                    const isLast = index === categoryEntries.length - 1
                    return (
                      <div
                        key={category}
                        className={`flex justify-between items-center text-sm ${
                          isLast ? '' : 'border-b border-slate-200/70 pb-2'
                        }`}
                      >
                        <span className="text-slate-600 font-medium">{label}:</span>
                        <span className="font-bold text-slate-800">
                          {formatNumber(count)}{' '}
                          <span className="text-xs font-medium text-slate-500">
                            unid.
                          </span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/insumos')}
                className="mt-5 w-full py-2.5 px-3 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Acceder a Insumos Secos</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
