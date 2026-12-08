import { useState, type FormEvent } from 'react'
import {
  CloudArrowUp,
  PencilSimple,
  Plus,
  Sun,
  Trash,
  X,
} from '@phosphor-icons/react'
import type { PaymentMethod } from '../types'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { countByPaymentMethod } from '../lib/analytics'
import { pluralize } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { BackupPanel } from '../components/BackupPanel'
import { ProfilePanel } from '../components/ProfilePanel'
import { Logo } from '../components/Logo'
import { Icon, PAYMENT_ICON_OPTIONS, paymentIconFor } from '../components/Icon'

type SettingsTab = 'preferences' | 'backup'

const TABS: { key: SettingsTab; label: string }[] = [
  { key: 'preferences', label: 'Preferences' },
  { key: 'backup', label: 'Backup & restore' },
]

export function Settings() {
  const { data, deletePaymentMethod } = useStore()
  const { toast, confirm } = useUI()
  const [tab, setTab] = useState<SettingsTab>('preferences')
  const [paymentEditing, setPaymentEditing] = useState<PaymentMethod | 'new' | null>(null)

  const handleDeleteMethod = async (method: PaymentMethod) => {
    const used = countByPaymentMethod(data.transactions, method.id)
    const remaining = data.paymentMethods.filter((item) => item.id !== method.id)
    const fallback =
      remaining.find((item) => item.name.toLowerCase() === 'cash') ?? remaining[0]
    const ok = await confirm({
      title: `Delete “${method.name}”?`,
      description:
        used > 0
          ? `${pluralize(used, 'transaction')} will move to ${fallback?.name ?? 'another method'}.`
          : 'This payment method is not used by any transactions yet.',
      confirmLabel: 'Delete method',
      danger: true,
    })
    if (!ok) return
    const result = deletePaymentMethod(method.id)
    if (!result.ok) {
      toast(result.message ?? 'Could not delete payment method.', 'error')
      return
    }
    toast(
      result.moved > 0
        ? `Payment method deleted. ${pluralize(result.moved, 'transaction')} moved to ${result.targetName}.`
        : 'Payment method deleted.',
      'info',
    )
    setPaymentEditing(null)
  }

  return (
    <>
      <PageHeader title="Settings" />

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`settings-tab-${item.key}`}
              aria-selected={active}
              aria-controls={`settings-panel-${item.key}`}
              className="settings-tab"
              data-active={active}
              onClick={() => setTab(item.key)}
            >
              <span className="settings-tab-icon" aria-hidden="true">
                {item.key === 'backup' ? <CloudArrowUp size={18} /> : <Sun size={18} />}
              </span>
              <span>
                <strong>{item.label}</strong>
              </span>
            </button>
          )
        })}
      </div>

      {tab === 'preferences' && (
        <div
          className="settings-grid"
          role="tabpanel"
          id="settings-panel-preferences"
          aria-labelledby="settings-tab-preferences"
        >
          <ProfilePanel />

          <section className="card settings-card settings-card--wide">
            <div className="card-head">
              <div>
                <h2 className="card-title">Payment methods</h2>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPaymentEditing('new')}
              >
                <Plus size={14} />
                Add
              </button>
            </div>
            <div className="payment-method-list">
              {data.paymentMethods.map((method) => (
                <div className="payment-method-row" key={method.id}>
                  <span className="payment-method-icon">
                    <Icon name={method.icon} size={18} />
                  </span>
                  <div className="settings-row-text">
                    <strong>{method.name}</strong>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setPaymentEditing(method)}
                    aria-label={`Edit ${method.name}`}
                  >
                    <PencilSimple size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    onClick={() => handleDeleteMethod(method)}
                    aria-label={`Delete ${method.name}`}
                    disabled={data.paymentMethods.length <= 1}
                  >
                    <Trash size={15} />
                  </button>
                </div>
              ))}
            </div>
            <p className="settings-footnote">
              Deleting a method moves its transactions to Cash, or the next available method.
            </p>
          </section>

          <section className="card settings-card about-card">
            <Logo size={44} showWordmark={false} />
            <div>
              <h2 className="about-name">PaisaLeaf</h2>
              <p className="about-copy">
                A calm, local-first expense tracker for everyday money in India.
                <br />
                Built to be used daily, not admired once.
              </p>
            </div>
          </section>
        </div>
      )}

      {tab === 'backup' && (
        <div
          role="tabpanel"
          id="settings-panel-backup"
          aria-labelledby="settings-tab-backup"
        >
          <BackupPanel />
        </div>
      )}

      {paymentEditing && (
        <PaymentMethodEditor
          initial={paymentEditing === 'new' ? undefined : paymentEditing}
          existing={data.paymentMethods}
          onClose={() => setPaymentEditing(null)}
        />
      )}
    </>
  )
}

interface PaymentMethodEditorProps {
  initial?: PaymentMethod
  existing: PaymentMethod[]
  onClose: () => void
}

function PaymentMethodEditor({ initial, existing, onClose }: PaymentMethodEditorProps) {
  const { addPaymentMethod, updatePaymentMethod } = useStore()
  const { toast } = useUI()
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? 'wallet')
  const [iconTouched, setIconTouched] = useState(Boolean(initial))
  const [error, setError] = useState('')

  const handleNameChange = (value: string) => {
    setName(value)
    setError('')
    if (!iconTouched) setIcon(paymentIconFor(value))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Give this payment method a name.')
      return
    }
    const duplicate = existing.some(
      (method) =>
        method.id !== initial?.id && method.name.trim().toLowerCase() === trimmed.toLowerCase(),
    )
    if (duplicate) {
      setError('This payment method already exists.')
      return
    }
    if (initial) {
      updatePaymentMethod(initial.id, trimmed, icon)
      toast('Payment method updated.')
    } else {
      addPaymentMethod(trimmed, icon)
      toast('Payment method added.')
    }
    onClose()
  }

  return (
    <Modal open onClose={onClose} labelledBy="payment-editor-title" className="modal-sm">
      <form onSubmit={handleSubmit} noValidate>
        <header className="modal-header">
          <div>
            <h2 className="modal-title" id="payment-editor-title">
              {initial ? 'Edit payment method' : 'New payment method'}
            </h2>
            <p className="modal-subtitle">How did the money move?</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="editor-body">
          <div className="field">
            <label htmlFor="payment-name">Name</label>
            <input
              id="payment-name"
              className="input"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              placeholder="e.g. UPI, Wallet, Debit Card"
              maxLength={30}
              data-autofocus
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'payment-name-error' : undefined}
              autoComplete="off"
            />
            {error && (
              <p className="field-error" id="payment-name-error">
                {error}
              </p>
            )}
          </div>

          <div className="field">
            <span className="field-label" id="payment-icon-label">
              Icon
            </span>
            <div className="icon-picker icon-picker--payment" role="group" aria-labelledby="payment-icon-label">
              {PAYMENT_ICON_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className="icon-picker-option"
                  data-selected={icon === option.key}
                  onClick={() => {
                    setIcon(option.key)
                    setIconTouched(true)
                  }}
                  aria-label={option.label}
                  aria-pressed={icon === option.key}
                  title={option.label}
                >
                  <Icon name={option.key} size={19} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="modal-footer">
          <span />
          <div className="editor-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? 'Save changes' : 'Add method'}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}
