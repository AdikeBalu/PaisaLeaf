import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check } from '@phosphor-icons/react'
import type { TransactionDraft, TxType } from '../types'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { parseAmount } from '../lib/format'
import { todayISO } from '../lib/date'
import { Icon } from './Icon'

interface FormErrors {
  name?: string
  amount?: string
  category?: string
  date?: string
}

export function QuickAddTransaction() {
  const { data, addTransaction } = useStore()
  const { toast } = useUI()

  const [type, setType] = useState<TxType>('expense')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(() => todayISO())

  const initialCategories =
    type === 'expense' ? data.expenseCategories : data.incomeCategories
  const rememberedCategory = data.settings.lastCategoryByType?.[type]
  const [categoryId, setCategoryId] = useState(() =>
    initialCategories.some((c) => c.id === rememberedCategory)
      ? (rememberedCategory ?? '')
      : (initialCategories[0]?.id ?? ''),
  )

  const rememberedMethod = data.settings.lastPaymentMethodId
  const [paymentMethodId, setPaymentMethodId] = useState(() =>
    data.paymentMethods.some((m) => m.id === rememberedMethod)
      ? (rememberedMethod ?? '')
      : (data.paymentMethods[0]?.id ?? ''),
  )
  const [notes, setNotes] = useState('')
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
    const preferred = nextCategories.some((c) => c.id === remembered)
      ? remembered
      : nextCategories[0]?.id
    setCategoryId(preferred ?? '')
    clearError('category')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsedAmount = parseAmount(amount)
    const nextErrors: FormErrors = {}

    if (!name.trim()) nextErrors.name = 'Give this transaction a name.'
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0)
      nextErrors.amount = 'Enter an amount greater than zero.'
    if (!categoryId) nextErrors.category = 'Choose a category.'
    if (!date) nextErrors.date = 'Choose a date.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    if (!paymentMethodId) {
      toast('Add a payment method before saving.', 'error')
      return
    }

    const draft: TransactionDraft = {
      type,
      name,
      date,
      amount: parsedAmount,
      categoryId,
      paymentMethodId,
      notes,
    }
    addTransaction(draft)
    toast(type === 'income' ? 'Income added.' : 'Expense added.', 'success')
    setName('')
    setAmount('')
    setNotes('')
    setErrors({})
  }

  return (
    <section className="card quick-add-card desktop-only" aria-labelledby="quick-add-title">
      <form onSubmit={handleSubmit} noValidate className="quick-add-form">
        <div className="quick-add-head">
          <h2 className="card-title" id="quick-add-title">
            Add transaction
          </h2>
          <div className="segmented-control" role="group" aria-label="Transaction type">
            <button
              type="button"
              data-active={type === 'expense'}
              aria-pressed={type === 'expense'}
              onClick={() => switchType('expense')}
            >
              <ArrowDownLeft size={14} weight="bold" />
              Expense
            </button>
            <button
              type="button"
              data-active={type === 'income'}
              aria-pressed={type === 'income'}
              onClick={() => switchType('income')}
            >
              <ArrowUpRight size={14} weight="bold" />
              Income
            </button>
          </div>
        </div>

        <div className="quick-add-top-row">
          <div className="field">
            <label htmlFor="qa-name">Name</label>
            <input
              id="qa-name"
              className="input"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                clearError('name')
              }}
              placeholder={type === 'income' ? 'e.g. Monthly salary' : 'e.g. BigBasket groceries'}
              maxLength={80}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'qa-name-error' : undefined}
              autoComplete="off"
            />
            {errors.name && (
              <p className="field-error" id="qa-name-error">
                {errors.name}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="qa-amount">Amount</label>
            <div className="amount-field" data-type={type}>
              <span className="amount-symbol">₹</span>
              <input
                id="qa-amount"
                className="input amount-input"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value)
                  clearError('amount')
                }}
                inputMode="decimal"
                placeholder="0"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'qa-amount-error' : undefined}
                autoComplete="off"
              />
            </div>
            {errors.amount && (
              <p className="field-error" id="qa-amount-error">
                {errors.amount}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="qa-date">Date</label>
            <input
              id="qa-date"
              type="date"
              className="input"
              value={date}
              onClick={(event) => {
                try {
                  event.currentTarget.showPicker?.()
                } catch {
                  // Ignore if browser blocks programmatic showPicker
                }
              }}
              onChange={(event) => {
                setDate(event.target.value)
                clearError('date')
              }}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'qa-date-error' : undefined}
            />
            {errors.date && (
              <p className="field-error" id="qa-date-error">
                {errors.date}
              </p>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label" id="qa-category-label">
            Category
          </span>
          <div
            className="category-picker-grid quick-add-categories"
            role="group"
            aria-labelledby="qa-category-label"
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
                    <Icon name={category.icon} size={16} />
                  </span>
                  <span className="category-option-label">{category.name}</span>
                  {selected && (
                    <span className="category-option-check">
                      <Check size={10} weight="bold" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {errors.category && <p className="field-error">{errors.category}</p>}
        </div>

        <div className="field">
          <span className="field-label" id="qa-payment-label">
            Payment method
          </span>
          <div className="payment-options" role="group" aria-labelledby="qa-payment-label">
            {data.paymentMethods.map((method) => (
              <button
                key={method.id}
                type="button"
                className="payment-option"
                data-selected={method.id === paymentMethodId}
                onClick={() => setPaymentMethodId(method.id)}
                aria-pressed={method.id === paymentMethodId}
              >
                <Icon name={method.icon} size={16} />
                {method.name}
              </button>
            ))}
          </div>
        </div>

        <div className="quick-add-foot">
          <input
            id="qa-notes"
            className="input"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Notes (optional)"
            aria-label="Notes"
            maxLength={240}
          />
          <button type="submit" className="btn btn-primary quick-add-save">
            Save
          </button>
        </div>
      </form>
    </section>
  )
}
