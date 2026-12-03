import { AuthProvider } from './context/AuthContext'
import { OfflineProvider } from './context/OfflineContext'
import { ToastProvider } from './context/ToastContext'
import { AppRouter } from './routes/AppRouter'

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <OfflineProvider>
          <AppRouter />
        </OfflineProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
