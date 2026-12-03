export interface DashboardDTO {
  totalLitrosBodega: number
  litrosPorMarca: Record<string, number>
  insumosPorCategoria: Record<string, number>
  insumosCriticos: number
  movimientosRegistrados: number
  pedidosReservados: number
}
