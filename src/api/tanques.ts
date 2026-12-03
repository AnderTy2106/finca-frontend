import { apiClient } from './client'
import type {
  MovimientoTanqueRequest,
  TanqueDTO,
  TrasiegoTanqueRequest,
} from '../types'
import { saveCachedTanques } from '../utils/storage'

export const tanquesApi = {
  async getAll(): Promise<TanqueDTO[]> {
    const { data } = await apiClient.get<TanqueDTO[]>('/api/tanques')
    saveCachedTanques(data)
    return data
  },

  async registrarMovimiento(payload: MovimientoTanqueRequest): Promise<TanqueDTO> {
    const { data } = await apiClient.post<TanqueDTO>('/api/tanques/movimiento', payload)
    return data
  },

  async registrarTrasiego(payload: TrasiegoTanqueRequest): Promise<TanqueDTO[]> {
    const { data } = await apiClient.post<TanqueDTO[]>('/api/tanques/trasiego', payload)
    return data
  },
}
