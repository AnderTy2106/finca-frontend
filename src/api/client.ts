import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiErrorResponse } from '../types'
import { clearAuthSession, getStoredToken } from '../utils/storage'

const API_BASE_URL = import.meta.env.VITE_API_URL?.trim() || 'http://localhost:8080'

export class ApiError extends Error {
  readonly status: number
  readonly error?: string
  readonly fieldErrors?: Record<string, string>
  readonly path?: string

  constructor(
    message: string,
    status: number,
    error?: string,
    fieldErrors?: Record<string, string>,
    path?: string
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.error = error
    this.fieldErrors = fieldErrors
    this.path = path
  }
}

type UnauthorizedHandler = () => void

let onUnauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorizedHandler = handler
}

function isLoginRequest(url?: string): boolean {
  if (!url) return false
  return url === '/api/auth/login' || url.endsWith('/api/auth/login')
}

export function extractApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err
  }

  if (axios.isAxiosError<Partial<ApiErrorResponse>>(err)) {
    const data = err.response?.data
    const status = data?.status ?? err.response?.status ?? 0
    const backendMessage =
      typeof data?.message === 'string' && data.message.trim().length > 0
        ? data.message.trim()
        : null

    const message =
      backendMessage ??
      (status === 0
        ? 'No se pudo conectar con el servidor. Verifique que el backend esté activo.'
        : err.message || 'Ocurrió un error al procesar la solicitud.')

    return new ApiError(message, status, data?.error, data?.fieldErrors, data?.path)
  }

  if (err instanceof Error) {
    return new ApiError(err.message, 0)
  }

  return new ApiError('Ocurrió un error inesperado.', 0)
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (!isLoginRequest(config.url)) {
      const token = getStoredToken()
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error: unknown) => Promise.reject(extractApiError(error))
)

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<Partial<ApiErrorResponse>>) => {
    const status = error.response?.status
    const requestUrl = error.config?.url

    if (status === 401 && !isLoginRequest(requestUrl)) {
      clearAuthSession()
      onUnauthorizedHandler?.()

      if (window.location.pathname !== '/login') {
        window.location.replace('/login')
      }
    }

    return Promise.reject(extractApiError(error))
  }
)
