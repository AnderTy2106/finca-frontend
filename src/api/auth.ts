import { apiClient } from './client'
import type { LoginRequest, LoginResponse, User } from '../types'

export const authApi = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/api/auth/login', credentials)
    return data
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>('/api/auth/me')
    return data
  },
}
