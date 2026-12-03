import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  ClipboardList,
  Download,
  PackageCheck,
  User,
  X,
} from 'lucide-react'
import { extractApiError } from '../../api/client'
import { pedidosApi } from '../../api/pedidos'
import { useToast } from '../../hooks/useToast'
import type { PedidoDetalleDTO } from '../../types'
import { downloadCsvFile, type CsvCellValue } from '../../utils/csv'
import { formatDateTime, formatLitros, formatNumber } from '../../utils/format'
import { getOperacionBadgeClass, isLiquidUnit } from '../../utils/movimientoStyles'
import { ESTADO_PEDIDO_BADGE, ESTADO_PEDIDO_LABEL } from './pedidoConstants'

interface PedidoDetalleModalProps {
  isOpen: boolean
  pedidoId: number | null
  onClose: () => void
}

export function PedidoDetalleModal({
  isOpen,
  pedidoId,
  onClose,
}: PedidoDetalleModalProps) {
  const { showApiError, showSuccess } = useToast()
  const [detalle, setDetalle] = useState<PedidoDetalleDTO | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadDetalle = useCallback(
    async (id: number) => {
      setIsLoading(true)
      setErrorMessage(null)
      try {
        const data = await pedidosApi.getById(id)
        setDetalle(data)
      } catch (err) {
        const apiError = extractApiError(err)
        setErrorMessage(apiError.message)
        showApiError(apiError, 'No se pudo cargar el detalle del pedido')
      } finally {
        setIsLoading(false)
      }
    },
    [showApiError]
  )

  useEffect(() => {
    if (!isOpen || pedidoId === null) {
      setDetalle(null)
      setErrorMessage(null)
      return
    }
    void loadDetalle(pedidoId)
  }, [isOpen, pedidoId, loadDetalle])

  if (!isOpen || pedidoId === null) {
    return null
  }

  const pedido = detalle?.pedido

  const handleExportCsv = () => {
    if (!detalle || !pedido) return

    const rows: CsvCellValue[][] = [
      ['DATOS DEL PEDIDO'],
      ['Campo', 'Valor'],
      ['Código', pedido.codigo],
      ['Nombre del Pedido', pedido.nombrePedido],
      ['Destinatario', pedido.destinatario],
      ['Estado', ESTADO_PEDIDO_LABEL[pedido.estado]],
      ['Tuvo Merma', pedido.tuvoMerma ? 'Sí' : 'No'],
      ['Presentación', pedido.presentacionNombre],
      ['Marca', pedido.marca],
      ['Variedad', pedido.variedad],
      ['Cantidad de Cajas', pedido.cantidadCajas],
      ['Cantidad de Unidades', pedido.cantidadUnidades],
      ['Litros Base Requeridos', pedido.litrosBaseRequeridos],
      ['Usuario', pedido.usuarioNombre],
      ['Fecha de Creación (Perú)', formatDateTime(pedido.fechaCreacion)],
      [
        'Fecha de Cierre (Perú)',
        pedido.fechaCierre ? formatDateTime(pedido.fechaCierre) : '',
      ],
      ['Observaciones', pedido.observaciones ?? ''],
      [],
      ['RECETA COMPROMETIDA'],
      ['Código', 'Recurso', 'Unidad', 'Requerido', 'Disponible'],
      ...(detalle.recetaComprometida.length > 0
        ? detalle.recetaComprometida.map((item): CsvCellValue[] => [
            item.codigo,
            item.nombre,
            item.unidad,
            item.requerido,
            item.disponible,
          ])
        : [['Sin recursos registrados en la receta.']]),
      [],
      ['MOVIMIENTOS REALES'],
      [
        'Fecha (Perú)',
        'Código',
        'Elemento',
        'Operación',
        'Cantidad',
        'Unidad',
        'Stock Resultante',
        'Motivo',
        'Observaciones',
        'Usuario',
      ],
      ...(detalle.movimientos.length > 0
        ? detalle.movimientos.map((mov): CsvCellValue[] => [
            formatDateTime(mov.fecha),
            mov.elementoCodigo,
            mov.elementoNombre,
            mov.tipoOperacion,
            mov.cantidadAfectada,
            mov.unidad,
            mov.stockResultante,
            mov.motivo,
            mov.observaciones ?? '',
            mov.usuarioNombre,
          ])
        : [['No hay movimientos reales asociados a este pedido.']]),
    ]

    const safeCode = pedido.codigo.replace(/[^a-zA-Z0-9_-]+/g, '_')
    downloadCsvFile(`SIGIF314_Pedido_${safeCode}.csv`, rows)
    showSuccess(
      `Se descargó el detalle del pedido ${pedido.codigo} en CSV.`,
      'Exportación completada'
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pedido-detalle-title"
    >
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList className="w-5 h-5 text-finca-green shrink-0" />
            <div className="min-w-0">
              <h2
                id="pedido-detalle-title"
                className="text-lg font-bold text-slate-900 truncate"
              >
                {pedido ? `Pedido ${pedido.codigo}` : 'Detalle del Pedido'}
              </h2>
              {pedido && (
                <p className="text-xs text-slate-500 truncate">
                  {pedido.nombrePedido} — {pedido.destinatario}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-24 bg-slate-100 rounded-xl" />
              <div className="h-40 bg-slate-100 rounded-xl" />
              <div className="h-40 bg-slate-100 rounded-xl" />
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-sm text-rose-800 font-medium">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadDetalle(pedidoId)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          ) : detalle && pedido ? (
            <>
              {/* Resumen general */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Estado
                  </span>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-bold ${
                        ESTADO_PEDIDO_BADGE[pedido.estado]
                      }`}
                    >
                      {ESTADO_PEDIDO_LABEL[pedido.estado]}
                    </span>
                    {pedido.tuvoMerma && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold bg-wine-50 text-wine-900 border-wine-200">
                        Con merma
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Presentación
                  </span>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    {pedido.presentacionNombre}
                  </p>
                  <p className="text-xs text-slate-500">
                    {pedido.marca} · {pedido.variedad}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Volumen y Cantidad
                  </span>
                  <p className="text-sm font-bold text-finca-green mt-1">
                    {formatNumber(pedido.cantidadCajas)} cajas (
                    {formatNumber(pedido.cantidadUnidades)} und)
                  </p>
                  <p className="text-xs text-slate-500">
                    Base líquida: {formatLitros(pedido.litrosBaseRequeridos)}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Trazabilidad
                  </span>
                  <p className="text-xs text-slate-700 font-semibold mt-1 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>{pedido.usuarioNombre}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Creación: {formatDateTime(pedido.fechaCreacion)}</span>
                  </p>
                  {pedido.fechaCierre && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Cierre: {formatDateTime(pedido.fechaCierre)}
                    </p>
                  )}
                </div>

                {pedido.observaciones && (
                  <div className="sm:col-span-2 lg:col-span-4 pt-3 border-t border-slate-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                      Observaciones
                    </span>
                    <p className="text-xs text-slate-700 mt-0.5 whitespace-pre-line">
                      {pedido.observaciones}
                    </p>
                  </div>
                )}
              </div>

              {/* Receta comprometida */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-4 h-4 text-finca-green" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Receta Comprometida
                  </h3>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                          <th className="py-2.5 px-3 font-bold">Código</th>
                          <th className="py-2.5 px-3 font-bold">Recurso</th>
                          <th className="py-2.5 px-3 font-bold text-right">
                            Requerido
                          </th>
                          <th className="py-2.5 px-3 font-bold text-right">
                            Disponible
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detalle.recetaComprometida.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-4 text-center text-xs text-slate-500"
                            >
                              Sin recursos registrados en la receta.
                            </td>
                          </tr>
                        ) : (
                          detalle.recetaComprometida.map((item) => (
                            <tr key={`${item.codigo}-${item.recursoId}`}>
                              <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                                {item.codigo}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-800">
                                {item.nombre}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                {isLiquidUnit(item.unidad)
                                  ? formatLitros(item.requerido)
                                  : `${formatNumber(item.requerido)} ${item.unidad}`}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-600">
                                {isLiquidUnit(item.unidad)
                                  ? formatLitros(item.disponible)
                                  : `${formatNumber(item.disponible)} ${item.unidad}`}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Movimientos reales */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Movimientos Reales (Drenados FIFO y Mermas)
                </h3>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                          <th className="py-2.5 px-3 font-bold">Fecha</th>
                          <th className="py-2.5 px-3 font-bold">Elemento</th>
                          <th className="py-2.5 px-3 font-bold">Operación</th>
                          <th className="py-2.5 px-3 font-bold text-right">
                            Cantidad
                          </th>
                          <th className="py-2.5 px-3 font-bold text-right">
                            Stock Final
                          </th>
                          <th className="py-2.5 px-3 font-bold">Motivo</th>
                          <th className="py-2.5 px-3 font-bold">Usuario</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detalle.movimientos.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-5 text-center text-xs text-slate-500"
                            >
                              {pedido.estado === 'RESERVADO'
                                ? 'El pedido está reservado; los movimientos reales de drenado se registrarán al finalizarlo.'
                                : 'No hay movimientos reales asociados a este pedido.'}
                            </td>
                          </tr>
                        ) : (
                          detalle.movimientos.map((mov) => (
                            <tr key={mov.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                {formatDateTime(mov.fecha)}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-800">
                                  {mov.elementoNombre}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {mov.elementoCodigo}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${getOperacionBadgeClass(
                                    mov.tipoOperacion
                                  )}`}
                                >
                                  {mov.tipoOperacion}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                                {formatNumber(mov.cantidadAfectada)} {mov.unidad}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-600 whitespace-nowrap">
                                {formatNumber(mov.stockResultante)} {mov.unidad}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                <div>{mov.motivo}</div>
                                {mov.observaciones && (
                                  <div className="text-[11px] text-slate-400">
                                    {mov.observaciones}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-500">
                                {mov.usuarioNombre}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0 bg-slate-50/70">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoading || !detalle || !pedido}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-sm font-bold text-slate-700 hover:text-finca-green flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-sm font-bold text-slate-700 transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
