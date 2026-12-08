import { useEffect } from 'react'
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react'
import type { ToastTone } from '../store/UIContext'

interface ToastItem {
  id: string
  message: string
  tone: ToastTone
}

interface ToastsProps {
  items: ToastItem[]
  onDismiss: (id: string) => void
}

export function Toasts({ items, onDismiss }: ToastsProps) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <Toast key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </div>
  )
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(item.id), 4200)
    return () => window.clearTimeout(timer)
  }, [item.id, onDismiss])

  const ToneIcon =
    item.tone === 'error' ? WarningCircle : item.tone === 'info' ? Info : CheckCircle

  return (
    <div className="toast" data-tone={item.tone} role="status">
      <ToneIcon size={19} weight="fill" aria-hidden="true" />
      <span>{item.message}</span>
      <button
        type="button"
        className="toast-close"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
      >
        <X size={14} weight="bold" />
      </button>
    </div>
  )
}
