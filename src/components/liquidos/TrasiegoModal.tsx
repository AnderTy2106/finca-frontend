import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRightLeft, Info, X } from 'lucide-react'
import { extractApiError } from '../../api/client'
import { tanquesApi } from '../../api/tanques'
import { useOffline } from '../../hooks/useOffline'
import { useToast } from '../../hooks/useToast'
import { isOfflineOrNetworkError } from '../../offline/syncQueue'
import type { TanqueDTO, TrasiegoTanqueRequest } from '../../types'
import { formatLitros, formatUtcLocalDateTime } from '../../utils/format'

interface TrasiegoModalProps {
  isOpen: boolean
  tanques: TanqueDTO[]
  initialOrigenId: number | null
  onClose: () => void
  onSuccess: (updatedTanques: TanqueDTO[]) => void
}

export function TrasiegoModal({
  isOpen,
  tanques,
  initialOrigenId,
  onClose,
  onSuccess,
}: TrasiegoModalProps) {
  const { showSuccess, showApiError } = useToast()
  const { isOnline, enqueueOperation } = useOffline()

  const [origenId, setOrigenId] = useState<number>(0)
  const [destinoId, setDestinoId] = useState<number>(0)
  const [cantidadLitros, setCantidadLitros] = useState('')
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

    const preferredOrigin =
      (initialOrigenId && sortedTanques.find((t) => t.id === initialOrigenId)) ||
      sortedTanques.find((t) => t.volumenActualLitros > 0) ||
      sortedTanques[0]

    const nextOrigenId = preferredOrigin?.id ?? 0
    setOrigenId(nextOrigenId)

    const compatible = preferredOrigin
      ? sortedTanques.filter(
          (t) =>
            t.id !== preferredOrigin.id &&
            t.productoLiquidoId === preferredOrigin.productoLiquidoId
        )
      : []

    setDestinoId(compatible[0]?.id ?? 0)
    setCantidadLitros('')
    setObservaciones('')
    setErrorMessage(null)
  }, [isOpen, initialOrigenId, sortedTanques])

  const origenTanque = useMemo(
    () => sortedTanques.find((t) => t.id === origenId) ?? null,
    [sortedTanques, origenId]
  )

  const compatibleDestinos = useMemo(() => {
    if (!origenTanque) return []
    return sortedTanques.filter(
      (t) =>
        t.id !== origenTanque.id &&
        t.productoLiquidoId === origenTanque.productoLiquidoId
    )
  }, [sortedTanques, origenTanque])

  const destinoTanque = useMemo(
    () => compatibleDestinos.find((t) => t.id === destinoId) ?? null,
    [compatibleDestinos, destinoId]
  )

  const handleOrigenChange = (nextId: number) => {
    setOrigenId(nextId)
    setErrorMessage(null)
    const nextOrigen = sortedTanques.find((t) => t.id === nextId)
    const compatible = nextOrigen
      ? sortedTanques.filter(
          (t) =>
            t.id !== nextOrigen.id &&
            t.productoLiquidoId === nextOrigen.productoLiquidoId
        )
      : []
    setDestinoId(compatible[0]?.id ?? 0)
  }

  if (!isOpen) {
    return null
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    if (!origenId || !destinoId) {
      setErrorMessage('Seleccione tanque de origen y tanque de destino válidos.')
      return
    }

    if (origenId === destinoId) {
      setErrorMessage('El tanque de origen y destino deben ser distintos.')
      return
    }

    const parsedQty = Number(cantidadLitros)
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setErrorMessage('Ingrese una cantidad de litros mayor a 0.')
      return
    }

    const trimmedObs = observaciones.trim()
    const clientUuid = crypto.randomUUID()
    const basePayload: TrasiegoTanqueRequest = {
      tanqueOrigenId: origenId,
      tanqueDestinoId: destinoId,
      cantidadLitros: parsedQty,
      ...(trimmedObs ? { observaciones: trimmedObs } : {}),
      clientUuid,
    }
    const queueLabel = `Trasiego ${origenTanque?.codigo ?? origenId} → ${destinoTanque?.codigo ?? destinoId} (${parsedQty} L)`

    setIsSubmitting(true)
    try {
      if (!isOnline) {
        await enqueueOperation('TRASIEGO_TANQUE', queueLabel, {
          ...basePayload,
          fechaCliente: formatUtcLocalDateTime(),
        })
        showSuccess(
          'Sin conexión. El trasiego se guardó en IndexedDB para sincronizarse al recuperar internet.',
          'Guardado localmente'
        )
        onClose()
        return
      }

      const updatedTanques = await tanquesApi.registrarTrasiego(basePayload)

      showSuccess(
        `Trasiego de ${formatLitros(parsedQty)} completado (${origenTanque?.codigo ?? ''} → ${destinoTanque?.codigo ?? ''}).`,
        'Trasiego registrado'
      )
      onSuccess(updatedTanques)
    } catch (err) {
      const apiError = extractApiError(err)
      if (isOfflineOrNetworkError(apiError.status)) {
        await enqueueOperation('TRASIEGO_TANQUE', queueLabel, {
          ...basePayload,
          fechaCliente: formatUtcLocalDateTime(),
        })
        showSuccess(
          'Sin conexión con el servidor. El trasiego se guardó en IndexedDB para sincronizarse luego.',
          'Guardado localmente'
        )
        onClose()
        return
      }
      setErrorMessage(apiError.message)
      showApiError(apiError, 'Conflicto en trasiego')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trasiego-tanque-title"
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden fade-in max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-finca-green" />
            <h2 id="trasiego-tanque-title" className="text-lg font-bold text-slate-900">
              Trasiego entre Tanques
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 text-finca-green shrink-0 mt-0.5" />
            <span>
              Solo se permite trasiego entre tanques de la misma marca y variedad
              (mismo producto líquido).
            </span>
          </div>

          <div>
            <label
              htmlFor="trasiego-origen"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Tanque de Origen
            </label>
            <select
              id="trasiego-origen"
              value={origenId}
              disabled={isSubmitting}
              onChange={(e) => handleOrigenChange(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {sortedTanques.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.codigo} — {t.marca} ({t.variedad}) · {formatLitros(t.volumenActualLitros)}
                </option>
              ))}
            </select>
            {origenTanque && (
              <p className="text-xs text-slate-500 mt-1 font-medium">
                Volumen actual disponible para trasegar:{' '}
                <span className="font-bold text-slate-800">
                  {formatLitros(origenTanque.volumenActualLitros)}
                </span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="trasiego-destino"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Tanque de Destino (mismo producto)
            </label>
            <select
              id="trasiego-destino"
              value={destinoId}
              disabled={isSubmitting || compatibleDestinos.length === 0}
              onChange={(e) => setDestinoId(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green rounded-xl px-3 py-2.5 text-sm text-slate-900 outline-none"
            >
              {compatibleDestinos.length === 0 ? (
                <option value={0}>
                  No hay otros tanques compatibles para esta variedad
                </option>
              ) : (
                compatibleDestinos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.codigo} — Disp: {formatLitros(t.capacidadDisponibleLitros)} (Actual:{' '}
                    {formatLitros(t.volumenActualLitros)})
                  </option>
                ))
              )}
            </select>
            {destinoTanque && (
              <p className="text-xs text-slate-500 mt-1 font-medium">
                Capacidad libre en destino:{' '}
                <span className="font-bold text-finca-green">
                  {formatLitros(destinoTanque.capacidadDisponibleLitros)}
                </span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="trasiego-cantidad"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Cantidad a Trasegar (Litros)
            </label>
            <input
              id="trasiego-cantidad"
              type="number"
              min="0.01"
              step="any"
              required
              disabled={isSubmitting || compatibleDestinos.length === 0}
              value={cantidadLitros}
              onChange={(e) => setCantidadLitros(e.target.value)}
              placeholder="Ej. 500"
              className="w-full bg-white border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="trasiego-observaciones"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Observaciones (opcional)
            </label>
            <textarea
              id="trasiego-observaciones"
              rows={2}
              disabled={isSubmitting}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Consolidación de lote por FIFO..."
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
              disabled={isSubmitting || compatibleDestinos.length === 0}
              className="px-4 py-2 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Procesando...' : 'Confirmar Trasiego'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
