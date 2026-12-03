export type OperacionTanque = 'LLENADO' | 'DRENADO' | 'AJUSTE' | 'MERMA'

export interface TanqueDTO {
  id: number
  codigo: string
  productoLiquidoId: number
  marca: string
  variedad: string
  tipoProducto: string
  capacidadMaxLitros: number
  volumenActualLitros: number
  capacidadDisponibleLitros: number
  volumenReservadoVariedad: number
  fechaLlenado: string | null
  estado: string
}

export interface MovimientoTanqueRequest {
  tanqueId: number
  tipoOperacion: OperacionTanque
  cantidadLitros: number
  motivo: string
  observaciones?: string
  fechaCliente?: string
  clientUuid?: string
}

export interface TrasiegoTanqueRequest {
  tanqueOrigenId: number
  tanqueDestinoId: number
  cantidadLitros: number
  observaciones?: string
  fechaCliente?: string
  clientUuid?: string
}
