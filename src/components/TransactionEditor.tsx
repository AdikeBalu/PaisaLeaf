import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Trash,
  X,
} from '@phosphor-icons/react'
import type { Transaction, TransactionDraft, TxType } from '../types'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { amountInputValue, parseAmount } from '../lib/format'
import { todayISO } from '../lib/date'
import { Modal } from './Modal'
import { Icon } from './Icon'

interface TransactionEditorProps {
  initial?: Transaction
  defaults?: Partial<TransactionDraft>
  onClose: () => void
}

interface FormErrors {
  name?: string
  amount?: string
  category?: string
  date?: string
}

export function TransactionEditor({ initial, defaults, onClose }: TransactionEditorProps) {
  const { data, addTransaction, updateTransaction, deleteTransaction } = useStore()
  const { toast, confirm, openTransactionEditor } = useUI()

  const initialType: TxType = initial?.type ?? defaults?.type ?? 'expense'
  const initialCategories =
    initialType === 'expense' ? data.expenseCategories : data.incomeCategories

  const [type, setType] = useState<TxType>(initialType)
  const [name, setName] = useState(initial?.name ?? defaults?.name ?? '')
  const [amount, setAmount] = useState(
    initial ? amountInputValue(initial.amount) : defaults?.amount ? amountInputValue(defaults.amount) : '',
  )
  const [date, setDate] = useState(initial?.date ?? defaults?.date ?? todayISO())
  const initialCategoryId =
    initial?.categoryId ??
    defaults?.categoryId ??
    data.settings.lastCategoryByType?.[initialType] ??
    initialCategories[0]?.id ??
    ''
  const [categoryId, setCategoryId] = useState(
    initialCategories.some((category) => category.id === initialCategoryId)
      ? initialCategoryId
      : (initialCategories[0]?.id ?? ''),
  )
  const initialMethodId =
    initial?.paymentMethodId ??
    defaults?.paymentMethodId ??
    data.settings.lastPaymentMethodId ??
    data.paymentMethods[0]?.id ??
    ''
  const [paymentMethodId, setPaymentMethodId] = useState(
    data.paymentMethods.some((method) => method.id === initialMethodId)
      ? initialMethodId
      : (data.paymentMethods[0]?.id ?? ''),
  )
  const [notes, setNotes] = useState(initial?.notes ?? defaults?.notes ?? '')
  const [errors, setErrors] = useState<FormErrors>({})

  const categories = type === 'expense' ? data.expenseCategories : data.incomeCategories
  const categoryUsage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const tx of data.transactions) {
      if (tx.type !== type) continue
      counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1)
    }
    return counts
  }, [data.transactions, type])
  const orderedCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => (categoryUsage.get(b.id) ?? 0) - (categoryUsage.get(a.id) ?? 0),
      ),
    [categories, categoryUsage],
  )
  const activeCategory = useMemo(
    () => categories.find((category) => category.id === categoryId),
    [categories, categoryId],
  )

  const clearError = (field: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const switchType = (nextType: TxType) => {
    if (nextType === type) return
    setType(nextType)
    const nextCategories =
      nextType === 'expense' ? data.expenseCategories : data.incomeCategories
    const remembered = data.settings.lastCategoryByType?.[nextType]
    const preferred = nextCategories.some((category) => category.id === remembered)
      ? remembered
      : nextCategories[0]?.id
    setCategoryId(preferred ?? '')
    clearError('category')
  }

  const buildDraft = (): TransactionDraft | null => {
    const parsedAmount = parseAmount(amount)
    const nextErrors: FormErrors = {}

    if (!name.trim()) nextErrors.name = 'Give this transaction a name.'
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0)
      nextErrors.amount = 'Enter an amount greater than zero.'
    if (!categoryId) nextErrors.category = 'Choose a category.'
    if (!date) nextErrors.date = 'Choose a date.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return null
    if (!paymentMethodId) {
      toast('Add a payment method before saving.', 'error')
      return null
    }

    return {
      type,
      name,
      date,
      amount: parsedAmount,
      categoryId,
      paymentMethodId,
      notes,
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const draft = buildDraft()
    if (!draft) return

    if (initial) {
      updateTransaction(initial.id, draft)
      toast('Transaction updated.', 'success')
    } else {
      addTransaction(draft)
      toast(type === 'income' ? 'Income added.' : 'Expense added.', 'success')
    }
    onClose()
  }

  const handleDuplicate = () => {
    if (!initial) return
    const draft = buildDraft()
    if (!draft) return
    openTransactionEditor(null, draft)
  }

  const handleDelete = async () => {
    if (!initial) return
    const ok = await confirm({
      title: 'Delete this transaction?',
      description: `“${initial.name}” will be removed from your records.`,
      confirmLabel: 'Delete transaction',
      danger: true,
    })
    if (!ok) return
    deleteTransaction(initial.id)
    toast('Transaction deleted.', 'info')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy="tx-editor-title"
      className="tx-editor"
    >
      <form onSubmit={handleSubmit} noValidate>
        <header className="modal-header">
          <h2 className="modal-title" id="tx-editor-title">
            {initial ? 'Edit transaction' : 'New transaction'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="type-toggle" role="group" aria-label="Transaction type">
          <button
            type="button"
            className="type-toggle-option"
            data-active={type === 'expense'}
            data-type="expense"
            aria-pressed={type === 'expense'}
            onClick={() => switchType('expense')}
          >
            <ArrowDownLeft size={17} weight="bold" />
            Expense
          </button>
          <button
            type="button"
            className="type-toggle-option"
            data-active={type === 'income'}
            data-type="income"
            aria-pressed={type === 'income'}
            onClick={() => switchType('income')}
          >
            <ArrowUpRight size={17} weight="bold" />
            Income
          </button>
        </div>

        <div className="editor-body">
          <div className="form-grid">
            <div className="field field-full">
              <label htmlFor="tx-name">Name</label>
              <input
                id="tx-name"
                className="input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  clearError('name')
                }}
                placeholder={type === 'income' ? 'e.g. October salary' : 'e.g. BigBasket groceries'}
                maxLength={80}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'tx-name-error' : undefined}
                data-autofocus
                autoComplete="off"
              />
              {errors.name && (
                <p className="field-error" id="tx-name-error">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="tx-amount">Amount</label>
              <div className="amount-field" data-type={type}>
                <span className="amount-symbol">₹</span>
                <input
                  id="tx-amount"
                  className="input amount-input"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value)
                    clearError('amount')
                  }}
                  inputMode="decimal"
                  placeholder="0"
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={errors.amount ? 'tx-amount-error' : undefined}
                  autoComplete="off"
                />
              </div>
              {errors.amount && (
                <p className="field-error" id="tx-amount-error">
                  {errors.amount}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="tx-date">Date</label>
              <input
                id="tx-date"
                type="date"
                className="input"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value)
                  clearError('date')
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'tx-date-error' : undefined}
              />
              {errors.date && (
                <p className="field-error" id="tx-date-error">
                  {errors.date}
                </p>
              )}
            </div>

            <div className="field field-full">
              <div className="label-row">
                <span className="field-label" id="tx-category-label">
                  Category
                </span>
                {activeCategory && (
                  <span className="field-hint">
                    <span
                      className="legend-dot"
                      style={{ background: activeCategory.color }}
                    />
                    {activeCategory.name}
                  </span>
                )}
              </div>
              <div
                className="category-picker-grid"
                role="group"
                aria-labelledby="tx-category-label"
              >
                {orderedCategories.map((category) => {
                  const selected = category.id === categoryId
                  return (
                    <button
                      key={category.id}
                      type="button"
                      className="category-option"
                      data-selected={selected}
                      onClick={() => {
                        setCategoryId(category.id)
                        clearError('category')
                      }}
                      aria-pressed={selected}
                      style={{ '--cat-color': category.color } as CSSProperties}
                    >
                      <span className="category-option-icon">
                        <Icon name={category.icon} size={18} />
                      </span>
                      <span className="category-option-label">{category.name}</span>
                      {selected && (
                        <span className="category-option-check">
                          <Check size={11} weight="bold" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {errors.category && <p className="field-error">{errors.category}</p>}
            </div>

            <div className="field field-full">
              <span className="field-label" id="tx-payment-label">
                Payment method
              </span>
              <div
                className="payment-options"
                role="group"
                aria-labelledby="tx-payment-label"
              >
                {data.paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    className="payment-option"
                    data-selected={method.id === paymentMethodId}
                    onClick={() => setPaymentMethodId(method.id)}
                    aria-pressed={method.id === paymentMethodId}
                  >
                    <Icon name={method.icon} size={17} />
                    {method.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="field field-full">
              <label htmlFor="tx-notes">Notes</label>
              <textarea
                id="tx-notes"
                className="input textarea"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Anything worth remembering"
                rows={3}
                maxLength={240}
              />
            </div>
          </div>
        </div>

        <footer className="modal-footer editor-footer">
          {initial ? (
            <div className="editor-secondary-actions">
              <button type="button" className="btn btn-ghost-danger" onClick={handleDelete}>
                <Trash size={16} />
                Delete
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleDuplicate}>
                <Copy size={16} />
                Duplicate
              </button>
            </div>
          ) : (
            <span />
          )}
          <div className="editor-actions">
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}
