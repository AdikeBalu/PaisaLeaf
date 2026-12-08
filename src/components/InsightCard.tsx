import type { CSSProperties, ReactNode } from 'react'
import {
  ArrowUpRight,
  CaretRight,
  CheckCircle,
  Info,
  Lightbulb,
  Warning,
} from '@phosphor-icons/react'
import type { Insight, InsightTone } from '../lib/insights'

interface ToneStyle {
  icon: ReactNode
  label: string
}

const TONE: Record<InsightTone, ToneStyle> = {
  positive: { icon: <CheckCircle size={18} weight="fill" />, label: 'Working well' },
  warning: { icon: <Warning size={18} weight="fill" />, label: 'Worth a look' },
  critical: { icon: <Warning size={18} weight="fill" />, label: 'Needs attention' },
  neutral: { icon: <Lightbulb size={18} weight="fill" />, label: 'Pattern' },
}

interface InsightCardProps {
  insight: Insight
  compact?: boolean
  style?: CSSProperties
}

export function InsightCard({ insight, compact = false, style }: InsightCardProps) {
  const tone = TONE[insight.tone]
  return (
    <article
      className="insight-card"
      data-tone={insight.tone}
      data-category={insight.category}
      data-compact={compact}
      style={style}
    >
      <header className="insight-head">
        <span className="insight-icon" aria-hidden="true">
          {tone.icon}
        </span>
        <span className="insight-tone">{tone.label}</span>
        {insight.metric && <span className="insight-metric">{insight.metric}</span>}
      </header>
      <h3 className="insight-title">{insight.title}</h3>
      <p className="insight-detail">{insight.detail}</p>
      {!compact && insight.comparison && (
        <p className="insight-comparison">{insight.comparison}</p>
      )}
      {!compact && insight.suggestion && (
        <p className="insight-suggestion">
          <Info size={14} aria-hidden="true" />
          {insight.suggestion}
        </p>
      )}
      {insight.actionHref && insight.actionLabel && (
        <a className="insight-action" href={insight.actionHref}>
          {insight.actionLabel}
          {insight.actionHref.startsWith('#/') ? (
            <CaretRight size={13} weight="bold" />
          ) : (
            <ArrowUpRight size={13} weight="bold" />
          )}
        </a>
      )}
    </article>
  )
}

export function InsightEmpty({ message }: { message: string }) {
  return (
    <div className="insight-empty">
      <span className="insight-empty-icon">
        <Lightbulb size={20} />
      </span>
      <div>
        <strong>Insights will appear here</strong>
        <p>{message}</p>
      </div>
    </div>
  )
}
