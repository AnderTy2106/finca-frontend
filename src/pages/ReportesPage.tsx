import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertOctagon,
  ArrowLeft,
  Calendar,
  ChevronRight,
  Download,
  Filter,
  Layers,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { reportesApi } from '../api/reportes'
import { useToast } from '../hooks/useToast'
import type { FiltroReporte, MovimientoDTO } from '../types'
import { downloadCsvFile, type CsvCellValue } from '../utils/csv'
import { formatDate, formatDateTime, formatNumber, toPeruDateKey } from '../utils/format'
import { getOperacionBadgeClass, isLiquidUnit } from '../utils/movimientoStyles'

const FILTROS_REPORTE: Array<{ value: FiltroReporte; label: string }> = [
  { value: 'HOY', label: 'Hoy' },
  { value: 'SEMESTRE', label: 'Semestre' },
  { value: 'TOTAL', label: 'Total' },
]

type ReporteViewMode = 'RESUMIDO' | 'DETALLADO'

interface PedidoGrupoRow {
  kind: 'PEDIDO_GRUPO'
  pedidoCodigo: string
  fecha: string
  usuarioNombre: string
  resumenCorto: string
  movimientos: MovimientoDTO[]
}

interface MovimientoIndividualRow {
  kind: 'MOVIMIENTO'
  movimiento: MovimientoDTO
}

type ReporteTimelineRow = PedidoGrupoRow | MovimientoIndividualRow

interface MovimientoTableRowProps {
  mov: MovimientoDTO
  variant: 'screen' | 'print'
}

function MovimientoTableRow({ mov, variant }: MovimientoTableRowProps) {
  const isPrint = variant === 'print'
  const cellPad = isPrint ? 'py-1.5 px-2 align-top' : 'py-3 px-4'
  const wrapClass = isPrint ? 'whitespace-normal break-words' : 'whitespace-nowrap'
  const motivoWrapClass = isPrint ? 'whitespace-normal break-words' : 'max-w-xs'
  const pedidoCodigo = mov.pedidoCodigo?.trim()

  return (
    <tr className={isPrint ? 'border-b border-slate-200' : 'hover:bg-slate-50 transition'}>
      <td
        className={`${cellPad} ${
          isPrint ? 'text-[10px]' : 'text-xs'
        } text-slate-700 font-medium whitespace-nowrap`}
      >
        {formatDateTime(mov.fecha)}
      </td>
      <td className={`${cellPad} ${isPrint ? 'whitespace-normal break-words' : ''}`}>
        <div className="font-bold text-slate-900">{mov.elementoNombre}</div>
        <div
          className={`${
            isPrint ? 'text-[9px]' : 'text-[11px]'
          } text-slate-400 font-mono`}
        >
          {mov.elementoCodigo}
        </div>
      </td>
      <td className={`${cellPad} ${wrapClass}`}>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded border ${
            isPrint ? 'text-[9px]' : 'text-[10px]'
          } font-bold uppercase ${getOperacionBadgeClass(mov.tipoOperacion)}`}
        >
          {mov.tipoOperacion}
        </span>
      </td>
      <td className={`${cellPad} text-right font-bold text-slate-900 ${wrapClass}`}>
        {formatNumber(mov.cantidadAfectada)}{' '}
        <span
          className={`${
            isPrint ? 'text-[9px]' : 'text-[11px]'
          } font-normal text-slate-500`}
        >
          {mov.unidad}
        </span>
      </td>
      <td className={`${cellPad} text-right text-slate-700 ${wrapClass}`}>
        {formatNumber(mov.stockResultante)}{' '}
        <span className={`${isPrint ? 'text-[9px]' : 'text-[11px]'} text-slate-400`}>
          {mov.unidad}
        </span>
      </td>
      <td
        className={`${cellPad} ${
          isPrint ? 'text-[10px]' : 'text-xs'
        } text-slate-600 ${motivoWrapClass}`}
      >
        <div>{mov.motivo}</div>
        {mov.observaciones && (
          <div
            className={`${
              isPrint ? 'text-[9px]' : 'text-[11px]'
            } text-slate-400 mt-0.5`}
          >
            {mov.observaciones}
          </div>
        )}
      </td>
      <td
        className={`${cellPad} ${
          isPrint ? 'text-[10px]' : 'text-xs'
        } font-mono text-slate-600 ${wrapClass}`}
      >
        {pedidoCodigo ? (
          <span className="whitespace-nowrap inline-block px-2 py-0.5 rounded bg-finca-purpleLight/60 text-finca-green font-bold">
            {pedidoCodigo}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        )}
      </td>
      <td
        className={`${cellPad} ${
          isPrint ? 'text-[10px]' : 'text-xs'
        } text-slate-500 ${wrapClass}`}
      >
        {mov.usuarioNombre}
      </td>
    </tr>
  )
}

function buildPedidoResumen(movimientos: MovimientoDTO[]): string {
  const liquidCodes = new Set<string>()
  const insumoCodes = new Set<string>()

  for (const mov of movimientos) {
    if (isLiquidUnit(mov.unidad)) {
      liquidCodes.add(mov.elementoCodigo)
    } else {
      insumoCodes.add(mov.elementoCodigo)
    }
  }

  const parts: string[] = []
  if (liquidCodes.size > 0) {
    const preview = Array.from(liquidCodes).slice(0, 2).join(', ')
    const suffix = liquidCodes.size > 2 ? '…' : ''
    parts.push(
      `${liquidCodes.size} ${liquidCodes.size === 1 ? 'líquido' : 'líquidos'} (${preview}${suffix})`
    )
  }
  if (insumoCodes.size > 0) {
    parts.push(`${insumoCodes.size} ${insumoCodes.size === 1 ? 'insumo' : 'insumos'}`)
  }

  return parts.join(' + ') || `${movimientos.length} movimientos`
}

function groupMovimientosTimeline(movimientos: MovimientoDTO[]): ReporteTimelineRow[] {
  const rows: ReporteTimelineRow[] = []
  const groupByCodigo = new Map<string, PedidoGrupoRow>()

  for (const mov of movimientos) {
    const codigo = mov.pedidoCodigo?.trim()
    if (!codigo) {
      rows.push({ kind: 'MOVIMIENTO', movimiento: mov })
      continue
    }

    const existing = groupByCodigo.get(codigo)
    if (existing) {
      existing.movimientos.push(mov)
    } else {
      const group: PedidoGrupoRow = {
        kind: 'PEDIDO_GRUPO',
        pedidoCodigo: codigo,
        fecha: mov.fecha,
        usuarioNombre: mov.usuarioNombre,
        resumenCorto: '',
        movimientos: [mov],
      }
      groupByCodigo.set(codigo, group)
      rows.push(group)
    }
  }

  for (const group of groupByCodigo.values()) {
    group.resumenCorto = buildPedidoResumen(group.movimientos)
  }

  return rows
}

export function ReportesPage() {
  const navigate = useNavigate()
  const { showError, showSuccess, showApiError } = useToast()

  const [filtro, setFiltro] = useState<FiltroReporte>('TOTAL')
  const [viewMode, setViewMode] = useState<ReporteViewMode>('RESUMIDO')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [tipoOperacionFilter, setTipoOperacionFilter] = useState<string>('TODAS')
  const [movimientos, setMovimientos] = useState<MovimientoDTO[]>([])
  const [expandedPedidos, setExpandedPedidos] = useState<Set<string>>(() => new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleFechaDesdeChange = (value: string) => {
    setFechaDesde(value)
    if (value && filtro !== 'TOTAL') {
      setFiltro('TOTAL')
    }
  }

  const handleFechaHastaChange = (value: string) => {
    setFechaHasta(value)
    if (value && filtro !== 'TOTAL') {
      setFiltro('TOTAL')
    }
  }

  const clearFechas = () => {
    setFechaDesde('')
    setFechaHasta('')
  }

  const togglePedidoGroup = (pedidoCodigo: string) => {
    setExpandedPedidos((prev) => {
      const next = new Set(prev)
      if (next.has(pedidoCodigo)) {
        next.delete(pedidoCodigo)
      } else {
        next.add(pedidoCodigo)
      }
      return next
    })
  }

  const loadMovimientos = useCallback(
    async (activeFiltro: FiltroReporte) => {
      setIsLoading(true)
      setErrorMessage(null)
      try {
        const list = await reportesApi.getMovimientos(activeFiltro)
        setMovimientos(list)
      } catch (err) {
        const apiError = extractApiError(err)
        setErrorMessage(apiError.message)
        showApiError(apiError, 'Error al cargar el reporte de movimientos')
      } finally {
        setIsLoading(false)
      }
    },
    [showApiError]
  )

  useEffect(() => {
    void loadMovimientos(filtro)
  }, [filtro, loadMovimientos])

  const operacionesDisponibles = useMemo(() => {
    const unique = new Set<string>()
    for (const mov of movimientos) {
      if (mov.tipoOperacion) {
        unique.add(mov.tipoOperacion)
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [movimientos])

  const filteredMovimientos = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    return movimientos.filter((mov) => {
      if (
        tipoOperacionFilter !== 'TODAS' &&
        mov.tipoOperacion !== tipoOperacionFilter
      ) {
        return false
      }

      if (fechaDesde || fechaHasta) {
        const movDateKey = toPeruDateKey(mov.fecha)
        if (!movDateKey) return false
        if (fechaDesde && movDateKey < fechaDesde) return false
        if (fechaHasta && movDateKey > fechaHasta) return false
      }

      if (!query) return true

      return (
        mov.elementoCodigo.toLowerCase().includes(query) ||
        mov.elementoNombre.toLowerCase().includes(query) ||
        mov.tipoOperacion.toLowerCase().includes(query) ||
        mov.motivo.toLowerCase().includes(query) ||
        (mov.observaciones ?? '').toLowerCase().includes(query) ||
        (mov.pedidoCodigo ?? '').toLowerCase().includes(query) ||
        mov.usuarioNombre.toLowerCase().includes(query)
      )
    })
  }, [movimientos, searchTerm, tipoOperacionFilter, fechaDesde, fechaHasta])

  const timelineRows = useMemo(
    () => groupMovimientosTimeline(filteredMovimientos),
    [filteredMovimientos]
  )

  const handleExportCsv = () => {
    if (filteredMovimientos.length === 0) {
      showError('No hay movimientos para exportar con el filtro actual.', 'Sin datos')
      return
    }

    const headers: CsvCellValue[] = [
      'Fecha (Perú)',
      'Código',
      'Elemento',
      'Operación',
      'Cantidad',
      'Unidad',
      'Stock Resultante',
      'Motivo',
      'Observaciones',
      'Código Pedido',
      'Usuario',
    ]

    const rows: CsvCellValue[][] = filteredMovimientos.map((mov) => [
      formatDateTime(mov.fecha),
      mov.elementoCodigo,
      mov.elementoNombre,
      mov.tipoOperacion,
      mov.cantidadAfectada,
      mov.unidad,
      mov.stockResultante,
      mov.motivo,
      mov.observaciones ?? '',
      mov.pedidoCodigo ?? '',
      mov.usuarioNombre,
    ])

    const dateSlug =
      toPeruDateKey(new Date().toISOString()) ?? new Date().toISOString().slice(0, 10)
    const nameParts = ['SIGIF314_Kardex', filtro]
    if (fechaDesde || fechaHasta) {
      nameParts.push(`${fechaDesde || 'inicio'}_a_${fechaHasta || 'hoy'}`)
    }
    if (tipoOperacionFilter !== 'TODAS') {
      nameParts.push(tipoOperacionFilter.replace(/[^a-zA-Z0-9_-]+/g, '_'))
    }
    nameParts.push(dateSlug)

    downloadCsvFile(`${nameParts.join('_')}.csv`, [headers, ...rows])

    showSuccess(
      `Se exportaron ${filteredMovimientos.length} movimientos a CSV.`,
      'Exportación completada'
    )
  }

  const handlePrintPdf = () => {
    window.print()
  }

  const activeFiltroLabel =
    FILTROS_REPORTE.find((item) => item.value === filtro)?.label ?? filtro

  return (
    <section className="space-y-6 fade-in">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-slate-200 no-print">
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
            Reportes de Movimientos
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kardex histórico de tanques, insumos secos, trasiegos y pedidos de producción
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMovimientos(filtro)}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoading || filteredMovimientos.length === 0}
            className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={isLoading}
            className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Pestañas de período y barra de búsqueda/filtro */}
      <div className="space-y-4 no-print">
        <div className="flex items-center gap-2 border-b border-slate-200">
          {FILTROS_REPORTE.map((tab) => {
            const isActive = filtro === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setFiltro(tab.value)
                  setTipoOperacionFilter('TODAS')
                  if (tab.value !== 'TOTAL') {
                    clearFechas()
                  }
                }}
                className={`py-2.5 px-4 text-sm transition border-b-2 cursor-pointer ${
                  isActive
                    ? 'font-bold text-finca-green border-finca-green'
                    : 'font-medium text-slate-500 hover:text-slate-800 border-transparent'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código, elemento, motivo, pedido o usuario..."
              className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl pl-9 pr-8 py-2 text-sm outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <label htmlFor="reporte-fecha-desde" className="text-[11px] font-bold text-slate-500">
                Desde
              </label>
              <input
                id="reporte-fecha-desde"
                type="date"
                value={fechaDesde}
                max={fechaHasta || undefined}
                onChange={(e) => handleFechaDesdeChange(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-transparent outline-none cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <label htmlFor="reporte-fecha-hasta" className="text-[11px] font-bold text-slate-500">
                Hasta
              </label>
              <input
                id="reporte-fecha-hasta"
                type="date"
                value={fechaHasta}
                min={fechaDesde || undefined}
                onChange={(e) => handleFechaHastaChange(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-transparent outline-none cursor-pointer"
              />
            </div>

            {(fechaDesde || fechaHasta) && (
              <button
                type="button"
                onClick={clearFechas}
                title="Limpiar rango de fechas"
                aria-label="Limpiar rango de fechas"
                className="p-2 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-slate-500 hover:text-slate-700 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                aria-label="Filtrar por tipo de operación"
                value={tipoOperacionFilter}
                onChange={(e) => setTipoOperacionFilter(e.target.value)}
                className="bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 outline-none"
              >
                <option value="TODAS">Todas las operaciones</option>
                {operacionesDisponibles.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
            </div>

            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap ml-1">
              {filteredMovimientos.length} reg.
            </span>
          </div>
        </div>
      </div>

      {errorMessage && !isLoading && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print"
        >
          <div className="flex items-center gap-3">
            <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="text-sm font-medium text-rose-800">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadMovimientos(filtro)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Selector de modo de vista */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div
          role="tablist"
          aria-label="Modo de vista del reporte"
          className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'RESUMIDO'}
            onClick={() => setViewMode('RESUMIDO')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
              viewMode === 'RESUMIDO'
                ? 'bg-finca-green text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vista Resumida (Pedidos)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'DETALLADO'}
            onClick={() => setViewMode('DETALLADO')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
              viewMode === 'DETALLADO'
                ? 'bg-finca-green text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vista Detallada (Kardex)
          </button>
        </div>

        <span className="text-xs text-slate-500">
          {viewMode === 'RESUMIDO'
            ? `${timelineRows.length} filas (${filteredMovimientos.length} movimientos)`
            : `${filteredMovimientos.length} movimientos en Kardex`}
        </span>
      </div>

      {/* Área imprimible / Tabla Kardex */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print-area">
        <div className="hidden print:block px-2 pb-3 mb-2 border-b border-slate-300">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900">
                  Reporte de Movimientos - SIGIF 314
                </h2>
                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-800 uppercase">
                  {viewMode === 'RESUMIDO' ? 'Reporte Resumido' : 'Reporte Detallado'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Período: {activeFiltroLabel}
                {(fechaDesde || fechaHasta) &&
                  ` · Rango: ${fechaDesde ? formatDate(fechaDesde) : 'Inicio'} al ${
                    fechaHasta ? formatDate(fechaHasta) : 'Actualidad'
                  }`}
                {` · Tipo de operación: ${
                  tipoOperacionFilter === 'TODAS' ? 'Todas' : tipoOperacionFilter
                }`}
                {searchTerm.trim() ? ` · Búsqueda: "${searchTerm.trim()}"` : ''}
                {` · ${filteredMovimientos.length} movimientos`}
              </p>
            </div>
            <div className="text-right text-[11px] text-slate-500 shrink-0">
              <div>Fecha de emisión:</div>
              <div className="font-semibold text-slate-700">
                {formatDateTime(new Date().toISOString())}
              </div>
            </div>
          </div>
        </div>

        {isLoading && movimientos.length === 0 ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-11 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : filteredMovimientos.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-500 font-medium">
            No se encontraron movimientos para los criterios seleccionados.
          </div>
        ) : (
          <>
            {/* Vista interactiva en pantalla */}
            <div className="overflow-x-auto print:hidden">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-3 px-4 font-bold whitespace-nowrap">Fecha y Hora</th>
                    <th className="py-3 px-4 font-bold">Código / Elemento</th>
                    <th className="py-3 px-4 font-bold">Operación</th>
                    <th className="py-3 px-4 font-bold text-right">Cantidad</th>
                    <th className="py-3 px-4 font-bold text-right">Stock Resultante</th>
                    <th className="py-3 px-4 font-bold">Motivo</th>
                    <th className="py-3 px-4 font-bold">Pedido</th>
                    <th className="py-3 px-4 font-bold">Usuario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewMode === 'DETALLADO'
                    ? filteredMovimientos.map((mov) => (
                        <MovimientoTableRow
                          key={`kardex-${mov.id}`}
                          mov={mov}
                          variant="screen"
                        />
                      ))
                    : timelineRows.map((row) => {
                        if (row.kind === 'MOVIMIENTO') {
                          return (
                            <MovimientoTableRow
                              key={`mov-${row.movimiento.id}`}
                              mov={row.movimiento}
                              variant="screen"
                            />
                          )
                        }

                        const isExpanded = expandedPedidos.has(row.pedidoCodigo)
                        const countLabel =
                          row.movimientos.length === 1
                            ? '1 movimiento'
                            : `${row.movimientos.length} movimientos`

                        return (
                          <Fragment key={`pedido-${row.pedidoCodigo}`}>
                            <tr
                              onClick={() => togglePedidoGroup(row.pedidoCodigo)}
                              aria-expanded={isExpanded}
                              title={
                                isExpanded
                                  ? 'Clic para ocultar detalle del pedido'
                                  : 'Clic para desplegar movimientos del pedido'
                              }
                              className="bg-slate-50/50 hover:bg-finca-purpleLight/25 transition cursor-pointer"
                            >
                              <td className="py-3 px-4 text-xs text-slate-700 font-medium whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <ChevronRight
                                    className={`w-4 h-4 text-finca-green shrink-0 transition-transform duration-150 ${
                                      isExpanded ? 'rotate-90' : ''
                                    }`}
                                  />
                                  <span>{formatDateTime(row.fecha)}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <Layers className="w-3.5 h-3.5 text-finca-green shrink-0" />
                                  <span>Pedido de Producción ({countLabel})</span>
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {row.resumenCorto}
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase bg-finca-purpleLight text-finca-green border-finca-purple/50">
                                  PRODUCCIÓN
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right text-xs text-slate-400 whitespace-nowrap">
                                —
                              </td>
                              <td className="py-3 px-4 text-right text-xs text-slate-400 whitespace-nowrap">
                                —
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                                <span className="font-medium text-finca-green">
                                  {isExpanded
                                    ? 'Clic para contraer desglose'
                                    : 'Clic para desplegar tanques e insumos'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                                <span className="whitespace-nowrap inline-block px-2 py-0.5 rounded bg-finca-purpleLight/60 text-finca-green font-bold">
                                  {row.pedidoCodigo}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                                {row.usuarioNombre}
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-slate-50/90">
                                <td colSpan={8} className="px-4 py-3 border-b border-slate-200">
                                  <div className="ml-2 sm:ml-6 pl-3 border-l-2 border-finca-green/60">
                                    <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                                      <table className="w-full text-left text-xs">
                                        <thead>
                                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                                            <th className="py-2 px-3 font-bold">Fecha</th>
                                            <th className="py-2 px-3 font-bold">
                                              Código / Elemento
                                            </th>
                                            <th className="py-2 px-3 font-bold">Operación</th>
                                            <th className="py-2 px-3 font-bold text-right">
                                              Cantidad
                                            </th>
                                            <th className="py-2 px-3 font-bold text-right">
                                              Stock Resultante
                                            </th>
                                            <th className="py-2 px-3 font-bold">Motivo</th>
                                            <th className="py-2 px-3 font-bold">Usuario</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                          {row.movimientos.map((mov) => (
                                            <tr key={mov.id} className="hover:bg-slate-50/70">
                                              <td className="py-2 px-3 text-[11px] text-slate-600 whitespace-nowrap">
                                                {formatDateTime(mov.fecha)}
                                              </td>
                                              <td className="py-2 px-3">
                                                <div className="font-bold text-slate-900">
                                                  {mov.elementoNombre}
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-mono">
                                                  {mov.elementoCodigo}
                                                </div>
                                              </td>
                                              <td className="py-2 px-3 whitespace-nowrap">
                                                <span
                                                  className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${getOperacionBadgeClass(
                                                    mov.tipoOperacion
                                                  )}`}
                                                >
                                                  {mov.tipoOperacion}
                                                </span>
                                              </td>
                                              <td className="py-2 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                                                {formatNumber(mov.cantidadAfectada)}{' '}
                                                <span className="text-[10px] font-normal text-slate-500">
                                                  {mov.unidad}
                                                </span>
                                              </td>
                                              <td className="py-2 px-3 text-right text-slate-700 whitespace-nowrap">
                                                {formatNumber(mov.stockResultante)}{' '}
                                                <span className="text-[10px] text-slate-400">
                                                  {mov.unidad}
                                                </span>
                                              </td>
                                              <td className="py-2 px-3 text-[11px] text-slate-600 max-w-xs">
                                                <div>{mov.motivo}</div>
                                                {mov.observaciones && (
                                                  <div className="text-[10px] text-slate-400 mt-0.5">
                                                    {mov.observaciones}
                                                  </div>
                                                )}
                                              </td>
                                              <td className="py-2 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                                                {mov.usuarioNombre}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })}
                </tbody>
              </table>
            </div>

            {/* Vista dedicada para Imprimir / Exportar a PDF (A4 horizontal) */}
            <div className="hidden print:block">
              <table className="w-full table-auto text-left text-[10px] leading-tight border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-300 text-[10px] text-slate-700 uppercase">
                    <th className="py-1.5 px-2 font-bold whitespace-nowrap">
                      Fecha y Hora
                    </th>
                    <th className="py-1.5 px-2 font-bold whitespace-normal break-words">
                      Código / Elemento
                    </th>
                    <th className="py-1.5 px-2 font-bold whitespace-normal break-words">
                      Operación
                    </th>
                    <th className="py-1.5 px-2 font-bold text-right whitespace-normal break-words">
                      Cantidad
                    </th>
                    <th className="py-1.5 px-2 font-bold text-right whitespace-normal break-words">
                      Stock Resultante
                    </th>
                    <th className="py-1.5 px-2 font-bold whitespace-normal break-words">
                      Motivo
                    </th>
                    <th className="py-1.5 px-2 font-bold whitespace-normal break-words">
                      Pedido
                    </th>
                    <th className="py-1.5 px-2 font-bold whitespace-normal break-words">
                      Usuario
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {viewMode === 'DETALLADO'
                    ? filteredMovimientos.map((mov) => (
                        <MovimientoTableRow
                          key={`print-kardex-${mov.id}`}
                          mov={mov}
                          variant="print"
                        />
                      ))
                    : timelineRows.map((row) => {
                        if (row.kind === 'MOVIMIENTO') {
                          return (
                            <MovimientoTableRow
                              key={`print-mov-${row.movimiento.id}`}
                              mov={row.movimiento}
                              variant="print"
                            />
                          )
                        }

                        const countLabel =
                          row.movimientos.length === 1
                            ? '1 movimiento'
                            : `${row.movimientos.length} movimientos`

                        return (
                          <tr
                            key={`print-pedido-${row.pedidoCodigo}`}
                            className="bg-slate-50/60 border-b border-slate-200"
                          >
                            <td className="py-1.5 px-2 align-top text-[10px] text-slate-700 font-medium whitespace-nowrap">
                              {formatDateTime(row.fecha)}
                            </td>
                            <td className="py-1.5 px-2 align-top whitespace-normal break-words">
                              <div className="font-bold text-slate-900">
                                Pedido de Producción ({countLabel})
                              </div>
                              <div className="text-[9px] text-slate-600 mt-0.5">
                                {row.resumenCorto}
                              </div>
                            </td>
                            <td className="py-1.5 px-2 align-top whitespace-normal break-words">
                              <span className="inline-flex items-center px-2 py-0.5 rounded border text-[9px] font-bold uppercase bg-finca-purpleLight text-finca-green border-finca-purple/50">
                                PRODUCCIÓN
                              </span>
                            </td>
                            <td className="py-1.5 px-2 align-top text-right text-[10px] text-slate-400 whitespace-normal break-words">
                              —
                            </td>
                            <td className="py-1.5 px-2 align-top text-right text-[10px] text-slate-400 whitespace-normal break-words">
                              —
                            </td>
                            <td className="py-1.5 px-2 align-top text-[10px] text-slate-700 whitespace-normal break-words">
                              Cierre de pedido de producción
                            </td>
                            <td className="py-1.5 px-2 align-top text-[10px] font-mono text-slate-700 whitespace-normal break-words">
                              <span className="whitespace-nowrap inline-block px-2 py-0.5 rounded bg-finca-purpleLight/60 text-finca-green font-bold">
                                {row.pedidoCodigo}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 align-top text-[10px] text-slate-600 whitespace-normal break-words">
                              {row.usuarioNombre}
                            </td>
                          </tr>
                        )
                      })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
