export type CsvCellValue = string | number | boolean | null | undefined

export function escapeCsvCell(value: CsvCellValue): string {
  const str = value === null || value === undefined ? '' : String(value)
  return `"${str.replaceAll('"', '""')}"`
}

export function buildCsvContent(rows: CsvCellValue[][]): string {
  const lines = rows.map((row) => row.map(escapeCsvCell).join(','))
  return `\uFEFF${lines.join('\r\n')}`
}

export function downloadCsvFile(filename: string, rows: CsvCellValue[][]): void {
  const csvContent = buildCsvContent(rows)
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
