import { useMemo, useState } from 'react'
import { CaretDown, Check, Warning, X } from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  analyzeRows,
  applyImport,
  guessMapping,
  IMPORT_FIELDS,
  mappingIsUsable,
  type ImportMapping,
} from '../lib/import'
import { formatDate } from '../lib/date'
import { formatINR, pluralize } from '../lib/format'
import { Modal } from './Modal'

interface ImportWizardProps {
  fileName: string
  rows: string[][]
  onClose: () => void
}

export function ImportWizard({ fileName, rows, onClose }: ImportWizardProps) {
  const { data, replaceData } = useStore()
  const { toast } = useUI()
  const headers = rows[0] ?? []
  const [mapping, setMapping] = useState<ImportMapping>(() => guessMapping(headers))

  const preview = useMemo(
    () => analyzeRows(rows, mapping, data),
    [rows, mapping, data],
  )
  const usable = mappingIsUsable(mapping)
  const sample = preview.rows.slice(0, 8)

  const setColumn = (key: keyof ImportMapping, value: number) => {
    setMapping((prev) => ({ ...prev, [key]: value }))
  }

  const handleImport = () => {
    const result = applyImport(data, preview)
    replaceData(result.data)
    toast(
      `Imported ${pluralize(result.stats.transactionsAdded, 'transaction')}${
        preview.duplicates > 0 ? `, skipped ${preview.duplicates} duplicates` : ''
      }.`,
    )
    onClose()
  }

  return (
    <Modal open onClose={onClose} labelledBy="import-title" className="modal-lg">
      <header className="modal-header">
        <div>
          <h2 className="modal-title" id="import-title">
            Import transactions
          </h2>
          <p className="modal-subtitle">{fileName}</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} weight="bold" />
        </button>
      </header>

      <div className="editor-body import-body">
        {rows.length === 0 || headers.length === 0 ? (
          <div className="import-alert" data-tone="error">
            <Warning size={16} weight="fill" />
            <p>This file has no rows. Choose a CSV or XLSX file with a header row.</p>
          </div>
        ) : (
          <>
            <section className="import-section">
              <h3 className="import-heading">Match your columns</h3>
              <p className="import-copy">
                PaisaLeaf guessed these from the header row. Date, description and an amount column
                are required.
              </p>
              <div className="import-mapping">
                {IMPORT_FIELDS.map((field) => (
                  <div className="field" key={field.key}>
                    <label htmlFor={`import-map-${field.key}`}>
                      {field.label}
                      {field.required && <span className="required-mark"> *</span>}
                    </label>
                    <div className="select-field">
                      <select
                        id={`import-map-${field.key}`}
                        className="input select"
                        value={mapping[field.key]}
                        onChange={(event) => setColumn(field.key, Number(event.target.value))}
                      >
                        <option value={-1}>Not mapped</option>
                        {headers.map((header, index) => (
                          <option key={`${header}-${index}`} value={index}>
                            {header || `Column ${index + 1}`}
                          </option>
                        ))}
                      </select>
                      <CaretDown size={15} aria-hidden="true" />
                    </div>
                    {field.hint && <small className="field-hint">{field.hint}</small>}
                  </div>
                ))}
              </div>
            </section>

            <section className="import-section">
              <div className="import-summary">
                <div data-tone="good">
                  <strong>{preview.ready}</strong>
                  <span>ready</span>
                </div>
                <div data-tone="neutral">
                  <strong>{preview.duplicates}</strong>
                  <span>duplicates</span>
                </div>
                <div data-tone={preview.invalid > 0 ? 'error' : 'neutral'}>
                  <strong>{preview.invalid}</strong>
                  <span>skipped</span>
                </div>
                {preview.categories.length > 0 && (
                  <div data-tone="neutral">
                    <strong>{preview.categories.length}</strong>
                    <span>new categories</span>
                  </div>
                )}
                {preview.paymentMethods.length > 0 && (
                  <div data-tone="neutral">
                    <strong>{preview.paymentMethods.length}</strong>
                    <span>new methods</span>
                  </div>
                )}
              </div>

              {!usable && (
                <div className="import-alert" data-tone="error" role="alert">
                  <Warning size={16} weight="fill" />
                  <p>
                    Map a date column, a description column, and at least one amount, debit or
                    credit column.
                  </p>
                </div>
              )}

              {sample.length > 0 && (
                <div className="import-preview-wrap">
                  <table className="import-preview">
                    <caption>First {sample.length} rows</caption>
                    <thead>
                      <tr>
                        <th scope="col">Row</th>
                        <th scope="col">Date</th>
                        <th scope="col">Description</th>
                        <th scope="col">Type</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sample.map((row) => (
                        <tr key={row.rowNumber} data-status={row.status}>
                          <td>{row.rowNumber}</td>
                          <td>
                            {row.transaction
                              ? formatDate(row.transaction.date, {
                                  format: data.profile.dateFormat,
                                })
                              : '—'}
                          </td>
                          <td className="import-name">
                            {row.transaction?.name ?? row.values[Math.max(mapping.name, 0)] ?? '—'}
                          </td>
                          <td>{row.transaction?.type ?? '—'}</td>
                          <td>
                            {row.transaction ? formatINR(row.transaction.amount) : '—'}
                          </td>
                          <td>
                            {row.status === 'ready' ? (
                              <span className="import-status" data-status="ready">
                                <Check size={12} weight="bold" /> Ready
                              </span>
                            ) : row.status === 'duplicate' ? (
                              <span className="import-status" data-status="duplicate">
                                Skipped duplicate
                              </span>
                            ) : (
                              <span className="import-status" data-status="invalid">
                                {row.reason}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.rows.length > sample.length && (
                    <p className="import-more">
                      And {preview.rows.length - sample.length} more rows will be checked when you
                      import.
                    </p>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <footer className="modal-footer">
        <span className="modal-footnote">
          {usable
            ? `${pluralize(preview.ready, 'transaction')} will be added. Nothing is overwritten.`
            : 'Adjust the column mapping to continue.'}
        </span>
        <div className="editor-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleImport}
            disabled={!usable || preview.ready === 0}
          >
            Import {preview.ready > 0 ? preview.ready : ''} transactions
          </button>
        </div>
      </footer>
    </Modal>
  )
}
