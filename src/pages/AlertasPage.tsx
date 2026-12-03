import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  RefreshCw,
  Save,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { insumosApi } from '../api/insumos'
import {
  CATEGORIA_LABEL_MAP,
  CATEGORIAS_INSUMO,
  ESTADO_INSUMO_BADGE,
  calcularFaltanteParaSuperarUmbral,
} from '../components/insumos/insumoConstants'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import type { CategoriaInsumo, InsumoSecoDTO } from '../types'
import { formatNumber } from '../utils/format'

type CategoriaFilter = 'TODAS' | CategoriaInsumo

export function AlertasPage() {
  const navigate = useNavigate()
  const { isAdmin, user } = useAuth()
  const { showSuccess, showError, showApiError } = useToast()

  const [alertas, setAlertas] = useState<InsumoSecoDTO[]>([])
  const [insumos, setInsumos] = useState<InsumoSecoDTO[]>([])
  const [categoryFilter, setCategoryFilter] = useState<CategoriaFilter>('TODAS')
  const [draftThresholds, setDraftThresholds] = useState<Record<number, string>>({})
  const [savingId, setSavingId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const syncDrafts = (items: InsumoSecoDTO[]) => {
    const nextDrafts: Record<number, string> = {}
    for (const item of items) {
      nextDrafts[item.id] = String(item.stockMinimo)
    }
    setDraftThresholds(nextDrafts)
  }

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const [alertasRes, insumosRes] = await Promise.all([
        insumosApi.getAlertas(),
        insumosApi.getAll(),
      ])
      setAlertas(alertasRes)
      setInsumos(insumosRes)
      syncDrafts(insumosRes)
    } catch (err) {
      const apiError = extractApiError(err)
      setErrorMessage(apiError.message)
      showApiError(apiError, 'Error al cargar alertas y umbrales')
    } finally {
      setIsLoading(false)
    }
  }, [showApiError])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredInsumos = useMemo(() => {
    if (categoryFilter === 'TODAS') {
      return insumos
    }
    return insumos.filter((item) => item.categoria === categoryFilter)
  }, [insumos, categoryFilter])

  const handleThresholdChange = (id: number, value: string) => {
    setDraftThresholds((prev) => ({
      ...prev,
      [id]: value,
    }))
  }

  const handleSaveThreshold = async (insumo: InsumoSecoDTO) => {
    if (!isAdmin) return

    const rawValue = (draftThresholds[insumo.id] ?? '').trim()
    if (!rawValue) {
      showError('Ingrese un umbral mínimo válido.', 'Valor requerido')
      return
    }

    const parsedMin = Number(rawValue)
    if (!Number.isFinite(parsedMin) || !Number.isInteger(parsedMin) || parsedMin < 0) {
      showError(
        'El umbral mínimo debe ser un número entero mayor o igual a 0.',
        'Valor inválido'
      )
      return
    }

    setSavingId(insumo.id)
    try {
      const updated = await insumosApi.actualizarUmbral(insumo.id, {
        stockMinimo: parsedMin,
      })

      setInsumos((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setDraftThresholds((prev) => ({
        ...prev,
        [updated.id]: String(updated.stockMinimo),
      }))

      const updatedAlertas = await insumosApi.getAlertas()
      setAlertas(updatedAlertas)

      showSuccess(
        `Umbral mínimo de ${updated.nombre} actualizado a ${formatNumber(updated.stockMinimo)} unid.`,
        'Umbral actualizado'
      )
    } catch (err) {
      const apiError = extractApiError(err)
      showApiError(apiError, 'No se pudo actualizar el umbral mínimo')
    } finally {
      setSavingId(null)
    }
  }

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
            Alertas y Umbrales Mínimos
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitoreo de insumos críticos y configuración de stock mínimo de seguridad
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={isLoading}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Error global */}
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
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Sección superior destacada: Alertas Críticas Activas */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <span>Alertas Críticas Activas</span>
          </h2>
          {!isLoading && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                alertas.length > 0
                  ? 'bg-rose-100 text-rose-800 border-rose-200'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}
            >
              {alertas.length} {alertas.length === 1 ? 'crítico' : 'críticos'}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse space-y-3">
            <div className="h-14 bg-slate-100 rounded-xl" />
            <div className="h-14 bg-slate-100 rounded-xl" />
          </div>
        ) : alertas.length === 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-bold text-emerald-900 text-sm">
              Todos los insumos se encuentran por encima de su umbral mínimo de seguridad.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alertas.map((item) => {
              const faltante = calcularFaltanteParaSuperarUmbral(item)
              return (
                <div
                  key={item.id}
                  className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 shadow-xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-rose-950 text-sm">
                        {item.nombre}
                      </h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/80 text-rose-800 border border-rose-200">
                        {CATEGORIA_LABEL_MAP[item.categoria] ?? item.categoria}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-rose-700/90">
                      {item.sku}
                    </p>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-rose-900 pt-0.5">
                      <span>
                        Stock actual:{' '}
                        <strong>{formatNumber(item.stockActual)} unid.</strong>
                      </span>
                      <span>
                        Umbral mínimo:{' '}
                        <strong>{formatNumber(item.stockMinimo)} unid.</strong>
                      </span>
                    </div>

                    <p className="text-xs font-bold text-rose-800 bg-rose-100/80 border border-rose-200/80 rounded-lg px-2.5 py-1.5 inline-block">
                      {faltante > 0
                        ? `Faltan ${formatNumber(faltante)} unid. para superar el umbral mínimo.`
                        : 'En revisión de umbral mínimo.'}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Configuración de umbrales mínimos */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Configuración de Umbrales Mínimos
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define el stock mínimo requerido para activar alertas de reposición
            </p>
          </div>

          {/* Filtro por categoría */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('TODAS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                categoryFilter === 'TODAS'
                  ? 'bg-finca-green text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todas
            </button>
            {CATEGORIAS_INSUMO.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategoryFilter(cat.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  categoryFilter === cat.value
                    ? 'bg-finca-green text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Aviso estricto de solo lectura para OPERADOR y CONSULTOR */}
        {!isAdmin && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900"
          >
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Solo lectura ({user?.rol ?? 'Sin rol'}):</span>{' '}
              únicamente el rol <strong>ADMINISTRADOR</strong> tiene permiso para
              editar los umbrales mínimos. Los controles de edición están deshabilitados.
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-14 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : filteredInsumos.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No hay insumos registrados para la categoría seleccionada.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 px-4 font-bold uppercase">Insumo</th>
                  <th className="py-3 px-4 font-bold uppercase">Categoría</th>
                  <th className="py-3 px-4 font-bold uppercase text-right">
                    Stock Físico
                  </th>
                  <th className="py-3 px-4 font-bold uppercase text-right">
                    Disponible
                  </th>
                  <th className="py-3 px-4 font-bold uppercase text-center">
                    Estado
                  </th>
                  <th className="py-3 px-4 font-bold uppercase text-right">
                    Umbral Mínimo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInsumos.map((item) => {
                  const draftValue = draftThresholds[item.id] ?? String(item.stockMinimo)
                  const isDirty = draftValue.trim() !== String(item.stockMinimo)
                  const isSaving = savingId === item.id
                  const isCritical = item.critico || item.estado === 'CRITICO'
                  const badgeClass =
                    ESTADO_INSUMO_BADGE[item.estado] ??
                    'bg-slate-100 text-slate-700 border-slate-200'

                  return (
                    <tr
                      key={item.id}
                      className={`transition ${
                        isCritical
                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{item.nombre}</div>
                        <div className="font-mono text-xs text-slate-400">
                          {item.sku}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-600">
                        {CATEGORIA_LABEL_MAP[item.categoria] ?? item.categoria}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold ${
                          isCritical ? 'text-rose-700' : 'text-slate-800'
                        }`}
                      >
                        {formatNumber(item.stockActual)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-finca-green">
                        {formatNumber(item.stockDisponible)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wide ${badgeClass}`}
                        >
                          {item.estado}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            disabled={!isAdmin || isSaving}
                            value={draftValue}
                            onChange={(e) =>
                              handleThresholdChange(item.id, e.target.value)
                            }
                            aria-label={`Umbral mínimo para ${item.nombre}`}
                            title={
                              isAdmin
                                ? 'Ingrese el umbral mínimo (entero >= 0)'
                                : 'Solo el ADMINISTRADOR puede editar umbrales'
                            }
                            className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-center outline-none focus:border-finca-green transition bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                          />
                          <button
                            type="button"
                            disabled={!isAdmin || !isDirty || isSaving}
                            onClick={() => void handleSaveThreshold(item)}
                            title={
                              !isAdmin
                                ? 'Solo el ADMINISTRADOR puede guardar cambios de umbral'
                                : isDirty
                                  ? 'Guardar nuevo umbral mínimo'
                                  : 'Sin cambios por guardar'
                            }
                            className="px-3 py-1.5 rounded-lg bg-finca-green hover:bg-finca-greenHover text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
