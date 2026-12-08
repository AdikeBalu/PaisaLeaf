import { useMemo, useState } from 'react'
import {
  CircleNotch,
  DownloadSimple,
  HardDrives,
  ShieldCheck,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  backupFileName,
  buildBackup,
  mergeData,
  parseBackupText,
  serializeBackup,
  type BackupValidation,
} from '../lib/backup'
import { downloadText, formatBytes, readFileAsText } from '../lib/download'
import { exportCsv, exportXlsx } from '../lib/xlsx'
import { countSampleData } from '../lib/data'
import { storedBytes } from '../lib/storage'
import { formatDateTime } from '../lib/date'
import { pluralize } from '../lib/format'
import { FileDrop } from './FileDrop'
import { RestoreDialog } from './RestoreDialog'
import { Icon } from './Icon'

import type { BackupSchedule } from '../types'
import type { AutoBackupEntry } from '../lib/db'

type ExportFormat = 'json' | 'csv' | 'xlsx'

const SCHEDULE_OPTIONS: { key: BackupSchedule; label: string }[] = [
  { key: 'manual', label: 'Manual' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
]

const EXPORT_FORMATS: Record<
  ExportFormat,
  { label: string; note: string; actionLabel: string }
> = {
  json: {
    label: 'JSON',
    note: 'Restorable Full Backup',
    actionLabel: 'Download backup',
  },
  csv: {
    label: 'CSV',
    note: 'Transactions Only',
    actionLabel: 'Export CSV',
  },
  xlsx: {
    label: 'XLSX',
    note: 'Transactions Only',
    actionLabel: 'Export Excel',
  },
}

export function BackupPanel() {
  const { data, autoBackups, setBackupSchedule, replaceData, markBackup, clearSample, resetAll } =
    useStore()
  const { toast, confirm } = useUI()
  const [busy, setBusy] = useState<string | null>(null)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json')
  const [restore, setRestore] = useState<BackupValidation | null>(null)
  const [restoreErrors, setRestoreErrors] = useState<string[]>([])

  const sample = useMemo(() => countSampleData(data), [data])
  const bytes = useMemo(() => storedBytes(data), [data])

  const run = async (key: string, action: () => Promise<void> | void) => {
    setBusy(key)
    try {
      await action()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Something went wrong.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const handleJsonBackup = () =>
    run('json', () => {
      const payload = buildBackup(data)
      const text = serializeBackup(payload)
      const size = new Blob([text]).size
      downloadText(backupFileName(), text, 'application/json')
      markBackup('local', size)
      toast(`Backup downloaded (${formatBytes(size)}).`)
    })

  const handleCsvExport = () =>
    run('csv', () => {
      exportCsv(data)
      toast('Transactions exported as CSV.')
    })

  const handleXlsxExport = () =>
    run('xlsx', async () => {
      await exportXlsx(data)
      toast('Workbook exported with a Summary sheet.')
    })

  const handleRestoreFile = (file: File) =>
    run('restore', async () => {
      setRestoreErrors([])
      if (file.size > 25 * 1024 * 1024) {
        setRestoreErrors(['That file is larger than 25 MB and was not opened.'])
        return
      }
      const text = await readFileAsText(file)
      const validation = parseBackupText(text)
      if (!validation.ok || !validation.data) {
        setRestoreErrors(validation.errors.length > 0 ? validation.errors : ['This backup could not be read.'])
        toast('That file is not a valid PaisaLeaf backup.', 'error')
        return
      }
      setRestore(validation)
    })

  const handleRestore = (mode: 'merge' | 'replace', incoming: BackupValidation['data']) => {
    if (!incoming) return
    if (mode === 'replace') {
      replaceData(incoming)
      markBackup('restore')
      toast('Backup restored. This device now matches the file.', 'info')
    } else {
      const merged = mergeData(data, incoming)
      replaceData(merged.data)
      markBackup('restore')
      const { stats } = merged
      toast(
        `Restored ${pluralize(stats.transactionsAdded, 'transaction')}${
          stats.transactionsSkipped > 0
            ? `, skipped ${stats.transactionsSkipped} duplicate${stats.transactionsSkipped === 1 ? '' : 's'}`
            : ''
        }.`,
        'info',
      )
    }
    setRestore(null)
  }

  const handleClearSample = async () => {
    if (sample.transactions === 0 && sample.budgets === 0) {
      toast('There is no sample data left to clear.', 'info')
      return
    }
    const ok = await confirm({
      title: 'Clear sample data?',
      description: `This removes ${pluralize(sample.transactions, 'sample transaction')} and sample budgets. Your own records stay exactly as they are.`,
      confirmLabel: 'Clear sample data',
      danger: true,
    })
    if (!ok) return
    const removed = clearSample()
    toast(
      removed > 0
        ? `Cleared ${pluralize(removed, 'sample transaction')}.`
        : 'Sample budgets cleared.',
      'info',
    )
  }

  const handleReset = async () => {
    const ok = await confirm({
      title: 'Erase everything?',
      description:
        'Every transaction, budget and custom category will be removed from this device. Categories and payment methods return to their defaults. Download a backup first if you might want this data later.',
      confirmLabel: 'Erase all data',
      danger: true,
    })
    if (!ok) return
    resetAll()
    toast('All data erased. Starting fresh.', 'info')
  }

  const handleExport = () => {
    if (exportFormat === 'csv') return handleCsvExport()
    if (exportFormat === 'xlsx') return handleXlsxExport()
    return handleJsonBackup()
  }

  const activeExport = EXPORT_FORMATS[exportFormat]

  const schedule: BackupSchedule = data.backup.schedule ?? 'manual'

  const handleRestoreSnapshot = (entry: AutoBackupEntry) => {
    setRestoreErrors([])
    const validation = parseBackupText(entry.payload)
    if (!validation.ok || !validation.data) {
      toast('That auto-backup could not be read.', 'error')
      return
    }
    setRestore(validation)
  }

  const handleDownloadSnapshot = (entry: AutoBackupEntry) => {
    const stamp = entry.createdAt.slice(0, 10)
    downloadText(`paisaleaf-auto-backup-${stamp}.json`, entry.payload, 'application/json')
    toast(`Backup downloaded (${formatBytes(entry.bytes)}).`)
  }

  return (
    <>
      <div className="backup-stack">
        <section className="card settings-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Backup</h2>
            </div>
            <span className="local-badge">
              <ShieldCheck size={14} />
              Local file
            </span>
          </div>

          <div className="backup-summary">
            <div>
              <span>Transactions</span>
              <strong>{data.transactions.length}</strong>
            </div>
            <div>
              <span>File size</span>
              <strong>{formatBytes(bytes)}</strong>
            </div>
            <div>
              <span>Last local backup</span>
              <strong>
                {data.backup.lastLocalAt ? formatDateTime(data.backup.lastLocalAt) : 'Never'}
              </strong>
            </div>
          </div>

          <div className="backup-export">
            <div className="backup-export-main">
              <div className="backup-format-group" role="group" aria-label="Export format">
                {(Object.keys(EXPORT_FORMATS) as ExportFormat[]).map((key) => {
                  const active = exportFormat === key
                  return (
                    <button
                      key={key}
                      type="button"
                      className="backup-format-btn"
                      data-active={active}
                      aria-pressed={active}
                      onClick={() => setExportFormat(key)}
                    >
                      {EXPORT_FORMATS[key].label}
                    </button>
                  )
                })}
              </div>
              <p className="backup-export-note">{activeExport.note}</p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleExport}
              disabled={busy === exportFormat}
            >
              {busy === exportFormat ? (
                <CircleNotch size={16} className="spin" />
              ) : (
                <DownloadSimple size={16} weight="bold" />
              )}
              {activeExport.actionLabel}
            </button>
          </div>

          <div className="backup-schedule">
            <div className="backup-schedule-head">
              <div>
                <strong>Auto backup</strong>
                <small>Last 3 saved</small>
              </div>
              <div className="segmented-control" role="group" aria-label="Auto backup schedule">
                {SCHEDULE_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    data-active={schedule === option.key}
                    aria-pressed={schedule === option.key}
                    onClick={() => {
                      setBackupSchedule(option.key)
                      toast(
                        option.key === 'manual'
                          ? 'Auto backup turned off.'
                          : `Auto backup set to ${option.label.toLowerCase()}.`,
                        'info',
                      )
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {autoBackups.length > 0 && (
              <div className="backup-snapshots" aria-label="Recent auto-backups">
                {autoBackups.map((entry) => (
                  <div className="backup-snapshot-row" key={entry.id}>
                    <div className="backup-snapshot-meta">
                      <strong>{formatDateTime(entry.createdAt)}</strong>
                      <small>
                        {pluralize(entry.txCount, 'transaction')} · {formatBytes(entry.bytes)}
                      </small>
                    </div>
                    <div className="backup-snapshot-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDownloadSnapshot(entry)}
                        aria-label={`Download backup from ${formatDateTime(entry.createdAt)}`}
                        title="Download"
                      >
                        <DownloadSimple size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleRestoreSnapshot(entry)}
                      >
                        Restore
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="backup-subsection">
            <div className="card-head">
              <div>
                <h2 className="card-title">Restore</h2>
              </div>
            </div>

            <FileDrop
              accept="application/json,.json"
              label="Drop here"
              hint="Up to 25 MB"
              onFile={handleRestoreFile}
              disabled={busy === 'restore'}
              icon={<UploadSimple size={22} />}
            />

            {restoreErrors.length > 0 && (
              <div className="import-alert" data-tone="error" role="alert">
                <ShieldCheck size={16} weight="fill" />
                <div>
                  <strong>This file could not be restored</strong>
                  <ul>
                    {restoreErrors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="card settings-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Data & Privacy</h2>
            </div>
            <span className="local-badge">
              <HardDrives size={14} />
              On this device
            </span>
          </div>

          <div className="data-note">
            <ul className="data-note-list">
              <li>Your data stays on this device.</li>
              <li>Keep a backup before erasing or switching devices.</li>
            </ul>
          </div>

          <div className="settings-row">
            <span className="settings-row-icon">
              <Icon name="leaf" size={19} />
            </span>
            <div className="settings-row-text">
              <strong>Sample data</strong>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleClearSample}
              disabled={sample.transactions === 0 && sample.budgets === 0}
            >
              Clear sample
            </button>
          </div>

          <div className="settings-row settings-row--danger">
            <span className="settings-row-icon settings-row-icon--danger">
              <Trash size={19} />
            </span>
            <div className="settings-row-text">
              <strong>Erase all data</strong>
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleReset}>
              Erase
            </button>
          </div>
        </section>
      </div>

      {restore && (
        <RestoreDialog
          validation={restore}
          onClose={() => setRestore(null)}
          onRestore={handleRestore}
        />
      )}
    </>
  )
}
