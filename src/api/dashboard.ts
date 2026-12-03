import { apiClient } from './client'
import type { DashboardDTO } from '../types'

export const dashboardApi = {
  async getDashboard(): Promise<DashboardDTO> {
    const { data } = await apiClient.get<DashboardDTO>('/api/dashboard')
    return data
  },
}
