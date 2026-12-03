import {
  AlertOctagon,
  BarChartBig,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Wine,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const NAV_ITEMS = [
  { to: '/', label: 'Panel de Control', icon: LayoutDashboard, end: true },
  { to: '/liquidos', label: 'Productos Líquidos', icon: Wine, end: false },
  { to: '/insumos', label: 'Insumos Secos', icon: Boxes, end: false },
  { to: '/alertas', label: 'Alertas', icon: AlertOctagon, end: false },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList, end: false },
  { to: '/reportes', label: 'Reportes', icon: BarChartBig, end: false },
] as const

export function Navbar() {
  return (
    <nav
      aria-label="Navegación principal"
      className="bg-white border-b border-slate-200 no-print"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 py-3 px-3 sm:px-4 text-xs sm:text-sm whitespace-nowrap border-b-2 transition ${
                  isActive
                    ? 'border-finca-green text-finca-green font-bold'
                    : 'border-transparent text-slate-500 font-medium hover:text-slate-800 hover:border-slate-300'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  )
}
