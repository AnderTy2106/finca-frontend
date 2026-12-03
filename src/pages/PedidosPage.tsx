import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Eye,
  Minus,
  PackagePlus,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { pedidosApi } from '../api/pedidos'
import { FinalizarPedidoModal } from '../components/pedidos/FinalizarPedidoModal'
import { PedidoDetalleModal } from '../components/pedidos/PedidoDetalleModal'
import {
  ESTADO_PEDIDO_BADGE,
  ESTADO_PEDIDO_LABEL,
  PEDIDO_FILTROS,
  type FiltroEstadoPedido,
} from '../components/pedidos/pedidoConstants'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import type {
  CalculoPedidoDTO,
  DetalleRecursoDTO,
  PedidoResumenDTO,
  PresentacionDTO,
} from '../types'
import { formatDateTime, formatLitros, formatNumber } from '../utils/format'
import { isLiquidUnit } from '../utils/movimientoStyles'

function formatRecursoCantidad(value: number, unidad: string): string {
  if (isLiquidUnit(unidad)) {
    return formatLitros(value)
  }
  return `${formatNumber(value)} ${unidad}`
}

export function PedidosPage() {
  const navigate = useNavigate()
  const { isConsultant } = useAuth()
  const { showSuccess, showError, showApiError } = useToast()

  // Catálogo de presentaciones y calculadora
  const [presentaciones, setPresentaciones] = useState<PresentacionDTO[]>([])
  const [isLoadingPresentaciones, setIsLoadingPresentaciones] = useState(true)
  const [selectedPresentacionId, setSelectedPresentacionId] = useState<number>(0)
  const [cantidadUnidades, setCantidadUnidades] = useState<string>('')
  const [isCalculating, setIsCalculating] = useState(false)
  const [calcError, setCalcError] = useState<string | null>(null)
  const [calculo, setCalculo] = useState<CalculoPedidoDTO | null>(null)

  // Reserva de pedido
  const [nombrePedido, setNombrePedido] = useState('')
  const [destinatario, setDestinatario] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [isReserving, setIsReserving] = useState(false)
  const [reserveError, setReserveError] = useState<string | null>(null)

  // Listado de pedidos
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstadoPedido>('TODOS')
  const [pedidos, setPedidos] = useState<PedidoResumenDTO[]>([])
  const [isLoadingPedidos, setIsLoadingPedidos] = useState(true)
  const [pedidosError, setPedidosError] = useState<string | null>(null)

  // Modales y confirmación
  const [detallePedidoId, setDetallePedidoId] = useState<number | null>(null)
  const [finalizarPedidoId, setFinalizarPedidoId] = useState<number | null>(null)
  const [cancelTarget, setCancelTarget] = useState<PedidoResumenDTO | null>(null)
  const [isCanceling, setIsCanceling] = useState(false)

  const selectedPresentacion = useMemo(
    () => presentaciones.find((p) => p.id === selectedPresentacionId) ?? null,
    [presentaciones, selectedPresentacionId]
  )

  const loadPresentaciones = useCallback(async () => {
    setIsLoadingPresentaciones(true)
    try {
      const list = await pedidosApi.getPresentaciones()
      setPresentaciones(list)
      if (list.length > 0) {
        setSelectedPresentacionId((prev) =>
          prev && list.some((p) => p.id === prev) ? prev : list[0].id
        )
        setCantidadUnidades((prev) => prev || String(list[0].unidadesPorCaja))
      }
    } catch (err) {
      const apiError = extractApiError(err)
      showApiError(apiError, 'Error al cargar las presentaciones')
    } finally {
      setIsLoadingPresentaciones(false)
    }
  }, [showApiError])

  const loadPedidos = useCallback(
    async (estadoFilter: FiltroEstadoPedido) => {
      setIsLoadingPedidos(true)
      setPedidosError(null)
      try {
        const estadoParam = estadoFilter === 'TODOS' ? undefined : estadoFilter
        const list = await pedidosApi.getAll(estadoParam)
        setPedidos(list)
      } catch (err) {
        const apiError = extractApiError(err)
        setPedidosError(apiError.message)
        showApiError(apiError, 'Error al cargar los pedidos')
      } finally {
        setIsLoadingPedidos(false)
      }
    },
    [showApiError]
  )

  useEffect(() => {
    void loadPresentaciones()
  }, [loadPresentaciones])

  useEffect(() => {
    void loadPedidos(filtroEstado)
  }, [filtroEstado, loadPedidos])

  const refreshCalculoIfPresent = useCallback(async () => {
    if (!calculo) return
    try {
      const refreshed = await pedidosApi.calcular({
        presentacionId: calculo.presentacionId,
        cantidadUnidades: calculo.cantidadSolicitada,
      })
      setCalculo(refreshed)
    } catch {
      setCalculo(null)
    }
  }, [calculo])

  const handlePresentacionChange = (nextId: number) => {
    setSelectedPresentacionId(nextId)
    const nextPres = presentaciones.find((p) => p.id === nextId)
    if (nextPres) {
      setCantidadUnidades(String(nextPres.unidadesPorCaja))
    }
    setCalculo(null)
    setCalcError(null)
    setReserveError(null)
  }

  const handleCantidadChange = (value: string) => {
    setCantidadUnidades(value)
    setCalculo(null)
    setCalcError(null)
    setReserveError(null)
  }

  const adjustBoxes = (deltaBoxes: number) => {
    if (!selectedPresentacion) return
    const step = selectedPresentacion.unidadesPorCaja
    const current = Number(cantidadUnidades)
    const baseUnits = Number.isFinite(current) && current > 0 ? current : 0
    const nextUnits = Math.max(step, baseUnits + deltaBoxes * step)
    handleCantidadChange(String(nextUnits))
  }

  const parsedUnits = Number(cantidadUnidades)
  const unidadesPorCaja = selectedPresentacion?.unidadesPorCaja ?? 1
  const isValidMultiple =
    Number.isFinite(parsedUnits) &&
    Number.isInteger(parsedUnits) &&
    parsedUnits > 0 &&
    parsedUnits % unidadesPorCaja === 0
  const cajasEquivalentes = isValidMultiple ? parsedUnits / unidadesPorCaja : null

  const runCalculo = useCallback(
    async (presentacionId: number, units: number) => {
      setIsCalculating(true)
      try {
        const result = await pedidosApi.calcular({
          presentacionId,
          cantidadUnidades: units,
        })
        setCalculo(result)
      } catch (err) {
        const apiError = extractApiError(err)
        setCalcError(apiError.message)
        setCalculo(null)
        showApiError(apiError, 'Error al calcular disponibilidad')
      } finally {
        setIsCalculating(false)
      }
    },
    [showApiError]
  )

  const handleCalcular = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCalcError(null)
    setReserveError(null)

    if (!selectedPresentacionId || !selectedPresentacion) {
      setCalcError('Seleccione una presentación.')
      return
    }

    if (!Number.isFinite(parsedUnits) || !Number.isInteger(parsedUnits) || parsedUnits <= 0) {
      setCalcError('Ingrese una cantidad entera mayor a 0.')
      return
    }

    if (parsedUnits % selectedPresentacion.unidadesPorCaja !== 0) {
      setCalcError(
        `La cantidad debe ser múltiplo de ${selectedPresentacion.unidadesPorCaja} unidades por caja.`
      )
      return
    }

    await runCalculo(selectedPresentacionId, parsedUnits)
  }

  const handleAjustarMaximoViable = async () => {
    if (!calculo || calculo.maxUnidadesPosibles <= 0 || isCalculating) return
    const maxUnits = calculo.maxUnidadesPosibles
    setCantidadUnidades(String(maxUnits))
    setCalcError(null)
    setReserveError(null)
    await runCalculo(calculo.presentacionId, maxUnits)
  }

  const handleReservar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isConsultant || !calculo || !calculo.esViable) return

    setReserveError(null)

    const trimmedNombre = nombrePedido.trim()
    const trimmedDestinatario = destinatario.trim()
    const trimmedObs = observaciones.trim()

    if (!trimmedNombre) {
      setReserveError('Ingrese el nombre o referencia del pedido.')
      return
    }
    if (!trimmedDestinatario) {
      setReserveError('Ingrese el destinatario o cliente del pedido.')
      return
    }

    setIsReserving(true)
    try {
      const created = await pedidosApi.crear({
        nombrePedido: trimmedNombre,
        destinatario: trimmedDestinatario,
        presentacionId: calculo.presentacionId,
        cantidadUnidades: calculo.cantidadSolicitada,
        ...(trimmedObs ? { observaciones: trimmedObs } : {}),
        clientUuid: crypto.randomUUID(),
      })

      showSuccess(
        `Pedido ${created.codigo} reservado (${formatNumber(created.cantidadCajas)} cajas).`,
        'Pedido reservado'
      )

      setNombrePedido('')
      setDestinatario('')
      setObservaciones('')
      setCalculo(null)
      setReserveError(null)
      await loadPedidos(filtroEstado)
    } catch (err) {
      const apiError = extractApiError(err)
      setReserveError(apiError.message)
      showApiError(apiError, 'No se pudo reservar el pedido')
    } finally {
      setIsReserving(false)
    }
  }

  const handleFinalizarSuccess = async () => {
    setFinalizarPedidoId(null)
    await Promise.all([loadPedidos(filtroEstado), refreshCalculoIfPresent()])
  }

  const handleConfirmCancelar = async () => {
    if (!cancelTarget || isConsultant) return

    setIsCanceling(true)
    try {
      const canceled = await pedidosApi.cancelar(cancelTarget.id)
      showSuccess(
        `Pedido ${canceled.codigo} cancelado. Stock liberado.`,
        'Pedido cancelado'
      )
      setCancelTarget(null)
      await Promise.all([loadPedidos(filtroEstado), refreshCalculoIfPresent()])
    } catch (err) {
      const apiError = extractApiError(err)
      showError(apiError.message, 'No se pudo cancelar el pedido')
    } finally {
      setIsCanceling(false)
    }
  }

  const recursosCalculo: DetalleRecursoDTO[] = useMemo(() => {
    if (!calculo) return []
    return [calculo.liquido, ...calculo.insumos]
  }, [calculo])

  return (
    <section className="space-y-6 fade-in">
      {/* Cabecera */}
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
            Pedidos de Producción
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Calculadora de múltiplos de caja, reservas de lote y cierre con merma
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPedidos(filtroEstado)}
          disabled={isLoadingPedidos}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${isLoadingPedidos ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Calculadora + Reserva */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario Calculadora */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-2.5 border-b border-slate-100 pb-3">
            <Calculator className="w-5 h-5 text-finca-green shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Calculadora de Producción
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Elige una presentación y cantidad para verificar stock; si es viable, se
                habilitará el formulario de reserva.
              </p>
            </div>
          </div>

          <form onSubmit={handleCalcular} className="space-y-4">
            <div>
              <label
                htmlFor="calc-presentacion"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Presentación ({presentaciones.length})
              </label>
              <select
                id="calc-presentacion"
                value={selectedPresentacionId}
                disabled={isLoadingPresentaciones || isCalculating}
                onChange={(e) => handlePresentacionChange(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
              >
                {presentaciones.length === 0 ? (
                  <option value={0}>Cargando presentaciones...</option>
                ) : (
                  presentaciones.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} — {p.marca} ({p.variedad}) · {p.unidadesPorCaja}{' '}
                      und/caja
                    </option>
                  ))
                )}
              </select>

              {selectedPresentacion && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                    {selectedPresentacion.codigo}
                  </span>
                  <span>
                    {selectedPresentacion.tipoProducto} ·{' '}
                    {formatLitros(selectedPresentacion.capacidadLitros)}/botella
                  </span>
                  <span className="font-bold text-finca-green">
                    1 caja = {selectedPresentacion.unidadesPorCaja} unidades
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="calc-cantidad-unidades"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Cantidad de unidades (múltiplo de {unidadesPorCaja})
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustBoxes(-1)}
                  disabled={!selectedPresentacion || isCalculating}
                  title={`Restar 1 caja (${unidadesPorCaja} und)`}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>1 caja</span>
                </button>

                <input
                  id="calc-cantidad-unidades"
                  type="number"
                  min={unidadesPorCaja}
                  step={unidadesPorCaja}
                  required
                  disabled={!selectedPresentacion || isCalculating}
                  value={cantidadUnidades}
                  onChange={(e) => handleCantidadChange(e.target.value)}
                  className="w-full bg-white border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-3 py-2.5 text-sm font-bold text-center outline-none"
                />

                <button
                  type="button"
                  onClick={() => adjustBoxes(1)}
                  disabled={!selectedPresentacion || isCalculating}
                  title={`Sumar 1 caja (${unidadesPorCaja} und)`}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>1 caja</span>
                </button>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-xs">
                {cajasEquivalentes !== null ? (
                  <span className="text-finca-green font-semibold">
                    Equivale a {formatNumber(cajasEquivalentes)}{' '}
                    {cajasEquivalentes === 1 ? 'caja' : 'cajas'}
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">
                    Debe ser múltiplo exacto de {unidadesPorCaja} unidades
                  </span>
                )}

                {selectedPresentacion && (
                  <button
                    type="button"
                    onClick={() => adjustBoxes(5)}
                    disabled={isCalculating}
                    className="text-[11px] font-bold text-slate-500 hover:text-finca-green transition cursor-pointer"
                  >
                    +5 cajas
                  </button>
                )}
              </div>
            </div>

            {calcError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-700 font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{calcError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedPresentacion || isCalculating}
              className="w-full py-2.5 px-4 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              <Calculator className="w-4 h-4" />
              <span>{isCalculating ? 'Calculando...' : 'Calcular Disponibilidad'}</span>
            </button>
          </form>
        </div>

        {/* Resultado del Cálculo y Formulario de Reserva */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          {!calculo ? (
            <div className="py-10 text-center space-y-2">
              <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">
                Desglose de Receta y Disponibilidad
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Selecciona una presentación y la cantidad de unidades en múltiplos de
                caja, luego presiona <strong>Calcular Disponibilidad</strong> para
                evaluar el líquido e insumos requeridos.
              </p>
            </div>
          ) : (
            <>
              {/* Estado de viabilidad */}
              <div
                className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  calculo.esViable
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {calculo.esViable ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-extrabold ${
                        calculo.esViable ? 'text-emerald-900' : 'text-rose-900'
                      }`}
                    >
                      {calculo.esViable
                        ? 'Stock suficiente — Pedido viable'
                        : 'Stock insuficiente para la cantidad solicitada'}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {calculo.presentacionNombre} ·{' '}
                      <strong>{formatNumber(calculo.cantidadCajas)} cajas</strong> (
                      {formatNumber(calculo.cantidadSolicitada)} und)
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Máximo viable hoy
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {formatNumber(calculo.maxCajasPosibles)} cajas (
                    {formatNumber(calculo.maxUnidadesPosibles)} und)
                  </span>
                  {!calculo.esViable && calculo.maxUnidadesPosibles > 0 && (
                    <button
                      type="button"
                      disabled={isCalculating}
                      onClick={() => void handleAjustarMaximoViable()}
                      className="inline-flex items-center justify-center ml-auto mt-1.5 px-2.5 py-1 rounded-lg border border-finca-green/40 bg-white text-[11px] font-bold text-finca-green hover:bg-finca-green hover:text-white hover:border-finca-green shadow-2xs transition cursor-pointer disabled:opacity-50"
                    >
                      Ajustar al máximo viable
                    </button>
                  )}
                </div>
              </div>

              {/* Tabla de desglose líquido + insumos */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                        <th className="py-2.5 px-3 font-bold">Recurso</th>
                        <th className="py-2.5 px-3 font-bold text-right">Requerido</th>
                        <th className="py-2.5 px-3 font-bold text-right">Disponible</th>
                        <th className="py-2.5 px-3 font-bold text-right">Faltante</th>
                        <th className="py-2.5 px-3 font-bold text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recursosCalculo.map((item) => (
                        <tr
                          key={`${item.codigo}-${item.recursoId}`}
                          className={item.suficiente ? '' : 'bg-rose-50/40'}
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-800">{item.nombre}</div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {item.codigo}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-800 whitespace-nowrap">
                            {formatRecursoCantidad(item.requerido, item.unidad)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 whitespace-nowrap">
                            {formatRecursoCantidad(item.disponible, item.unidad)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${
                              item.faltante > 0 ? 'text-rose-700' : 'text-slate-400'
                            }`}
                          >
                            {item.faltante > 0
                              ? formatRecursoCantidad(item.faltante, item.unidad)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                                item.suficiente
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {item.suficiente ? 'Suficiente' : 'Faltante'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Formulario de reserva */}
              {calculo.esViable &&
                (isConsultant ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 font-medium">
                    En <strong>Modo Consultor</strong> puedes calcular requerimientos,
                    pero la reserva de pedidos está deshabilitada.
                  </div>
                ) : (
                  <form
                    onSubmit={handleReservar}
                    className="pt-4 border-t border-slate-100 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <PackagePlus className="w-4 h-4 text-finca-green" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Reservar Pedido de Producción
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="reserva-nombre"
                          className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                        >
                          Nombre del Pedido
                        </label>
                        <input
                          id="reserva-nombre"
                          type="text"
                          required
                          disabled={isReserving}
                          value={nombrePedido}
                          onChange={(e) => setNombrePedido(e.target.value)}
                          placeholder="Ej. Lote Campaña Diciembre"
                          className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reserva-destinatario"
                          className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                        >
                          Destinatario
                        </label>
                        <input
                          id="reserva-destinatario"
                          type="text"
                          required
                          disabled={isReserving}
                          value={destinatario}
                          onChange={(e) => setDestinatario(e.target.value)}
                          placeholder="Ej. Distribuidora Lima Sur"
                          className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reserva-observaciones"
                        className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                      >
                        Observaciones (opcional)
                      </label>
                      <textarea
                        id="reserva-observaciones"
                        rows={2}
                        disabled={isReserving}
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                        placeholder="Indicaciones para embotellado o despacho..."
                        className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm outline-none resize-none"
                      />
                    </div>

                    {reserveError && (
                      <div
                        role="alert"
                        className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-700 font-medium"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{reserveError}</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isReserving}
                        className="px-5 py-2.5 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
                      >
                        <PackagePlus className="w-4 h-4" />
                        <span>{isReserving ? 'Reservando...' : 'Reservar Pedido'}</span>
                      </button>
                    </div>
                  </form>
                ))}
            </>
          )}
        </div>
      </div>

      {/* Listado de Pedidos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Historial y Pedidos Activos
            </h2>
            <p className="text-xs text-slate-500">
              Haz doble clic en una fila o pulsa &ldquo;Detalle&rdquo; para inspeccionar
              la receta y sus movimientos
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PEDIDO_FILTROS.map((f) => {
              const isActive = filtroEstado === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFiltroEstado(f.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-finca-green text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        {pedidosError && !isLoadingPedidos && (
          <div
            role="alert"
            className="m-4 bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-sm text-rose-800 font-medium">
              <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{pedidosError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadPedidos(filtroEstado)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        {isLoadingPedidos && pedidos.length === 0 ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : pedidos.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-500 font-medium">
            No hay pedidos registrados para el filtro seleccionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold whitespace-nowrap">
                    Código
                  </th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold">
                    Pedido / Destinatario
                  </th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold">Presentación</th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold text-right whitespace-nowrap">
                    Cantidad
                  </th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold text-center whitespace-nowrap">
                    Estado
                  </th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold whitespace-nowrap">
                    Fecha
                  </th>
                  <th className="py-2.5 px-2.5 xl:px-3 font-bold text-right whitespace-nowrap">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pedidos.map((pedido) => (
                  <tr
                    key={pedido.id}
                    onDoubleClick={() => setDetallePedidoId(pedido.id)}
                    title="Doble clic para ver detalle completo"
                    className="hover:bg-slate-50/90 transition cursor-pointer select-none"
                  >
                    <td className="py-2.5 px-2.5 xl:px-3 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap select-text">
                      {pedido.codigo}
                    </td>
                    <td className="py-2.5 px-2.5 xl:px-3 min-w-[140px]">
                      <div className="font-bold text-slate-900 leading-tight">
                        {pedido.nombrePedido}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        {pedido.destinatario}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 xl:px-3 min-w-[140px]">
                      <div className="font-semibold text-slate-800 leading-tight">
                        {pedido.presentacionNombre}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        {pedido.marca} · {pedido.variedad}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 xl:px-3 text-right whitespace-nowrap">
                      <div className="font-bold text-slate-900 leading-tight">
                        {formatNumber(pedido.cantidadCajas)} cajas
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        {formatNumber(pedido.cantidadUnidades)} und ·{' '}
                        {formatLitros(pedido.litrosBaseRequeridos)}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 xl:px-3 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center gap-0.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${
                            ESTADO_PEDIDO_BADGE[pedido.estado]
                          }`}
                        >
                          {ESTADO_PEDIDO_LABEL[pedido.estado]}
                        </span>
                        {pedido.tuvoMerma && (
                          <span className="text-[10px] font-bold text-wine-900">
                            Con merma
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 xl:px-3 text-[11px] text-slate-600 whitespace-nowrap">
                      <div>{formatDateTime(pedido.fechaCreacion)}</div>
                      {pedido.fechaCierre && (
                        <div className="text-[10px] text-slate-400">
                          Cierre: {formatDateTime(pedido.fechaCierre)}
                        </div>
                      )}
                    </td>
                    <td
                      className="py-2.5 px-2.5 xl:px-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetallePedidoId(pedido.id)}
                          title="Ver detalle completo del pedido"
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detalle</span>
                        </button>

                        {pedido.estado === 'RESERVADO' && !isConsultant && (
                          <>
                            <button
                              type="button"
                              onClick={() => setFinalizarPedidoId(pedido.id)}
                              title="Finalizar pedido y registrar merma"
                              className="px-2 py-1 rounded-lg bg-finca-green hover:bg-finca-greenHover text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Finalizar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setCancelTarget(pedido)}
                              title="Cancelar pedido"
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancelar</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalle */}
      <PedidoDetalleModal
        isOpen={detallePedidoId !== null}
        pedidoId={detallePedidoId}
        onClose={() => setDetallePedidoId(null)}
      />

      {/* Modal Finalizar Pedido */}
      <FinalizarPedidoModal
        isOpen={finalizarPedidoId !== null}
        pedidoId={finalizarPedidoId}
        onClose={() => setFinalizarPedidoId(null)}
        onSuccess={() => void handleFinalizarSuccess()}
      />

      {/* Modal Confirmación Cancelar Pedido */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancelar-pedido-title"
        >
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4 fade-in">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="cancelar-pedido-title"
                  className="text-base font-bold text-slate-900"
                >
                  Cancelar Pedido {cancelTarget.codigo}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  ¿Confirmas cancelar <strong>{cancelTarget.nombrePedido}</strong> para{' '}
                  <strong>{cancelTarget.destinatario}</strong>? Se liberará el líquido e
                  insumos reservados para este pedido.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                disabled={isCanceling}
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={isCanceling}
                onClick={() => void handleConfirmCancelar()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {isCanceling ? 'Cancelando...' : 'Sí, cancelar pedido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
