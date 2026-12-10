const CURRENCY = 'INR'
const LOCALE = 'en-IN'

const wholeINR = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const decimalINR = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Formats ₹1,25,000 (and paise only when present). */
export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  const rounded = Math.round(Math.abs(safe) * 100) / 100
  const hasPaise = Math.round(rounded * 100) % 100 !== 0
  const formatter = hasPaise ? decimalINR : wholeINR
  return formatter.format(safe)
}

/** Indian compact notation for chart axes: ₹1.2L, ₹24k. */
export function formatCompactINR(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 1_00_00_000) {
    const n = abs / 1_00_00_000
    return `${sign}₹${trim(n)}Cr`
  }
  if (abs >= 1_00_000) {
    const n = abs / 1_00_000
    return `${sign}₹${trim(n)}L`
  }
  if (abs >= 1_000) {
    const n = abs / 1_000
    return `${sign}₹${trim(n)}k`
  }
  return `${sign}₹${Math.round(abs)}`
}

function trim(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function formatPercent(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '0%'
  return `${value.toFixed(digits).replace(/\.0$/, '')}%`
}

export function parseAmount(input: string): number {
  const cleaned = input.replace(/[₹,\s]/g, '').replace(/[^0-9.]/g, '')
  if (!cleaned) return 0
  const value = Number.parseFloat(cleaned)
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 100
}

export function amountInputValue(value: number): string {
  if (!Number.isFinite(value) || value === 0) return ''
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

const indianGrouping = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

/** Formats a numeric input string with Indian comma grouping (e.g. 100000 -> 1,00,000). */
export function formatIndianInput(input: string): string {
  const cleaned = input.replace(/[^0-9.]/g, '')
  if (!cleaned) return ''
  const dotIndex = cleaned.indexOf('.')
  const rawInt = dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex)
  const rawDec = dotIndex === -1 ? '' : cleaned.slice(dotIndex + 1).replace(/\./g, '').slice(0, 2)
  const intNum = rawInt ? Number.parseInt(rawInt, 10) : 0
  const formattedInt = rawInt ? indianGrouping.format(intNum) : '0'
  return dotIndex !== -1 ? `${formattedInt}.${rawDec}` : formattedInt
}

export function formatSignedINR(value: number, type: 'income' | 'expense'): string {
  const prefix = type === 'income' ? '+' : '−'
  return `${prefix}${formatINR(Math.abs(value))}`
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

/** "high" -> "High". For labels composed in JS instead of CSS text-transform. */
export function capitalize(value: string): string {
  return value ? value[0].toUpperCase() + value.slice(1) : value
}
