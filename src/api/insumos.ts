import { apiClient } from './client'
import type {
  ActualizarUmbralRequest,
  CategoriaInsumo,
  InsumoSecoDTO,
  MovimientoInsumoRequest,
} from '../types'
import { mergeCachedInsumosCategory, saveCachedInsumos } from '../utils/storage'

export const insumosApi = {
  async getAll(categoria?: CategoriaInsumo): Promise<InsumoSecoDTO[]> {
    const { data } = await apiClient.get<InsumoSecoDTO[]>('/api/insumos', {
      params: categoria ? { categoria } : undefined,
    })
    if (categoria) {
      mergeCachedInsumosCategory(categoria, data)
    } else {
      saveCachedInsumos(data)
    }
    return data
  },

  async getAlertas(): Promise<InsumoSecoDTO[]> {
    const { data } = await apiClient.get<InsumoSecoDTO[]>('/api/insumos/alertas')
    return data
  },

  async actualizarUmbral(
    id: number,
    payload: ActualizarUmbralRequest
  ): Promise<InsumoSecoDTO> {
    const { data } = await apiClient.patch<InsumoSecoDTO>(
      `/api/insumos/${id}/umbral`,
      payload
    )
    return data
  },

  async registrarMovimiento(
    payload: MovimientoInsumoRequest
  ): Promise<InsumoSecoDTO> {
    const { data } = await apiClient.post<InsumoSecoDTO>(
      '/api/insumos/movimiento',
      payload
    )
    return data
  },
}
