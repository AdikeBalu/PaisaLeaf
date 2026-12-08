import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { addMonths, currentFinancialMonthKey, monthLongLabel } from '../lib/date'

interface MonthSwitcherProps {
  value: string
  onChange: (month: string) => void
  ariaLabel?: string
  /** Day the financial month starts on. 1 keeps the calendar month. */
  startDay?: number
}

export function MonthSwitcher({
  value,
  onChange,
  ariaLabel = 'Selected month',
  startDay = 1,
}: MonthSwitcherProps) {
  const current = currentFinancialMonthKey(startDay)
  const isCurrent = value === current
  return (
    <div className="month-switcher" role="group" aria-label={ariaLabel}>
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(value, -1))}
        aria-label="Previous month"
      >
        <CaretLeft size={16} weight="bold" />
      </button>
      <div className="month-current" aria-live="polite">
        <span className="month-label">{monthLongLabel(value)}</span>
        {isCurrent ? (
          <span className="month-now">This month</span>
        ) : (
          <button type="button" className="month-today" onClick={() => onChange(current)}>
            Back to today
          </button>
        )}
      </div>
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(value, 1))}
        aria-label="Next month"
      >
        <CaretRight size={16} weight="bold" />
      </button>
    </div>
  )
}
