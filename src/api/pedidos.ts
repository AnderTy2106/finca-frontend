import { apiClient } from './client'
import type {
  CalcularPedidoRequest,
  CalculoPedidoDTO,
  CrearPedidoRequest,
  EstadoPedido,
  FinalizarPedidoRequest,
  PedidoDetalleDTO,
  PedidoResumenDTO,
  PresentacionDTO,
} from '../types'

export const pedidosApi = {
  async getPresentaciones(): Promise<PresentacionDTO[]> {
    const { data } = await apiClient.get<PresentacionDTO[]>('/api/pedidos/presentaciones')
    return data
  },

  async calcular(payload: CalcularPedidoRequest): Promise<CalculoPedidoDTO> {
    const { data } = await apiClient.post<CalculoPedidoDTO>('/api/pedidos/calcular', payload)
    return data
  },

  async crear(payload: CrearPedidoRequest): Promise<PedidoResumenDTO> {
    const { data } = await apiClient.post<PedidoResumenDTO>('/api/pedidos', payload)
    return data
  },

  async getAll(estado?: EstadoPedido): Promise<PedidoResumenDTO[]> {
    const { data } = await apiClient.get<PedidoResumenDTO[]>('/api/pedidos', {
      params: estado ? { estado } : undefined,
    })
    return data
  },

  async getById(id: number): Promise<PedidoDetalleDTO> {
    const { data } = await apiClient.get<PedidoDetalleDTO>(`/api/pedidos/${id}`)
    return data
  },

  async finalizar(
    id: number,
    payload: FinalizarPedidoRequest
  ): Promise<PedidoDetalleDTO> {
    const { data } = await apiClient.post<PedidoDetalleDTO>(
      `/api/pedidos/${id}/finalizar`,
      payload
    )
    return data
  },

  async cancelar(id: number): Promise<PedidoResumenDTO> {
    const { data } = await apiClient.post<PedidoResumenDTO>(`/api/pedidos/${id}/cancelar`)
    return data
  },
}
