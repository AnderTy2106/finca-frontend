import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { extractApiError } from '../../api/client'
import { pedidosApi } from '../../api/pedidos'
import { useToast } from '../../hooks/useToast'
import type {
  DetalleRecursoDTO,
  MermaInsumoRequest,
  PedidoDetalleDTO,
} from '../../types'
import { formatLitros, formatNumber } from '../../utils/format'
import { isLiquidUnit } from '../../utils/movimientoStyles'

interface FinalizarPedidoModalProps {
  isOpen: boolean
  pedidoId: number | null
  onClose: () => void
  onSuccess: (detalleFinalizado: PedidoDetalleDTO) => void
}

export function FinalizarPedidoModal({
  isOpen,
  pedidoId,
  onClose,
  onSuccess,
}: FinalizarPedidoModalProps) {
  const { showSuccess, showApiError } = useToast()

  const [detalle, setDetalle] = useState<PedidoDetalleDTO | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [mermaLitros, setMermaLitros] = useState('0')
  const [mermasInsumos, setMermasInsumos] = useState<Record<number, string>>({})
  const [observacionesCierre, setObservacionesCierre] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadDetalle = useCallback(
    async (id: number) => {
      setIsLoading(true)
      setLoadError(null)
      try {
        const data = await pedidosApi.getById(id)
        setDetalle(data)

        const initialMermas: Record<number, string> = {}
        for (const recurso of data.recetaComprometida) {
          if (!isLiquidUnit(recurso.unidad)) {
            initialMermas[recurso.recursoId] = '0'
          }
        }
        setMermasInsumos(initialMermas)
      } catch (err) {
        const apiError = extractApiError(err)
        setLoadError(apiError.message)
        showApiError(apiError, 'No se pudo cargar la receta del pedido')
      } finally {
        setIsLoading(false)
      }
    },
    [showApiError]
  )

  useEffect(() => {
    if (!isOpen || pedidoId === null) {
      setDetalle(null)
      setLoadError(null)
      setSubmitError(null)
      setMermaLitros('0')
      setMermasInsumos({})
      setObservacionesCierre('')
      return
    }

    setMermaLitros('0')
    setObservacionesCierre('')
    setSubmitError(null)
    void loadDetalle(pedidoId)
  }, [isOpen, pedidoId, loadDetalle])

  const insumosReceta = useMemo<DetalleRecursoDTO[]>(() => {
    if (!detalle) return []
    return detalle.recetaComprometida.filter((item) => !isLiquidUnit(item.unidad))
  }, [detalle])

  if (!isOpen || pedidoId === null) {
    return null
  }

  const handleMermaInsumoChange = (insumoSecoId: number, value: string) => {
    setMermasInsumos((prev) => ({
      ...prev,
      [insumoSecoId]: value,
    }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!detalle) return

    setSubmitError(null)

    const rawLitros = mermaLitros.trim() === '' ? '0' : mermaLitros.trim()
    const parsedLitros = Number(rawLitros)
    if (!Number.isFinite(parsedLitros) || parsedLitros < 0) {
      setSubmitError('La merma de líquido debe ser un número mayor o igual a 0.')
      return
    }

    const parsedMermasInsumos: MermaInsumoRequest[] = []
    for (const insumo of insumosReceta) {
      const rawQty = (mermasInsumos[insumo.recursoId] ?? '0').trim() || '0'
      const parsedQty = Number(rawQty)
      if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty) || parsedQty < 0) {
        setSubmitError(
          `La merma de "${insumo.nombre}" debe ser un número entero mayor o igual a 0.`
        )
        return
      }
      if (parsedQty > 0) {
        parsedMermasInsumos.push({
          insumoSecoId: insumo.recursoId,
          cantidadPerdida: parsedQty,
        })
      }
    }

    const trimmedObs = observacionesCierre.trim()

    setIsSubmitting(true)
    try {
      const updated = await pedidosApi.finalizar(pedidoId, {
        mermaLitros: parsedLitros,
        ...(parsedMermasInsumos.length > 0
          ? { mermasInsumos: parsedMermasInsumos }
          : {}),
        ...(trimmedObs ? { observacionesCierre: trimmedObs } : {}),
      })
      showSuccess(
        `Pedido ${updated.pedido.codigo} finalizado correctamente.`,
        'Cierre de producción'
      )
      onSuccess(updated)
    } catch (err) {
      const apiError = extractApiError(err)
      setSubmitError(apiError.message)
      showApiError(apiError, 'No se pudo finalizar el pedido')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="finalizar-pedido-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-finca-green" />
            <h2 id="finalizar-pedido-title" className="text-lg font-bold text-slate-900">
              {detalle
                ? `Finalizar Pedido ${detalle.pedido.codigo}`
                : 'Finalizar Pedido'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar modal"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-4 animate-pulse">
            <div className="h-16 bg-slate-100 rounded-xl" />
            <div className="h-36 bg-slate-100 rounded-xl" />
          </div>
        ) : loadError ? (
          <div className="p-5 space-y-4">
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-sm text-rose-800 font-medium">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadDetalle(pedidoId)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Reintentar
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : detalle ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 text-sm">
                  {detalle.pedido.nombrePedido} — {detalle.pedido.destinatario}
                </p>
                <p className="text-slate-500 mt-0.5">
                  {detalle.pedido.presentacionNombre} ·{' '}
                  {formatNumber(detalle.pedido.cantidadCajas)} cajas (
                  {formatNumber(detalle.pedido.cantidadUnidades)} und)
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-finca-green">
                Base líquida: {formatLitros(detalle.pedido.litrosBaseRequeridos)}
              </span>
            </div>

            <div className="bg-finca-purpleLight/40 border border-finca-purple/40 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-700">
              <Info className="w-4 h-4 text-finca-green shrink-0 mt-0.5" />
              <span>
                Al finalizar se ejecutará el drenado FIFO de tanques y el consumo real de
                insumos. Si hubo pérdidas durante el envasado, registre las mermas en 0 o
                mayores según corresponda.
              </span>
            </div>

            <div>
              <label
                htmlFor="cierre-merma-litros"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Merma adicional de líquido (Litros)
              </label>
              <input
                id="cierre-merma-litros"
                type="number"
                min="0"
                step="any"
                disabled={isSubmitting}
                value={mermaLitros}
                onChange={(e) => setMermaLitros(e.target.value)}
                className="w-full bg-white border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-3 py-2.5 text-sm outline-none"
              />
            </div>

            {insumosReceta.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Mermas opcionales por insumo de la receta (unidades)
                </span>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {insumosReceta.map((insumo) => (
                    <div
                      key={insumo.recursoId}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {insumo.nombre}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          SKU: <span className="font-mono">{insumo.codigo}</span> ·
                          Comprometido:{' '}
                          <strong className="text-slate-700">
                            {formatNumber(insumo.requerido)} {insumo.unidad}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label
                          htmlFor={`merma-insumo-${insumo.recursoId}`}
                          className="text-xs text-slate-500 font-medium"
                        >
                          Merma:
                        </label>
                        <input
                          id={`merma-insumo-${insumo.recursoId}`}
                          type="number"
                          min={0}
                          step={1}
                          disabled={isSubmitting}
                          value={mermasInsumos[insumo.recursoId] ?? '0'}
                          onChange={(e) =>
                            handleMermaInsumoChange(insumo.recursoId, e.target.value)
                          }
                          className="w-24 bg-white border border-slate-300 focus:border-finca-green rounded-xl px-2.5 py-1.5 text-sm text-right font-semibold outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="cierre-observaciones"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Observaciones de cierre (opcional)
              </label>
              <textarea
                id="cierre-observaciones"
                rows={2}
                disabled={isSubmitting}
                value={observacionesCierre}
                onChange={(e) => setObservacionesCierre(e.target.value)}
                placeholder="Ej. Lote envasado sin novedades / rotura menor en línea..."
                className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm text-slate-800 outline-none resize-none"
              />
            </div>

            {submitError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-700 font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Finalizando...' : 'Confirmar Cierre'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  )
}
