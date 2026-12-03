export type CategoriaInsumo =
  | 'ENVASES'
  | 'OBTURADORES'
  | 'CAJAS'
  | 'PRECINTOS'
  | 'ETIQUETAS'

export type EstadoInsumo = 'CRITICO' | 'OPTIMO'

export type OperacionInsumo = 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'MERMA'

export interface InsumoSecoDTO {
  id: number
  sku: string
  nombre: string
  categoria: CategoriaInsumo
  stockActual: number
  stockReservado: number
  stockDisponible: number
  stockMinimo: number
  critico: boolean
  estado: EstadoInsumo
}

export interface ActualizarUmbralRequest {
  stockMinimo: number
}

export interface MovimientoInsumoRequest {
  insumoSecoId: number
  tipoOperacion: OperacionInsumo
  cantidad: number
  motivo: string
  observaciones?: string
  fechaCliente?: string
  clientUuid?: string
}
