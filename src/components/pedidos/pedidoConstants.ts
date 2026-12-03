import type { EstadoPedido } from '../../types'

export const ESTADO_PEDIDO_BADGE: Record<EstadoPedido, string> = {
  RESERVADO: 'bg-amber-100 text-amber-800 border-amber-200',
  FINALIZADO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANCELADO: 'bg-slate-100 text-slate-600 border-slate-200',
}

export const ESTADO_PEDIDO_LABEL: Record<EstadoPedido, string> = {
  RESERVADO: 'Reservado',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

export type FiltroEstadoPedido = 'TODOS' | EstadoPedido

export const PEDIDO_FILTROS: Array<{ value: FiltroEstadoPedido; label: string }> = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'RESERVADO', label: 'Reservados' },
  { value: 'FINALIZADO', label: 'Finalizados' },
  { value: 'CANCELADO', label: 'Cancelados' },
]
