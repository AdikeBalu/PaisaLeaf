import { Check, Trash } from '@phosphor-icons/react'
import type { Category, DateFormat, PaymentMethod, Transaction } from '../types'
import { formatDate } from '../lib/date'
import { formatINR } from '../lib/format'
import { Icon } from './Icon'

interface TransactionRowProps {
  transaction: Transaction
  category?: Category
  method?: PaymentMethod
  showDate?: boolean
  dateFormat?: DateFormat
  onEdit?: (transaction: Transaction) => void
  onDelete?: (transaction: Transaction) => void
  selected?: boolean
  onSelect?: (transaction: Transaction) => void
  variant?: 'row' | 'card'
}

export function TransactionRow({
  transaction,
  category,
  method,
  showDate = false,
  dateFormat = 'd-mmm-yyyy',
  onEdit,
  onDelete,
  selected = false,
  onSelect,
  variant = 'row',
}: TransactionRowProps) {
  const income = transaction.type === 'income'
  const color = category?.color ?? '#8C9A8F'
  const meta = [category?.name ?? 'Uncategorized', method?.name].filter(Boolean).join(' · ')

  const amount = (
    <span className={`tx-amount ${income ? 'is-income' : 'is-expense'}`}>
      {income ? '+' : '−'}
      {formatINR(transaction.amount)}
    </span>
  )

  const icon = (
    <span
      className="tx-icon"
      style={{
        color,
        background: `color-mix(in srgb, ${color} 13%, transparent)`,
      }}
    >
      <Icon name={category?.icon ?? 'other'} size={19} />
    </span>
  )

  const metaLine = (
    <span className="tx-meta">
      {meta}
      {transaction.notes && <span className="tx-note-dot" aria-hidden="true" />}
      {transaction.notes && <span className="tx-note">{transaction.notes}</span>}
    </span>
  )

  const check = (
    <span className="tx-check" data-checked={selected} aria-hidden="true">
      {selected && <Check size={12} weight="bold" />}
    </span>
  )

  const content = (
    <>
      {icon}
      <span className="tx-main-text">
        <span className="tx-name">{transaction.name}</span>
        {metaLine}
      </span>
      <span className="tx-right">
        {amount}
        {showDate && (
          <span className="tx-date">
            {formatDate(transaction.date, { year: false, format: dateFormat })}
          </span>
        )}
      </span>
    </>
  )

  const cardContent = (
    <>
      <span className="tx-card-head">
        {icon}
        {onSelect && check}
      </span>
      <span className="tx-card-name">{transaction.name}</span>
      {metaLine}
      {amount}
    </>
  )

  if (variant === 'card') {
    return (
      <div className="tx-card" data-selected={selected || undefined}>
        {onSelect ? (
          <button
            type="button"
            className="tx-card-main"
            onClick={() => onSelect(transaction)}
            aria-pressed={selected}
            aria-label={`${selected ? 'Deselect' : 'Select'} ${transaction.name}`}
          >
            {cardContent}
          </button>
        ) : onEdit ? (
          <button type="button" className="tx-card-main" onClick={() => onEdit(transaction)}>
            {cardContent}
          </button>
        ) : (
          <div className="tx-card-main tx-row-main--static">{cardContent}</div>
        )}
        {onDelete && (
          <button
            type="button"
            className="icon-btn tx-delete tx-card-delete"
            onClick={() => onDelete(transaction)}
            aria-label={`Delete ${transaction.name}`}
            title="Delete transaction"
          >
            <Trash size={15} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="tx-row" data-selected={selected || undefined}>
      {onSelect ? (
        <button
          type="button"
          className="tx-row-main"
          onClick={() => onSelect(transaction)}
          aria-pressed={selected}
          aria-label={`${selected ? 'Deselect' : 'Select'} ${transaction.name}`}
        >
          {check}
          {content}
        </button>
      ) : onEdit ? (
        <button type="button" className="tx-row-main" onClick={() => onEdit(transaction)}>
          {content}
        </button>
      ) : (
        <div className="tx-row-main tx-row-main--static">{content}</div>
      )}
      {onDelete && (
        <button
          type="button"
          className="icon-btn tx-delete"
          onClick={() => onDelete(transaction)}
          aria-label={`Delete ${transaction.name}`}
          title="Delete transaction"
        >
          <Trash size={15} />
        </button>
      )}
    </div>
  )
}
