const PERU_TIME_ZONE = 'America/Lima'

const NUMBER_FORMATTER = new Intl.NumberFormat('es-PE', {
  maximumFractionDigits: 2,
})

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: PERU_TIME_ZONE,
})

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: PERU_TIME_ZONE,
})

const PERU_DATE_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: PERU_TIME_ZONE,
})

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const HAS_TIMEZONE_REGEX = /(?:[Zz]|[+-]\d{2}:?\d{2})$/

function normalizeBackendTimestamp(value: string): string {
  const trimmed = value.trim()
  if (trimmed.includes('T') && !HAS_TIMEZONE_REGEX.test(trimmed)) {
    return `${trimmed}Z`
  }
  return trimmed
}

export function formatNumber(value: number): string {
  return NUMBER_FORMATTER.format(Number.isFinite(value) ? value : 0)
}

export function formatLitros(value: number): string {
  return `${formatNumber(value)} L`
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return 'Sin llenado'
  }

  const trimmed = value.trim()
  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed)
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1])
    const month = Number(dateOnlyMatch[2])
    const day = Number(dateOnlyMatch[3])
    const localDate = new Date(year, month - 1, day)
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`
    }
    return value
  }

  const parsed = new Date(normalizeBackendTimestamp(trimmed))
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return DATE_ONLY_FORMATTER.format(parsed)
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return 'Sin fecha'
  }
  const parsed = new Date(normalizeBackendTimestamp(value))
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return DATE_TIME_FORMATTER.format(parsed)
}

export function toPeruDateKey(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  const trimmed = value.trim()
  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed)
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1])
    const month = Number(dateOnlyMatch[2])
    const day = Number(dateOnlyMatch[3])
    const localDate = new Date(year, month - 1, day)
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }
    return null
  }

  const parsed = new Date(normalizeBackendTimestamp(trimmed))
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  const parts = PERU_DATE_PARTS_FORMATTER.formatToParts(parsed)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value
  if (!year || !month || !day) {
    return null
  }
  return `${year}-${month}-${day}`
}

export function formatUtcLocalDateTime(date: Date = new Date()): string {
  return date.toISOString().slice(0, 19)
}
