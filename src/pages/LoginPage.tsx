import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { extractApiError } from '../api/client'
import { useAuth } from '../hooks/useAuth'

interface LocationState {
  from?: {
    pathname: string
  }
}

export function LoginPage() {
  const { isAuthenticated, isInitializing, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isInitializing && isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    const trimmedUsername = username.trim()
    if (!trimmedUsername || !password) {
      setErrorMessage('Ingrese su usuario y contraseña.')
      return
    }

    setIsSubmitting(true)
    try {
      await login({ username: trimmedUsername, password })
      const state = location.state as LocationState | null
      const destination = state?.from?.pathname && state.from.pathname !== '/login'
        ? state.from.pathname
        : '/'
      navigate(destination, { replace: true })
    } catch (err) {
      const apiError = extractApiError(err)
      setErrorMessage(apiError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-finca-purpleLight opacity-30 z-0" />

      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-8 space-y-6 fade-in z-10 relative">
        <div className="text-center">
          <div className="flex flex-col items-center justify-center gap-2 mb-6">
            <img
              src="/logo-finca314.jpg"
              alt="Finca 314"
              className="h-24 w-auto object-contain rounded-lg"
            />
            <span className="text-xl font-extrabold tracking-widest text-finca-green">
              FINCA 314
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Acceso al Sistema</h1>
          <p className="text-sm text-slate-500 mt-1">
            Ingrese sus credenciales para continuar
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-user"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Usuario
            </label>
            <input
              id="login-user"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isSubmitting}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-4 py-2.5 text-sm text-slate-900 outline-none transition disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="login-pass"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Contraseña
            </label>
            <input
              id="login-pass"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              className="w-full bg-slate-50 border border-slate-300 focus:border-finca-green focus:ring-1 focus:ring-finca-green rounded-xl px-4 py-2.5 text-sm text-slate-900 outline-none transition disabled:opacity-60"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-rose-50 text-rose-600 text-xs p-3 rounded-lg font-medium border border-rose-100"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-xl bg-finca-green hover:bg-finca-greenHover text-white font-bold transition shadow-md disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  )
}
