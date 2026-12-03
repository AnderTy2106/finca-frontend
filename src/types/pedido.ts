import type { MovimientoDTO } from './reporte'

export type EstadoPedido = 'RESERVADO' | 'FINALIZADO' | 'CANCELADO'

export interface PresentacionDTO {
  id: number
  codigo: string
  nombre: string
  marca: string
  variedad: string
  tipoProducto: string
  capacidadLitros: number
  unidadesPorCaja: number
}

export interface CalcularPedidoRequest {
  presentacionId: number
  cantidadUnidades: number
}

export interface DetalleRecursoDTO {
  recursoId: number
  codigo: string
  nombre: string
  unidad: string
  requerido: number
  disponible: number
  faltante: number
  suficiente: boolean
}

export interface CalculoPedidoDTO {
  presentacionId: number
  presentacionNombre: string
  unidadesPorCaja: number
  cantidadSolicitada: number
  cantidadCajas: number
  esViable: boolean
  maxCajasPosibles: number
  maxUnidadesPosibles: number
  liquido: DetalleRecursoDTO
  insumos: DetalleRecursoDTO[]
}

export interface CrearPedidoRequest {
  nombrePedido: string
  destinatario: string
  presentacionId: number
  cantidadUnidades: number
  observaciones?: string
  fechaCliente?: string
  clientUuid?: string
}

export interface PedidoResumenDTO {
  id: number
  codigo: string
  nombrePedido: string
  destinatario: string
  presentacionId: number
  presentacionNombre: string
  marca: string
  variedad: string
  cantidadUnidades: number
  cantidadCajas: number
  litrosBaseRequeridos: number
  estado: EstadoPedido
  tuvoMerma: boolean
  observaciones: string | null
  usuarioNombre: string
  fechaCreacion: string
  fechaCierre: string | null
}

export interface PedidoDetalleDTO {
  pedido: PedidoResumenDTO
  recetaComprometida: DetalleRecursoDTO[]
  movimientos: MovimientoDTO[]
}

export interface MermaInsumoRequest {
  insumoSecoId: number
  cantidadPerdida: number
}

export interface FinalizarPedidoRequest {
  mermaLitros?: number
  mermasInsumos?: MermaInsumoRequest[]
  observacionesCierre?: string
}
