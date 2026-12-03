import { ShieldAlert } from 'lucide-react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import type { Rol } from '../../types'

interface ProtectedRouteProps {
  allowedRoles?: readonly Rol[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, isInitializing, hasRole } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-finca-purpleLight border-t-finca-green rounded-full animate-spin" />
          <span className="text-sm font-semibold text-slate-500">Verificando sesión...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 border border-rose-100 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Acceso Restringido</h2>
            <p className="text-sm text-slate-500">
              Su rol actual no tiene permisos para acceder a esta sección.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white text-sm font-bold transition cursor-pointer"
          >
            Volver al Panel de Control
          </button>
        </div>
      </div>
    )
  }

  return <Outlet />
}
