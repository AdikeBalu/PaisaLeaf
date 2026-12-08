import { useState, type FormEvent } from 'react'
import { Sparkle, Trash, X } from '@phosphor-icons/react'
import { Modal } from './Modal'
import { amountInputValue, formatINR, parseAmount, pluralize } from '../lib/format'
import type { CategoryLimitSuggestion } from '../lib/insights'

interface BudgetEditorProps {
  title: string
  description: string
  initialAmount: number
  suggestion?: CategoryLimitSuggestion
  onSave: (amount: number) => void
  onRemove?: () => void
  onClose: () => void
}

export function BudgetEditor({
  title,
  description,
  initialAmount,
  suggestion,
  onSave,
  onRemove,
  onClose,
}: BudgetEditorProps) {
  const [amount, setAmount] = useState(amountInputValue(initialAmount))
  const [error, setError] = useState('')

  const applySuggestion = () => {
    if (!suggestion) return
    setAmount(amountInputValue(suggestion.suggested))
    setError('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(amount)
    if (parsed <= 0) {
      setError('Enter a budget greater than zero.')
      return
    }
    onSave(parsed)
  }

  return (
    <Modal open onClose={onClose} labelledBy="budget-editor-title" className="modal-sm">
      <form onSubmit={handleSubmit} noValidate>
        <header className="modal-header">
          <div>
            <h2 className="modal-title" id="budget-editor-title">
              {title}
            </h2>
            <p className="modal-subtitle">{description}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="budget-editor-body">
          <div className="field">
            <label htmlFor="budget-amount">Monthly limit</label>
            <div className="amount-field" data-type="income">
              <span className="amount-symbol">₹</span>
              <input
                id="budget-amount"
                className="input amount-input"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value)
                  setError('')
                }}
                inputMode="decimal"
                placeholder="0"
                data-autofocus
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'budget-amount-error' : 'budget-amount-hint'}
                autoComplete="off"
              />
            </div>
            {error ? (
              <p className="field-error" id="budget-amount-error">
                {error}
              </p>
            ) : (
              <p className="field-hint" id="budget-amount-hint">
                You can change this anytime. It only applies to this month.
              </p>
            )}
          </div>

          {suggestion && (
            <div className="budget-suggestion">
              <div className="budget-suggestion-copy">
                <span className="budget-suggestion-label">
                  <Sparkle size={14} weight="fill" />
                  Suggested from your history
                </span>
                <p>
                  You averaged <strong>{formatINR(Math.round(suggestion.average))}</strong> a month
                  on this category across the last {pluralize(suggestion.months, 'month')}.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={applySuggestion}>
                Use {formatINR(suggestion.suggested)}
              </button>
            </div>
          )}
        </div>

        <footer className="modal-footer">
          {onRemove ? (
            <button type="button" className="btn btn-ghost-danger" onClick={onRemove}>
              <Trash size={16} />
              Remove
            </button>
          ) : (
            <span />
          )}
          <div className="editor-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save budget
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}
