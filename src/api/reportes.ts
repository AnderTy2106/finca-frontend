import { apiClient } from './client'
import type { FiltroReporte, MovimientoDTO } from '../types'

export const reportesApi = {
  async getMovimientos(filtro: FiltroReporte = 'TOTAL'): Promise<MovimientoDTO[]> {
    const { data } = await apiClient.get<MovimientoDTO[]>('/api/reportes/movimientos', {
      params: { filtro },
    })
    return data
  },
}
