import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertOctagon,
  ArrowLeft,
  Boxes,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { insumosApi } from '../api/insumos'
import {
  CATEGORIAS_INSUMO,
  ESTADO_INSUMO_BADGE,
} from '../components/insumos/insumoConstants'
import { MovimientoInsumoModal } from '../components/insumos/MovimientoInsumoModal'
import { OfflineCacheBanner } from '../components/ui/OfflineCacheBanner'
import { useAuth } from '../hooks/useAuth'
import { useOffline } from '../hooks/useOffline'
import { useToast } from '../hooks/useToast'
import { isOfflineOrNetworkError } from '../offline/syncQueue'
import type { CategoriaInsumo, InsumoSecoDTO } from '../types'
import { formatNumber } from '../utils/format'
import { getCachedInsumos } from '../utils/storage'

export function InsumosPage() {
  const navigate = useNavigate()
  const { isConsultant } = useAuth()
  const { isOnline, lastSyncedAt } = useOffline()
  const { showApiError } = useToast()

  const [activeTab, setActiveTab] = useState<CategoriaInsumo>('ENVASES')
  const [searchTerm, setSearchTerm] = useState('')
  const [insumos, setInsumos] = useState<InsumoSecoDTO[]>([])
  const [allInsumos, setAllInsumos] = useState<InsumoSecoDTO[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isOpeningGeneralModal, setIsOpeningGeneralModal] = useState(false)
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const hasFetchedFullRef = useRef(false)

  const [modalState, setModalState] = useState<{
    isOpen: boolean
    insumoId: number | null
    locked: boolean
    options: InsumoSecoDTO[]
  }>({
    isOpen: false,
    insumoId: null,
    locked: false,
    options: [],
  })

  const applyCachedInsumos = useCallback((categoria: CategoriaInsumo) => {
    const cached = getCachedInsumos()
    if (cached.length > 0) {
      setAllInsumos(cached)
    }
    setInsumos(cached.filter((item) => item.categoria === categoria))
    setIsUsingOfflineCache(true)
    setErrorMessage(null)
  }, [])

  const loadCategoryInsumos = useCallback(
    async (categoria: CategoriaInsumo, forceFullRefresh = false) => {
      setIsLoading(true)
      setErrorMessage(null)

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        hasFetchedFullRef.current = false
        applyCachedInsumos(categoria)
        setIsLoading(false)
        return
      }

      try {
        const shouldFetchFull = forceFullRefresh || !hasFetchedFullRef.current
        const [categoryResponse, fullResponse] = await Promise.all([
          insumosApi.getAll(categoria),
          shouldFetchFull ? insumosApi.getAll().catch(() => null) : Promise.resolve(null),
        ])
        setInsumos(categoryResponse)
        if (fullResponse) {
          setAllInsumos(fullResponse)
          hasFetchedFullRef.current = true
        }
        setIsUsingOfflineCache(false)
      } catch (err) {
        const apiError = extractApiError(err)
        if (isOfflineOrNetworkError(apiError.status)) {
          hasFetchedFullRef.current = false
          applyCachedInsumos(categoria)
        } else {
          setErrorMessage(apiError.message)
          showApiError(apiError, 'Error al cargar los insumos secos')
        }
      } finally {
        setIsLoading(false)
      }
    },
    [applyCachedInsumos, showApiError]
  )

  useEffect(() => {
    if (!isOnline) {
      hasFetchedFullRef.current = false
    }
    void loadCategoryInsumos(activeTab, isOnline && lastSyncedAt !== null)
  }, [activeTab, isOnline, lastSyncedAt, loadCategoryInsumos])

  const filteredInsumos = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    if (!query) return insumos

    return insumos.filter(
      (item) =>
        item.nombre.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query)
    )
  }, [insumos, searchTerm])

  const handleTabChange = (categoria: CategoriaInsumo) => {
    setActiveTab(categoria)
    setSearchTerm('')
  }

  const openRowModal = (insumo: InsumoSecoDTO) => {
    if (isConsultant) return
    setModalState({
      isOpen: true,
      insumoId: insumo.id,
      locked: true,
      options: insumos,
    })
  }

  const openGeneralModal = async () => {
    if (isConsultant) return

    if (allInsumos.length > 0) {
      setModalState({
        isOpen: true,
        insumoId: insumos[0]?.id ?? allInsumos[0]?.id ?? null,
        locked: false,
        options: allInsumos,
      })
      return
    }

    const cached = getCachedInsumos()
    if ((typeof navigator !== 'undefined' && !navigator.onLine) || !isOnline) {
      const fallbackOptions = cached.length > 0 ? cached : insumos
      setIsUsingOfflineCache(true)
      if (fallbackOptions.length > 0) {
        setAllInsumos(fallbackOptions)
        setModalState({
          isOpen: true,
          insumoId: insumos[0]?.id ?? fallbackOptions[0]?.id ?? null,
          locked: false,
          options: fallbackOptions,
        })
      }
      return
    }

    setIsOpeningGeneralModal(true)
    try {
      const fullList = await insumosApi.getAll()
      setAllInsumos(fullList)
      hasFetchedFullRef.current = true
      setIsUsingOfflineCache(false)
      setModalState({
        isOpen: true,
        insumoId: insumos[0]?.id ?? fullList[0]?.id ?? null,
        locked: false,
        options: fullList,
      })
    } catch (err) {
      const apiError = extractApiError(err)
      const fallbackOptions = cached.length > 0 ? cached : insumos
      if (isOfflineOrNetworkError(apiError.status)) {
        setIsUsingOfflineCache(true)
      } else {
        showApiError(apiError, 'No se pudo cargar el catálogo completo de insumos')
      }
      if (fallbackOptions.length > 0) {
        setAllInsumos(fallbackOptions)
        setModalState({
          isOpen: true,
          insumoId: insumos[0]?.id ?? fallbackOptions[0]?.id ?? null,
          locked: false,
          options: fallbackOptions,
        })
      }
    } finally {
      setIsOpeningGeneralModal(false)
    }
  }

  const handleMovementSuccess = (updated: InsumoSecoDTO) => {
    setInsumos((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    )
    setAllInsumos((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    )
    setModalState((prev) => ({ ...prev, isOpen: false }))
    void loadCategoryInsumos(activeTab, true)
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
            Insumos Secos
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Control de stock físico, reservado y disponible por categoría
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCategoryInsumos(activeTab, true)}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-finca-green text-slate-700 hover:text-finca-green text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            disabled={isConsultant || isOpeningGeneralModal}
            onClick={() => void openGeneralModal()}
            title={
              isConsultant
                ? 'Acción deshabilitada en Modo Consultor'
                : 'Registrar entrada, salida, ajuste o merma de un insumo'
            }
            className="bg-finca-green hover:bg-finca-greenHover text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>
              {isOpeningGeneralModal ? 'Cargando...' : 'Registrar Movimiento'}
            </span>
          </button>
        </div>
      </div>

      {/* Pestañas + Buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200">
        <div
          className="flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Categorías de insumos secos"
        >
          {CATEGORIAS_INSUMO.map((cat) => {
            const isActive = activeTab === cat.value
            return (
              <button
                key={cat.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(cat.value)}
                className={`py-2.5 px-4 text-sm whitespace-nowrap border-b-2 transition cursor-pointer ${
                  isActive
                    ? 'font-bold text-finca-green border-finca-green'
                    : 'font-medium text-slate-500 hover:text-slate-800 border-transparent'
                }`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-72 pb-2 sm:pb-1.5">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre o SKU..."
            aria-label="Buscar insumo por nombre o SKU"
            className="w-full bg-white border border-slate-200 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-800 outline-none transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Banner Offline */}
      {(!isOnline || isUsingOfflineCache) && <OfflineCacheBanner />}

      {/* Error */}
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
            onClick={() => void loadCategoryInsumos(activeTab)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Carga / Vacío / Tabla y Tarjetas */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-12 bg-slate-100 rounded-xl" />
          ))}
        </div>
      ) : filteredInsumos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Boxes className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-700">
            {searchTerm.trim()
              ? 'No se encontraron insumos que coincidan con tu búsqueda.'
              : 'No hay insumos registrados en esta categoría.'}
          </p>
          {searchTerm.trim() && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="text-xs font-bold text-finca-green hover:underline cursor-pointer"
            >
              Limpiar filtro de búsqueda
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Vista Tabla (Escritorio) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-3 px-4 font-bold uppercase">SKU</th>
                    <th className="py-3 px-4 font-bold uppercase">Insumo</th>
                    <th className="py-3 px-4 font-bold uppercase text-right">
                      Stock Físico
                    </th>
                    <th className="py-3 px-4 font-bold uppercase text-right">
                      Reservado
                    </th>
                    <th className="py-3 px-4 font-bold uppercase text-right">
                      Disponible
                    </th>
                    <th className="py-3 px-4 font-bold uppercase text-right">
                      Mínimo
                    </th>
                    <th className="py-3 px-4 font-bold uppercase text-center">
                      Estado
                    </th>
                    <th className="py-3 px-4 font-bold uppercase text-right">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInsumos.map((item) => {
                    const isCritical = item.critico || item.estado === 'CRITICO'
                    const badgeClass =
                      ESTADO_INSUMO_BADGE[item.estado] ??
                      'bg-slate-100 text-slate-700 border-slate-200'

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50 transition"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {item.nombre}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-bold ${
                            isCritical ? 'text-rose-600' : 'text-slate-800'
                          }`}
                        >
                          {formatNumber(item.stockActual)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-amber-700">
                          {formatNumber(item.stockReservado)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-finca-green">
                          {formatNumber(item.stockDisponible)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-600 font-medium">
                          {formatNumber(item.stockMinimo)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wide ${badgeClass}`}
                          >
                            {item.estado}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isConsultant}
                            onClick={() => openRowModal(item)}
                            title={
                              isConsultant
                                ? 'Acción deshabilitada en Modo Consultor'
                                : `Registrar movimiento para ${item.nombre}`
                            }
                            className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-finca-green hover:text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Registrar Movimiento
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vista Tarjetas (Móvil) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredInsumos.map((item) => {
              const isCritical = item.critico || item.estado === 'CRITICO'
              const badgeClass =
                ESTADO_INSUMO_BADGE[item.estado] ??
                'bg-slate-100 text-slate-700 border-slate-200'

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-slate-400">
                        {item.sku}
                      </p>
                      <h3 className="text-sm font-bold text-slate-900">
                        {item.nombre}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide shrink-0 ${badgeClass}`}
                    >
                      {item.estado}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Stock Físico</span>
                      <span
                        className={`font-extrabold ${
                          isCritical ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {formatNumber(item.stockActual)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Reservado</span>
                      <span className="font-bold text-amber-700">
                        {formatNumber(item.stockReservado)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Disponible</span>
                      <span className="font-extrabold text-finca-green">
                        {formatNumber(item.stockDisponible)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Mínimo</span>
                      <span className="font-bold text-slate-700">
                        {formatNumber(item.stockMinimo)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isConsultant}
                    onClick={() => openRowModal(item)}
                    title={
                      isConsultant
                        ? 'Acción deshabilitada en Modo Consultor'
                        : `Registrar movimiento para ${item.nombre}`
                    }
                    className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-finca-green hover:text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Registrar Movimiento
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}

      <MovimientoInsumoModal
        isOpen={modalState.isOpen}
        insumos={modalState.options}
        initialInsumoId={modalState.insumoId}
        lockInsumoSelection={modalState.locked}
        onClose={() => setModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={handleMovementSuccess}
      />
    </section>
  )
}
