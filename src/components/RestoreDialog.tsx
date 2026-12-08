import { useState } from 'react'
import { ArrowsLeftRight, Warning, X } from '@phosphor-icons/react'
import type { AppData } from '../types'
import type { BackupValidation } from '../lib/backup'
import { useUI } from '../store/UIContext'
import { formatDateTime } from '../lib/date'
import { Modal } from './Modal'

type RestoreMode = 'merge' | 'replace'

interface RestoreDialogProps {
  validation: BackupValidation
  onClose: () => void
  onRestore: (mode: RestoreMode, data: AppData) => void
}

export function RestoreDialog({ validation, onClose, onRestore }: RestoreDialogProps) {
  const { confirm } = useUI()
  const [mode, setMode] = useState<RestoreMode>('merge')
  const counts = validation.meta?.counts
  const data = validation.data

  const handleRestore = async () => {
    if (!data) return
    if (mode === 'replace') {
      const ok = await confirm({
        title: 'Replace everything on this device?',
        description:
          'Your current transactions, categories, payment methods, budgets and settings will be replaced by the backup. This cannot be undone.',
        confirmLabel: 'Replace with backup',
        danger: true,
      })
      if (!ok) return
    }
    onRestore(mode, data)
  }

  return (
    <Modal open onClose={onClose} labelledBy="restore-title" className="modal-md">
      <header className="modal-header">
        <div>
          <h2 className="modal-title" id="restore-title">
            Restore backup
          </h2>
          <p className="modal-subtitle">
            {validation.meta?.exportedAt
              ? `Exported ${formatDateTime(validation.meta.exportedAt)}`
              : 'PaisaLeaf backup file'}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} weight="bold" />
        </button>
      </header>

      <div className="editor-body">
        {counts && (
          <div className="restore-counts">
            <div>
              <strong>{counts.transactions}</strong>
              <span>transactions</span>
            </div>
            <div>
              <strong>{counts.expenseCategories + counts.incomeCategories}</strong>
              <span>categories</span>
            </div>
            <div>
              <strong>{counts.paymentMethods}</strong>
              <span>payment methods</span>
            </div>
            <div>
              <strong>{counts.budgets}</strong>
              <span>budgeted months</span>
            </div>
          </div>
        )}

        {validation.warnings.length > 0 && (
          <div className="restore-warnings" role="status">
            <Warning size={16} weight="fill" aria-hidden="true" />
            <div>
              <strong>{validation.warnings.length} records were adjusted or skipped</strong>
              <ul>
                {validation.warnings.slice(0, 5).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
              {validation.warnings.length > 5 && (
                <small>And {validation.warnings.length - 5} more.</small>
              )}
            </div>
          </div>
        )}

        <fieldset className="restore-modes">
          <legend>How should this backup be applied?</legend>
          <label className="restore-mode" data-selected={mode === 'merge'}>
            <input
              type="radio"
              name="restore-mode"
              value="merge"
              checked={mode === 'merge'}
              onChange={() => setMode('merge')}
            />
            <span className="restore-mode-mark">
              <ArrowsLeftRight size={18} />
            </span>
            <span>
              <strong>Merge into this ledger</strong>
              <small>
                Keeps everything already here and adds records that are missing. Duplicate
                transactions are skipped, so restoring the same file twice is safe.
              </small>
            </span>
          </label>
          <label className="restore-mode" data-selected={mode === 'replace'}>
            <input
              type="radio"
              name="restore-mode"
              value="replace"
              checked={mode === 'replace'}
              onChange={() => setMode('replace')}
            />
            <span className="restore-mode-mark restore-mode-mark--danger">
              <Warning size={18} />
            </span>
            <span>
              <strong>Replace this device’s data</strong>
              <small>
                Discards the current ledger and uses the backup exactly as exported. You will be
                asked to confirm.
              </small>
            </span>
          </label>
        </fieldset>
      </div>

      <footer className="modal-footer">
        <span className="modal-footnote">Nothing is written until you choose Restore.</span>
        <div className="editor-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={mode === 'replace' ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={handleRestore}
            disabled={!data}
          >
            {mode === 'replace' ? 'Replace data' : 'Merge backup'}
          </button>
        </div>
      </footer>
    </Modal>
  )
}
