import { Trash, Info } from '@phosphor-icons/react'
import { Modal } from './Modal'
import type { ConfirmOptions } from '../store/UIContext'

interface ConfirmDialogProps {
  options: ConfirmOptions
  onResolve: (value: boolean) => void
}

export function ConfirmDialog({ options, onResolve }: ConfirmDialogProps) {
  const {
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    danger = false,
  } = options

  return (
    <Modal
      open
      onClose={() => onResolve(false)}
      labelledBy="confirm-title"
      role="alertdialog"
      className="modal-sm"
    >
      <div className="confirm-body">
        <span className={`confirm-icon${danger ? ' is-danger' : ''}`}>
          {danger ? (
            <Trash size={22} weight="regular" aria-hidden="true" />
          ) : (
            <Info size={22} weight="regular" aria-hidden="true" />
          )}
        </span>
        <div>
          <h2 className="confirm-title" id="confirm-title">
            {title}
          </h2>
          {description && <p className="confirm-copy">{description}</p>}
        </div>
      </div>
      <div className="modal-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onResolve(false)}
          data-autofocus
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => onResolve(true)}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
