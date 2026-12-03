import type { CategoriaInsumo, EstadoInsumo, InsumoSecoDTO } from '../../types'

export const CATEGORIAS_INSUMO: Array<{
  value: CategoriaInsumo
  label: string
}> = [
  { value: 'ENVASES', label: 'Envases' },
  { value: 'OBTURADORES', label: 'Obturadores' },
  { value: 'CAJAS', label: 'Cajas' },
  { value: 'PRECINTOS', label: 'Precintos' },
  { value: 'ETIQUETAS', label: 'Etiquetas' },
]

export const CATEGORIA_LABEL_MAP: Record<CategoriaInsumo, string> = {
  ENVASES: 'Envases',
  OBTURADORES: 'Obturadores',
  CAJAS: 'Cajas',
  PRECINTOS: 'Precintos',
  ETIQUETAS: 'Etiquetas',
}

export const ESTADO_INSUMO_BADGE: Record<EstadoInsumo, string> = {
  CRITICO: 'bg-rose-100 text-rose-800 border-rose-200',
  OPTIMO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
}

/**
 * Calcula cuántas unidades faltan para superar estrictamente el umbral mínimo
 * (`stockActual > stockMinimo`) cuando el insumo está en estado crítico.
 */
export function calcularFaltanteParaSuperarUmbral(insumo: InsumoSecoDTO): number {
  if (insumo.stockActual > insumo.stockMinimo) {
    return 0
  }
  return insumo.stockMinimo - insumo.stockActual + 1
}
