import type { DateFormat } from '../types'

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const DATE_FORMATS: { key: DateFormat; label: string; example: string }[] = [
  { key: 'd-mmm-yyyy', label: '1 Dec 2026', example: '1 Dec 2026' },
  { key: 'dd-mm-yyyy', label: '01-12-2026', example: '01-12-2026' },
  { key: 'mm-dd-yyyy', label: '12/01/2026', example: '12/01/2026' },
  { key: 'yyyy-mm-dd', label: '2026-12-01', example: '2026-12-01' },
]

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayISO(): string {
  return toISO(new Date())
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const date = parseISO(iso)
  return (
    Number.isFinite(date.getTime()) &&
    toISO(date) === iso &&
    date.getFullYear() >= 1900 &&
    date.getFullYear() <= 2200
  )
}

export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7)
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7)
}

export function addMonths(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

export function clampMonthStartDay(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(28, Math.max(1, Math.round(value)))
}

/**
 * The financial month a date belongs to. Keys are the calendar month in which
 * the financial period starts. With `startDay = 1` this is the calendar month,
 * so existing data keeps its meaning.
 */
export function financialMonthKey(iso: string, startDay = 1): string {
  const day = clampMonthStartDay(startDay)
  const calendarKey = iso.slice(0, 7)
  if (day <= 1) return calendarKey
  const dayOfMonth = Number(iso.slice(8, 10))
  return dayOfMonth >= day ? calendarKey : addMonths(calendarKey, -1)
}

export function currentFinancialMonthKey(startDay = 1): string {
  return financialMonthKey(todayISO(), startDay)
}

export function financialMonthStart(monthKey: string, startDay = 1): string {
  return `${monthKey}-${pad2(clampMonthStartDay(startDay))}`
}

export function financialMonthEnd(monthKey: string, startDay = 1): string {
  const nextStart = financialMonthStart(addMonths(monthKey, 1), startDay)
  const date = parseISO(nextStart)
  date.setDate(date.getDate() - 1)
  return toISO(date)
}

function utcDayNumber(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year, (month || 1) - 1, day || 1) / 86_400_000
}

/** Calendar days from `a` to `b` (b − a). */
export function daysBetween(a: string, b: string): number {
  return utcDayNumber(b) - utcDayNumber(a)
}

export function daysInFinancialMonth(monthKey: string, startDay = 1): number {
  return daysBetween(
    financialMonthStart(monthKey, startDay),
    financialMonthEnd(monthKey, startDay),
  ) + 1
}

/** Days completed in the financial month, including today. */
export function daysElapsedInFinancialMonth(
  monthKey: string,
  startDay = 1,
  today = todayISO(),
): number {
  const start = financialMonthStart(monthKey, startDay)
  const end = financialMonthEnd(monthKey, startDay)
  if (today < start) return 0
  if (today > end) return daysInFinancialMonth(monthKey, startDay)
  return daysBetween(start, today) + 1
}

export function daysLeftInFinancialMonth(
  monthKey: string,
  startDay = 1,
  today = todayISO(),
): number {
  if (monthKey !== financialMonthKey(today, startDay)) return 0
  const end = financialMonthEnd(monthKey, startDay)
  return Math.max(daysBetween(today, end), 0)
}

export function isCurrentFinancialMonth(monthKey: string, startDay = 1): boolean {
  return monthKey === currentFinancialMonthKey(startDay)
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  return `${MONTHS_SHORT[month - 1]} ${year}`
}

export function monthLongLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  const name = new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long' })
  return `${name} ${year}`
}

export function monthShort(monthKey: string): string {
  const [, month] = monthKey.split('-').map(Number)
  return MONTHS_SHORT[month - 1]
}

export function monthShortYear(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  return `${MONTHS_SHORT[month - 1]} ’${String(year).slice(2)}`
}

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(year, month, 0).getDate()
}

/** Backwards-compatible calendar-month helper. */
export function daysLeftInMonth(monthKey: string): number {
  return daysLeftInFinancialMonth(monthKey, 1)
}

export function monthsBack(endMonthKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addMonths(endMonthKey, index - (count - 1)))
}

export interface FormatDateOptions {
  weekday?: boolean
  year?: boolean
  format?: DateFormat
}

function datePart(iso: string, format: DateFormat, includeYear: boolean): string {
  const date = parseISO(iso)
  const day = String(date.getDate())
  const paddedDay = pad2(date.getDate())
  const month = MONTHS_SHORT[date.getMonth()]
  const paddedMonth = pad2(date.getMonth() + 1)
  const year = date.getFullYear()

  switch (format) {
    case 'dd-mm-yyyy':
      return includeYear ? `${paddedDay}-${paddedMonth}-${year}` : `${paddedDay}-${paddedMonth}`
    case 'mm-dd-yyyy':
      return includeYear ? `${paddedMonth}/${paddedDay}/${year}` : `${paddedMonth}/${paddedDay}`
    case 'yyyy-mm-dd':
      return includeYear ? `${year}-${paddedMonth}-${paddedDay}` : `${paddedMonth}-${paddedDay}`
    case 'd-mmm-yyyy':
    default:
      return `${day} ${month}${includeYear ? ` ${year}` : ''}`
  }
}

export function formatDate(iso: string, opts: FormatDateOptions = {}): string {
  const format = opts.format ?? 'd-mmm-yyyy'
  const includeYear = opts.year !== false
  const weekday = opts.weekday ? `${WEEKDAYS[parseISO(iso).getDay()]}, ` : ''
  return `${weekday}${datePart(iso, format, includeYear)}`
}

export function formatDayHeader(iso: string, format: DateFormat = 'd-mmm-yyyy'): string {
  const today = todayISO()
  if (iso === today) return 'Today'
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === toISO(yesterday)) return 'Yesterday'
  return formatDate(iso, { weekday: true, year: false, format })
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function isFutureDate(iso: string): boolean {
  return iso > todayISO()
}

export function isCurrentMonth(monthKey: string): boolean {
  return monthKey === currentMonthKey()
}

export function compareISO(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
