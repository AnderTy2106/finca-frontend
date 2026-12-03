const LIQUID_UNITS = new Set(['L', 'LT', 'LTS', 'LITRO', 'LITROS'])

export function isLiquidUnit(unidad: string): boolean {
  return LIQUID_UNITS.has(unidad.trim().toUpperCase())
}

export function getOperacionBadgeClass(tipoOperacion: string): string {
  const op = tipoOperacion.trim().toUpperCase()
  if (
    op === 'ENTRADA' ||
    op === 'LLENADO' ||
    op.includes('INGRESO') ||
    op.includes('DEVOLUCION')
  ) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
  if (op === 'SALIDA' || op === 'DRENADO' || op.includes('CONSUMO')) {
    return 'bg-rose-50 text-rose-700 border-rose-200'
  }
  if (op === 'MERMA' || op.includes('MERMA')) {
    return 'bg-wine-50 text-wine-900 border-wine-200'
  }
  if (op === 'AJUSTE') {
    return 'bg-amber-50 text-amber-800 border-amber-200'
  }
  if (op.includes('TRASIEGO')) {
    return 'bg-finca-purpleLight text-finca-green border-finca-purple/50'
  }
  return 'bg-slate-100 text-slate-700 border-slate-200'
}
