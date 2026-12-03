export type Rol = 'ADMINISTRADOR' | 'OPERADOR' | 'CONSULTOR'

export interface User {
  id: number
  username: string
  nombreCompleto: string
  rol: Rol
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse extends User {
  token: string
}
