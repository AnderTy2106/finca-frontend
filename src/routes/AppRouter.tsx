import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '../components/auth/ProtectedRoute'
import { AppLayout } from '../components/layout/AppLayout'
import { AlertasPage } from '../pages/AlertasPage'
import { DashboardPage } from '../pages/DashboardPage'
import { InsumosPage } from '../pages/InsumosPage'
import { LiquidosPage } from '../pages/LiquidosPage'
import { LoginPage } from '../pages/LoginPage'
import { PedidosPage } from '../pages/PedidosPage'
import { ReportesPage } from '../pages/ReportesPage'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/liquidos" element={<LiquidosPage />} />
            <Route path="/insumos" element={<InsumosPage />} />
            <Route path="/alertas" element={<AlertasPage />} />
            <Route path="/pedidos" element={<PedidosPage />} />
            <Route path="/reportes" element={<ReportesPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
