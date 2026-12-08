import type { CSSProperties } from 'react'
import type { BudgetState } from '../lib/analytics'

interface ProgressBarProps {
  percent: number
  state?: BudgetState
  label?: string
  height?: number
}

export function ProgressBar({ percent, state = 'good', label, height = 8 }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(percent, 100))
  const style: CSSProperties = {
    width: `${clamped}%`,
    height,
  }
  return (
    <div
      className="progress-track"
      data-state={state}
      style={{ height }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
    >
      <div className="progress-fill" data-state={state} style={style} />
    </div>
  )
}
