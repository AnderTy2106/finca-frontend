import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { authApi } from '../api/auth'
import { setUnauthorizedHandler } from '../api/client'
import type { LoginRequest, Rol, User } from '../types'
import {
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
} from '../utils/storage'

export interface AuthContextValue {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isInitializing: boolean
  isAdmin: boolean
  isOperator: boolean
  isConsultant: boolean
  hasRole: (roles: readonly Rol[]) => boolean
  login: (credentials: LoginRequest) => Promise<User>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<User | null>(() => getStoredUser())
  const [isInitializing, setIsInitializing] = useState<boolean>(() => Boolean(getStoredToken()))

  const logout = useCallback(() => {
    clearAuthSession()
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    const storedToken = getStoredToken()
    if (!storedToken) {
      setIsInitializing(false)
      return
    }

    let isMounted = true

    authApi
      .me()
      .then((currentUser) => {
        if (!isMounted) return
        saveAuthSession(storedToken, currentUser)
        setToken(storedToken)
        setUser(currentUser)
      })
      .catch(() => {
        if (!isMounted) return
        clearAuthSession()
        setToken(null)
        setUser(null)
      })
      .finally(() => {
        if (isMounted) {
          setIsInitializing(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  const login = useCallback(async (credentials: LoginRequest): Promise<User> => {
    const response = await authApi.login(credentials)
    const loggedUser: User = {
      id: response.id,
      username: response.username,
      nombreCompleto: response.nombreCompleto,
      rol: response.rol,
    }

    saveAuthSession(response.token, loggedUser)
    setToken(response.token)
    setUser(loggedUser)
    return loggedUser
  }, [])

  const hasRole = useCallback(
    (roles: readonly Rol[]): boolean => {
      if (!user) return false
      return roles.includes(user.rol)
    },
    [user]
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isInitializing,
      isAdmin: user?.rol === 'ADMINISTRADOR',
      isOperator: user?.rol === 'OPERADOR',
      isConsultant: user?.rol === 'CONSULTOR',
      hasRole,
      login,
      logout,
    }),
    [user, token, isInitializing, hasRole, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
