import { useEffect, useId, useRef, useState } from 'react'
import type { MonthPoint } from '../types'
import { formatCompactINR, formatINR, formatPercent } from '../lib/format'

function useChartWidth(initial = 760) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(initial)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width
      if (next && next > 0) setWidth(Math.max(next, 280))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}

/* ------------------------------------------------------------------ */
/* Donut                                                               */
/* ------------------------------------------------------------------ */

export interface DonutDatum {
  id: string
  label: string
  value: number
  color: string
}

interface DonutChartProps {
  data: DonutDatum[]
  total: number
  centerLabel?: string
  showLegend?: boolean
}

function contrastText(color: string): string {
  const hex = color.trim().replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#ffffff'
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62 ? '#1a241f' : '#ffffff'
}

export function DonutChart({
  data,
  total,
  centerLabel = 'Total spent',
  showLegend = true,
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = data.find((item) => item.id === activeId)
  const radius = 74
  const thickness = 24
  const circumference = 2 * Math.PI * radius
  const gap = data.length > 1 ? (circumference * 2.2) / 360 : 0
  let offset = 0

  return (
    <div className="donut-layout">
      <div className="donut-wrap">
        <svg
          viewBox="0 0 200 200"
          className="donut-svg"
          role="img"
          aria-label={
            active
              ? `${active.label}: ${formatINR(active.value)}`
              : `${centerLabel}: ${formatINR(total)}`
          }
        >
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="var(--chart-track)"
            strokeWidth={thickness}
          />
          <g transform="rotate(-90 100 100)">
            {total > 0 &&
              data.map((item) => {
                const fraction = item.value / total
                const length = fraction * circumference
                const dash = Math.max(length - gap, 0.6)
                const dashOffset = -offset
                offset += length
                const dimmed = activeId !== null && activeId !== item.id
                return (
                  <circle
                    key={item.id}
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={activeId === item.id ? thickness + 4 : thickness}
                    strokeDasharray={`${dash} ${Math.max(circumference - dash, 0)}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    className="donut-segment"
                    style={{ opacity: dimmed ? 0.32 : 1 }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${item.label}, ${formatINR(item.value)}, ${formatPercent(fraction * 100)}`}
                    onMouseEnter={() => setActiveId(item.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(item.id)}
                    onBlur={() => setActiveId(null)}
                    onClick={() => setActiveId((current) => (current === item.id ? null : item.id))}
                  >
                    <title>
                      {item.label}: {formatINR(item.value)}
                    </title>
                  </circle>
                )
              })}
          </g>
          <text x="100" y="94" textAnchor="middle" className="donut-center-value">
            {active ? formatINR(active.value) : total > 0 ? formatINR(total) : '₹0'}
          </text>
          <text x="100" y="115" textAnchor="middle" className="donut-center-label">
            {active ? active.label : centerLabel}
          </text>
        </svg>
      </div>
      {showLegend && (
        <ul className="donut-legend">
          {data.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="donut-legend-item"
                data-active={activeId === item.id}
                onMouseEnter={() => setActiveId(item.id)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(item.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => setActiveId((current) => (current === item.id ? null : item.id))}
              >
                <span
                  className="legend-pct-pill"
                  style={{ background: item.color, color: contrastText(item.color) }}
                >
                  {formatPercent(total > 0 ? (item.value / total) * 100 : 0)}
                </span>
                <span className="legend-label">{item.label}</span>
                <span className="legend-amount">{formatINR(item.value)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function niceCeil(value: number): number {
  if (value <= 0) return 1000
  const exponent = Math.floor(Math.log10(value))
  const base = 10 ** exponent
  const fraction = value / base
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10
  return nice * base
}

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x} ${points[0].y}`
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index]
    const p1 = points[index]
    const p2 = points[index + 1]
    const p3 = points[index + 2] ?? p2
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return d
}

/* ------------------------------------------------------------------ */
/* Income vs expenses                                                  */
/* ------------------------------------------------------------------ */

interface IncomeExpenseChartProps {
  points: MonthPoint[]
  highlight?: string
}

export function IncomeExpenseChart({ points, highlight }: IncomeExpenseChartProps) {
  const [chartRef, width] = useChartWidth()
  const height = 280
  const compact = width < 560
  const margin = { top: 18, right: 8, bottom: 32, left: compact ? 44 : 52 }
  const plotW = width - margin.left - margin.right
  const plotH = height - margin.top - margin.bottom
  const maxValue = Math.max(...points.flatMap((point) => [point.income, point.expense]), 1)
  const yMax = niceCeil(maxValue)
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const groupW = plotW / Math.max(points.length, 1)
  const barW = Math.min(22, groupW * 0.26)
  const baseY = margin.top + plotH
  const labelEvery = compact && points.length > 8 ? 2 : 1

  return (
    <div className="chart-block">
      <div className="chart-legend-row">
        <span className="chart-legend-item">
          <span className="legend-dot" style={{ background: 'var(--green)' }} />
          Income
        </span>
        <span className="chart-legend-item">
          <span className="legend-dot" style={{ background: 'var(--red)' }} />
          Expenses
        </span>
      </div>
      <div className="chart-responsive" ref={chartRef}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Monthly income compared with expenses"
      >
        {ticks.map((tick) => {
          const y = margin.top + plotH - tick * plotH
          return (
            <g key={tick}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y}
                y2={y}
                className="chart-grid-line"
              />
              <text x={margin.left - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
                {formatCompactINR(yMax * tick)}
              </text>
            </g>
          )
        })}
        {points.map((point, index) => {
          const groupX = margin.left + groupW * index
          const centerX = groupX + groupW / 2
          const incomeH = (point.income / yMax) * plotH
          const expenseH = (point.expense / yMax) * plotH
          const isHighlighted = point.key === highlight
          return (
            <g key={point.key}>
              {isHighlighted && (
                <rect
                  x={groupX + 3}
                  y={margin.top}
                  width={groupW - 6}
                  height={plotH}
                  rx={10}
                  fill="var(--chart-highlight)"
                />
              )}
              <rect
                x={centerX - barW - 2.5}
                y={baseY - incomeH}
                width={barW}
                height={Math.max(incomeH, 1)}
                rx={4}
                fill="var(--green)"
                className="chart-bar"
              >
                <title>
                  {point.label} income: {formatINR(point.income)}
                </title>
              </rect>
              <rect
                x={centerX + 2.5}
                y={baseY - expenseH}
                width={barW}
                height={Math.max(expenseH, 1)}
                rx={4}
                fill="var(--red)"
                className="chart-bar"
              >
                <title>
                  {point.label} expenses: {formatINR(point.expense)}
                </title>
              </rect>
              <text
                x={centerX}
                y={height - 9}
                textAnchor="middle"
                className="chart-axis-text chart-axis-month"
                data-active={isHighlighted}
                style={{ display: index % labelEvery === 0 || index === points.length - 1 ? undefined : 'none' }}
              >
                {point.label}
              </text>
            </g>
          )
        })}
      </svg>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Spending trend                                                      */
/* ------------------------------------------------------------------ */

interface TrendChartProps {
  points: { label: string; value: number }[]
  color?: string
  highlightIndex?: number
  label?: string
}

export function TrendChart({
  points,
  color = 'var(--green)',
  highlightIndex = points.length - 1,
  label = 'Monthly spending trend',
}: TrendChartProps) {
  const gradientId = `trend-${useId().replace(/:/g, '')}`
  const [chartRef, width] = useChartWidth()
  const height = 240
  const compact = width < 560
  const margin = { top: 16, right: 12, bottom: 30, left: compact ? 44 : 52 }
  const plotW = width - margin.left - margin.right
  const plotH = height - margin.top - margin.bottom
  const maxValue = Math.max(...points.map((point) => point.value), 1)
  const yMax = niceCeil(maxValue)
  const ticks = [0, 0.5, 1]
  const step = points.length > 1 ? plotW / (points.length - 1) : 0
  const labelEvery = compact && points.length > 8 ? 2 : 1
  const coords = points.map((point, index) => ({
    x: margin.left + (points.length > 1 ? step * index : plotW / 2),
    y: margin.top + plotH - (point.value / yMax) * plotH,
  }))
  const line = smoothPath(coords)
  const area = `${line} L ${coords[coords.length - 1]?.x ?? margin.left} ${margin.top + plotH} L ${coords[0]?.x ?? margin.left} ${margin.top + plotH} Z`

  if (points.length === 0) return null

  return (
    <div className="chart-responsive" ref={chartRef}>
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="chart-svg"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => {
        const y = margin.top + plotH - tick * plotH
        return (
          <g key={tick}>
            <line
              x1={margin.left}
              x2={width - margin.right}
              y1={y}
              y2={y}
              className="chart-grid-line"
            />
            <text x={margin.left - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
              {formatCompactINR(yMax * tick)}
            </text>
          </g>
        )
      })}
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {coords.map((coord, index) => (
        <g key={points[index].label + index}>
          <circle
            cx={coord.x}
            cy={coord.y}
            r={index === highlightIndex ? 5.5 : 3.5}
            fill="var(--card)"
            stroke={color}
            strokeWidth={index === highlightIndex ? 3 : 2}
          >
            <title>
              {points[index].label}: {formatINR(points[index].value)}
            </title>
          </circle>
          <text
            x={coord.x}
            y={height - 8}
            textAnchor="middle"
            className="chart-axis-text chart-axis-month"
            data-active={index === highlightIndex}
            style={{ display: index % labelEvery === 0 || index === points.length - 1 ? undefined : 'none' }}
          >
            {points[index].label}
          </text>
        </g>
      ))}
    </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Savings bars                                                        */
/* ------------------------------------------------------------------ */

export function SavingsChart({ points }: { points: MonthPoint[] }) {
  const [chartRef, width] = useChartWidth()
  const height = 240
  const compact = width < 560
  const margin = { top: 18, right: 12, bottom: 30, left: compact ? 48 : 56 }
  const plotW = width - margin.left - margin.right
  const plotH = height - margin.top - margin.bottom
  const values = points.map((point) => point.savings)
  const maxPositive = Math.max(...values, 0)
  const maxNegative = Math.min(...values, 0)
  const yMax = niceCeil(Math.max(maxPositive, Math.abs(maxNegative), 1))
  const yMin = maxNegative < 0 ? -yMax : 0
  const range = yMax - yMin
  const zeroY = margin.top + plotH - ((0 - yMin) / range) * plotH
  const groupW = plotW / Math.max(points.length, 1)
  const barW = Math.min(28, groupW * 0.4)
  const labelEvery = compact && points.length > 8 ? 2 : 1
  if (points.length === 0) return null
  const ticks = maxNegative < 0 ? [yMin, 0, yMax] : [0, yMax / 2, yMax]

  return (
    <div className="chart-responsive" ref={chartRef}>
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="chart-svg"
      role="img"
      aria-label="Monthly savings trend"
    >
      {ticks.map((tick) => {
        const y = margin.top + plotH - ((tick - yMin) / range) * plotH
        return (
          <g key={tick}>
            <line
              x1={margin.left}
              x2={width - margin.right}
              y1={y}
              y2={y}
              className={tick === 0 ? 'chart-zero-line' : 'chart-grid-line'}
            />
            <text x={margin.left - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
              {formatCompactINR(tick)}
            </text>
          </g>
        )
      })}
      {points.map((point, index) => {
        const x = margin.left + groupW * index + groupW / 2 - barW / 2
        const valueY =
          margin.top + plotH - ((point.savings - yMin) / range) * plotH
        const barY = Math.min(valueY, zeroY)
        const barH = Math.max(Math.abs(zeroY - valueY), 1)
        const positive = point.savings >= 0
        return (
          <g key={point.key}>
            <rect
              x={x}
              y={barY}
              width={barW}
              height={barH}
              rx={4}
              fill={positive ? 'var(--green)' : 'var(--red)'}
              className="chart-bar"
            >
              <title>
                {point.label} savings: {formatINR(point.savings)}
              </title>
            </rect>
            <text
              x={x + barW / 2}
              y={height - 8}
              textAnchor="middle"
              className="chart-axis-text chart-axis-month"
              style={{ display: index % labelEvery === 0 || index === points.length - 1 ? undefined : 'none' }}
            >
              {point.label}
            </text>
          </g>
        )
      })}
    </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sparkline                                                           */
/* ------------------------------------------------------------------ */

export function Sparkline({
  values,
  width = 180,
  height = 52,
}: {
  values: number[]
  width?: number
  height?: number
}) {
  const gradientId = `spark-${useId().replace(/:/g, '')}`
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const pad = 5
  const coords = values.map((value, index) => ({
    x: pad + (index / (values.length - 1)) * (width - pad * 2),
    y: height - pad - ((value - min) / range) * (height - pad * 2),
  }))
  const line = smoothPath(coords)
  const area = `${line} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`
  const last = coords[coords.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className="sparkline"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r="2.8" fill="currentColor" />
    </svg>
  )
}
