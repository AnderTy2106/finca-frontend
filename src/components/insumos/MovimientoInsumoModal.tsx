import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, X } from 'lucide-react'
import { extractApiError } from '../../api/client'
import { insumosApi } from '../../api/insumos'
import { useOffline } from '../../hooks/useOffline'
import { useToast } from '../../hooks/useToast'
import { isOfflineOrNetworkError } from '../../offline/syncQueue'
import type {
  InsumoSecoDTO,
  MovimientoInsumoRequest,
  OperacionInsumo,
} from '../../types'
import { formatNumber, formatUtcLocalDateTime } from '../../utils/format'

interface MovimientoInsumoModalProps {
  isOpen: boolean
  insumos: InsumoSecoDTO[]
  initialInsumoId: number | null
  lockInsumoSelection: boolean
  onClose: () => void
  onSuccess: (updatedInsumo: InsumoSecoDTO) => void
}

const OPERACIONES: Array<{
  value: OperacionInsumo
  label: string
  activeClass: string
  defaultMotivo: string
}> = [
  {
    value: 'ENTRADA',
    label: 'Entrada',
    activeClass: 'bg-emerald-50 border-emerald-500 text-emerald-800',
    defaultMotivo: 'Compra / Recepción',
  },
  {
    value: 'SALIDA',
    label: 'Salida',
    activeClass: 'bg-rose-50 border-rose-500 text-rose-800',
    defaultMotivo: 'Uso en Producción',
  },
  {
    value: 'AJUSTE',
    label: 'Ajuste',
    activeClass: 'bg-amber-50 border-amber-500 text-amber-800',
    defaultMotivo: 'Auditoría Física',
  },
  {
    value: 'MERMA',
    label: 'Merma',
    activeClass: 'bg-wine-50 border-wine-600 text-wine-900',
    defaultMotivo: 'Merma / Rotura',
  },
]

const MOTIVOS_INSUMO = [
  'Compra / Recepción',
  'Uso en Producción',
  'Merma / Rotura',
  'Auditoría Física',
  'Ajuste de Inventario',
  'Otro',
] as const

export function MovimientoInsumoModal({
  isOpen,
  insumos,
  initialInsumoId,
  lockInsumoSelection,
  onClose,
  onSuccess,
}: MovimientoInsumoModalProps) {
  const { showSuccess, showApiError } = useToast()
  const { isOnline, enqueueOperation } = useOffline()

  const [insumoSecoId, setInsumoSecoId] = useState<number>(0)
  const [tipoOperacion, setTipoOperacion] = useState<OperacionInsumo>('ENTRADA')
  const [cantidad, setCantidad] = useState('')
  const [motivoSelect, setMotivoSelect] = useState<string>('Compra / Recepción')
  const [motivoOtro, setMotivoOtro] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return

    const defaultId =
      initialInsumoId && insumos.some((item) => item.id === initialInsumoId)
        ? initialInsumoId
        : (insumos[0]?.id ?? 0)

    setInsumoSecoId(defaultId)
    setTipoOperacion('ENTRADA')
    setCantidad('')
    setMotivoSelect('Compra / Recepción')
    setMotivoOtro('')
    setObservaciones('')
    setErrorMessage(null)
  }, [isOpen, initialInsumoId, insumos])

  const selectedInsumo = useMemo(
    () => insumos.find((item) => item.id === insumoSecoId) ?? null,
    [insumos, insumoSecoId]
  )

  if (!isOpen) {
    return null
  }

  const handleOperationChange = (op: OperacionInsumo) => {
    setTipoOperacion(op)
    setErrorMessage(null)
    const config = OPERACIONES.find((item) => item.value === op)
    if (config && motivoSelect !== 'Otro') {
      setMotivoSelect(config.defaultMotivo)
    }
  }

  const quantityLabel = (() => {
    switch (tipoOperacion) {
      case 'ENTRADA':
        return 'Cantidad a ingresar (unidades)'
      case 'SALIDA':
        return 'Cantidad a retirar (unidades)'
      case 'MERMA':
        return 'Cantidad de merma (unidades)'
      case 'AJUSTE':
        return 'Nuevo conteo físico total (unidades exactas)'
    }
  })()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    if (!insumoSecoId) {
      setErrorMessage('Seleccione un insumo válido.')
      return
    }

    const trimmedQty = cantidad.trim()
    if (!trimmedQty) {
      setErrorMessage('Ingrese una cantidad entera válida.')
      return
    }

    const parsedQty = Number(trimmedQty)
    if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty)) {
      setErrorMessage('La cantidad debe ser un número entero (sin decimales).')
      return
    }

    if (tipoOperacion === 'AJUSTE') {
      if (parsedQty < 0) {
        setErrorMessage('El nuevo conteo físico total no puede ser negativo.')
        return
      }
    } else if (parsedQty <= 0) {
      setErrorMessage('La cantidad debe ser un entero mayor a 0.')
      return
    }

    const finalMotivo =
      motivoSelect === 'Otro' ? motivoOtro.trim() : motivoSelect.trim()

    if (!finalMotivo) {
      setErrorMessage('Especifique el motivo del movimiento.')
      return
    }

    const trimmedObs = observaciones.trim()
    const clientUuid = crypto.randomUUID()
    const basePayload: MovimientoInsumoRequest = {
      insumoSecoId,
      tipoOperacion,
      cantidad: parsedQty,
      motivo: finalMotivo,
      ...(trimmedObs ? { observaciones: trimmedObs } : {}),
      clientUuid,
    }
    const queueLabel = `Insumo ${selectedInsumo?.nombre ?? insumoSecoId}: ${tipoOperacion} (${parsedQty} und)`

    setIsSubmitting(true)
    try {
      if (!isOnline) {
        await enqueueOperation('MOVIMIENTO_INSUMO', queueLabel, {
          ...basePayload,
          fechaCliente: formatUtcLocalDateTime(),
        })
        showSuccess(
          'Sin conexión. El movimiento se guardó en IndexedDB para sincronizarse al recuperar internet.',
          'Guardado localmente'
        )
        onClose()
        return
      }

      const updated = await insumosApi.registrarMovimiento(basePayload)
      showSuccess(
        `Movimiento (${tipoOperacion}) registrado en ${updated.nombre}.`,
        'Insumo actualizado'
      )
      onSuccess(updated)
    } catch (err) {
      const apiError = extractApiError(err)
      if (isOfflineOrNetworkError(apiError.status)) {
        await enqueueOperation('MOVIMIENTO_INSUMO', queueLabel, {
          ...basePayload,
          fechaCliente: formatUtcLocalDateTime(),
        })
        showSuccess(
          'Sin conexión con el servidor. El movimiento se guardó en IndexedDB para sincronizarse luego.',
          'Guardado localmente'
        )
        onClose()
        return
      }
      setErrorMessage(apiError.message)
      showApiError(apiError, 'No se pudo registrar el movimiento')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movimiento-insumo-title"
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 id="movimiento-insumo-title" className="text-lg font-bold text-slate-900">
            Registrar Movimiento de Insumo
          </h2>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label
              htmlFor="mov-insumo-select"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Insumo a registrar
            </label>
            <select
              id="mov-insumo-select"
              value={insumoSecoId}
              onChange={(e) => setInsumoSecoId(Number(e.target.value))}
              disabled={lockInsumoSelection || isSubmitting}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {insumos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre} ({item.sku})
                </option>
              ))}
            </select>

            {selectedInsumo && (
              <div className="text-xs text-slate-500 mt-1.5 font-medium flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  Físico:{' '}
                  <strong className="text-slate-700">
                    {formatNumber(selectedInsumo.stockActual)}
                  </strong>
                </span>
                <span>
                  Reservado:{' '}
                  <strong className="text-amber-700">
                    {formatNumber(selectedInsumo.stockReservado)}
                  </strong>
                </span>
                <span>
                  Disponible:{' '}
                  <strong className="text-finca-green">
                    {formatNumber(selectedInsumo.stockDisponible)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Tipo de Operación
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {OPERACIONES.map((op) => {
                const isActive = tipoOperacion === op.value
                return (
                  <button
                    key={op.value}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleOperationChange(op.value)}
                    className={`py-2 px-2 text-xs font-bold rounded-lg border transition cursor-pointer ${
                      isActive
                        ? op.activeClass
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {op.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="mov-insumo-cantidad"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              {quantityLabel}
            </label>
            <input
              id="mov-insumo-cantidad"
              type="number"
              min={tipoOperacion === 'AJUSTE' ? 0 : 1}
              step={1}
              required
              disabled={isSubmitting}
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder={tipoOperacion === 'AJUSTE' ? 'Ej. 0 o 1200' : 'Ej. 250'}
              className="w-full bg-white border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="mov-insumo-motivo"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Motivo
            </label>
            <select
              id="mov-insumo-motivo"
              value={motivoSelect}
              disabled={isSubmitting}
              onChange={(e) => setMotivoSelect(e.target.value)}
              className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {MOTIVOS_INSUMO.map((motivo) => (
                <option key={motivo} value={motivo}>
                  {motivo}
                </option>
              ))}
            </select>

            {motivoSelect === 'Otro' && (
              <input
                type="text"
                required
                disabled={isSubmitting}
                value={motivoOtro}
                onChange={(e) => setMotivoOtro(e.target.value)}
                placeholder="Especifique el motivo..."
                className="mt-2 w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm outline-none"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="mov-insumo-observaciones"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Observaciones (opcional)
            </label>
            <textarea
              id="mov-insumo-observaciones"
              rows={2}
              disabled={isSubmitting}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Observaciones adicionales..."
              className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2 text-sm text-slate-800 outline-none resize-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-700 font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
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
              {isSubmitting ? 'Registrando...' : 'Confirmar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
