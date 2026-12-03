export type FiltroReporte = 'HOY' | 'SEMESTRE' | 'TOTAL'

export interface MovimientoDTO {
  id: number
  fecha: string
  elementoCodigo: string
  elementoNombre: string
  unidad: string
  tipoOperacion: string
  cantidadAfectada: number
  stockResultante: number
  motivo: string
  observaciones: string | null
  usuarioNombre: string
  pedidoId?: number | null
  pedidoCodigo?: string | null
}
