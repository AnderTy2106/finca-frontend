import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, X } from 'lucide-react'
import { extractApiError } from '../../api/client'
import { tanquesApi } from '../../api/tanques'
import { useOffline } from '../../hooks/useOffline'
import { useToast } from '../../hooks/useToast'
import { isOfflineOrNetworkError } from '../../offline/syncQueue'
import type {
  MovimientoTanqueRequest,
  OperacionTanque,
  TanqueDTO,
} from '../../types'
import { formatLitros, formatUtcLocalDateTime } from '../../utils/format'

interface MovimientoTanqueModalProps {
  isOpen: boolean
  tanques: TanqueDTO[]
  initialTanqueId: number | null
  lockTanqueSelection: boolean
  onClose: () => void
  onSuccess: (updatedTanque: TanqueDTO) => void
}

const OPERACIONES: Array<{
  value: OperacionTanque
  label: string
  activeClass: string
  defaultMotivo: string
}> = [
  {
    value: 'LLENADO',
    label: 'Llenado',
    activeClass: 'bg-emerald-50 border-emerald-500 text-emerald-800',
    defaultMotivo: 'Producción / Destilación',
  },
  {
    value: 'DRENADO',
    label: 'Drenado',
    activeClass: 'bg-rose-50 border-rose-500 text-rose-800',
    defaultMotivo: 'Producción / Envasado',
  },
  {
    value: 'AJUSTE',
    label: 'Ajuste',
    activeClass: 'bg-amber-50 border-amber-500 text-amber-800',
    defaultMotivo: 'Control de Calidad / Auditoría',
  },
  {
    value: 'MERMA',
    label: 'Merma',
    activeClass: 'bg-wine-50 border-wine-600 text-wine-900',
    defaultMotivo: 'Merma / Evaporación',
  },
]

const MOTIVOS_TANQUE = [
  'Producción / Destilación',
  'Producción / Envasado',
  'Merma / Evaporación',
  'Control de Calidad / Auditoría',
  'Ajuste de Inventario',
  'Otro',
] as const

export function MovimientoTanqueModal({
  isOpen,
  tanques,
  initialTanqueId,
  lockTanqueSelection,
  onClose,
  onSuccess,
}: MovimientoTanqueModalProps) {
  const { showSuccess, showApiError } = useToast()
  const { isOnline, enqueueOperation } = useOffline()

  const [tanqueId, setTanqueId] = useState<number>(0)
  const [tipoOperacion, setTipoOperacion] = useState<OperacionTanque>('LLENADO')
  const [cantidadLitros, setCantidadLitros] = useState('')
  const [motivoSelect, setMotivoSelect] = useState<string>('Producción / Destilación')
  const [motivoOtro, setMotivoOtro] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const sortedTanques = useMemo(
    () =>
      [...tanques].sort((a, b) =>
        a.codigo.localeCompare(b.codigo, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      ),
    [tanques]
  )

  useEffect(() => {
    if (!isOpen) return

    const defaultId =
      initialTanqueId && sortedTanques.some((t) => t.id === initialTanqueId)
        ? initialTanqueId
        : (sortedTanques[0]?.id ?? 0)

    setTanqueId(defaultId)
    setTipoOperacion('LLENADO')
    setCantidadLitros('')
    setMotivoSelect('Producción / Destilación')
    setMotivoOtro('')
    setObservaciones('')
    setErrorMessage(null)
  }, [isOpen, initialTanqueId, sortedTanques])

  const selectedTanque = useMemo(
    () => sortedTanques.find((t) => t.id === tanqueId) ?? null,
    [sortedTanques, tanqueId]
  )

  if (!isOpen) {
    return null
  }

  const handleOperationChange = (op: OperacionTanque) => {
    setTipoOperacion(op)
    setErrorMessage(null)
    const config = OPERACIONES.find((item) => item.value === op)
    if (config && motivoSelect !== 'Otro') {
      setMotivoSelect(config.defaultMotivo)
    }
  }

  const quantityLabel = (() => {
    switch (tipoOperacion) {
      case 'LLENADO':
        return 'Volumen a llenar (Litros)'
      case 'DRENADO':
        return 'Volumen a drenar (Litros)'
      case 'MERMA':
        return 'Volumen de merma (Litros)'
      case 'AJUSTE':
        return 'Nuevo volumen total en litros (conteo exacto)'
    }
  })()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    if (!tanqueId) {
      setErrorMessage('Seleccione un tanque válido.')
      return
    }

    const parsedQty = Number(cantidadLitros)
    if (!Number.isFinite(parsedQty)) {
      setErrorMessage('Ingrese una cantidad de litros válida.')
      return
    }

    if (tipoOperacion === 'AJUSTE' ? parsedQty < 0 : parsedQty <= 0) {
      setErrorMessage(
        tipoOperacion === 'AJUSTE'
          ? 'El volumen de ajuste no puede ser negativo.'
          : 'La cantidad de litros debe ser mayor a 0.'
      )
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
    const basePayload: MovimientoTanqueRequest = {
      tanqueId,
      tipoOperacion,
      cantidadLitros: parsedQty,
      motivo: finalMotivo,
      ...(trimmedObs ? { observaciones: trimmedObs } : {}),
      clientUuid,
    }
    const queueLabel = `Tanque ${selectedTanque?.codigo ?? tanqueId}: ${tipoOperacion} (${parsedQty} L)`

    setIsSubmitting(true)
    try {
      if (!isOnline) {
        await enqueueOperation('MOVIMIENTO_TANQUE', queueLabel, {
          ...basePayload,
          fechaCliente: formatUtcLocalDateTime(),
        })
        showSuccess(
          'Sin conexión. El movimiento del tanque se guardó en IndexedDB para sincronizarse al recuperar internet.',
          'Guardado localmente'
        )
        onClose()
        return
      }

      const updated = await tanquesApi.registrarMovimiento(basePayload)
      showSuccess(
        `Movimiento (${tipoOperacion}) registrado en ${updated.codigo}.`,
        'Tanque actualizado'
      )
      onSuccess(updated)
    } catch (err) {
      const apiError = extractApiError(err)
      if (isOfflineOrNetworkError(apiError.status)) {
        await enqueueOperation('MOVIMIENTO_TANQUE', queueLabel, {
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
      aria-labelledby="movimiento-tanque-title"
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 id="movimiento-tanque-title" className="text-lg font-bold text-slate-900">
            Registrar Movimiento de Tanque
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
              htmlFor="mov-tanque-select"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Tanque a registrar
            </label>
            <select
              id="mov-tanque-select"
              value={tanqueId}
              onChange={(e) => setTanqueId(Number(e.target.value))}
              disabled={lockTanqueSelection || isSubmitting}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {sortedTanques.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.codigo} — {t.marca} ({t.variedad})
                </option>
              ))}
            </select>

            {selectedTanque && (
              <p className="text-xs text-slate-500 mt-1.5 font-medium">
                Actual:{' '}
                <span className="font-bold text-slate-700">
                  {formatLitros(selectedTanque.volumenActualLitros)}
                </span>{' '}
                / Máx:{' '}
                <span className="font-bold text-slate-700">
                  {formatLitros(selectedTanque.capacidadMaxLitros)}
                </span>{' '}
                (Disponible:{' '}
                <span className="font-bold text-finca-green">
                  {formatLitros(selectedTanque.capacidadDisponibleLitros)}
                </span>
                )
              </p>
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
              htmlFor="mov-cantidad-litros"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              {quantityLabel}
            </label>
            <input
              id="mov-cantidad-litros"
              type="number"
              min={tipoOperacion === 'AJUSTE' ? '0' : '0.01'}
              step="any"
              required
              disabled={isSubmitting}
              value={cantidadLitros}
              onChange={(e) => setCantidadLitros(e.target.value)}
              placeholder={tipoOperacion === 'AJUSTE' ? 'Ej. 4500' : 'Ej. 500'}
              className="w-full bg-white border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="mov-motivo"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Motivo
            </label>
            <select
              id="mov-motivo"
              value={motivoSelect}
              disabled={isSubmitting}
              onChange={(e) => setMotivoSelect(e.target.value)}
              className="w-full bg-white border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {MOTIVOS_TANQUE.map((motivo) => (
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
              htmlFor="mov-observaciones"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Observaciones (opcional)
            </label>
            <textarea
              id="mov-observaciones"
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
