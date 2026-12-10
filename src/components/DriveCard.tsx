import { useState } from 'react'
import {
  CaretRight,
  CircleNotch,
  CloudArrowUp,
  CloudCheck,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import type { DriveAutoBackupMode } from '../types'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  backupFileName,
  buildBackup,
  parseBackupText,
  serializeBackup,
  type BackupValidation,
} from '../lib/backup'
import {
  connectDrive,
  disconnectDrive,
  downloadBackup,
  DriveError,
  getDriveSessionEmail,
  hasDriveToken,
  isDriveConfigured,
  listBackups,
  uploadBackup,
} from '../lib/drive'
import { formatDateTime } from '../lib/date'
import { formatBytes } from '../lib/download'
import { Modal } from './Modal'

interface DriveCardProps {
  onRestoreValidation: (validation: BackupValidation) => void
}

const AUTO_MODE_LABELS: Record<DriveAutoBackupMode, string> = {
  off: 'Manual only',
  daily: 'Daily',
  weekly: 'Weekly',
}

const AUTO_MODE_OPTIONS: { key: DriveAutoBackupMode; label: string }[] = [
  { key: 'off', label: 'Manual only' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
]

export function DriveCard({ onRestoreValidation }: DriveCardProps) {
  const { data, markBackup, setDriveAutoBackup, driveNeedsReconnect, setDriveNeedsReconnect } =
    useStore()
  const { toast } = useUI()

  const [connected, setConnected] = useState(() => hasDriveToken())
  const [email, setEmail] = useState<string | null>(() => getDriveSessionEmail())
  const [busy, setBusy] = useState<'connect' | 'backup' | 'restore' | 'disconnect' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [accountModalOpen, setAccountModalOpen] = useState(false)
  const [accountChoice, setAccountChoice] = useState<'current' | 'add'>(() =>
    getDriveSessionEmail() ? 'current' : 'add',
  )

  if (!isDriveConfigured()) return null

  const autoMode: DriveAutoBackupMode = data.settings.driveAutoBackup ?? 'off'

  const syncSessionState = () => {
    setConnected(hasDriveToken())
    setEmail(getDriveSessionEmail())
  }

  const handleDriveError = (err: unknown) => {
    syncSessionState()
    if (err instanceof DriveError) {
      setError(err.message)
      return
    }
    setError(err instanceof Error ? err.message : 'Something went wrong with Google Drive.')
  }

  const handleConnect = async (selectAccount = false) => {
    setBusy('connect')
    setError(null)
    try {
      const result = await connectDrive({ selectAccount })
      setConnected(hasDriveToken())
      setEmail(result.email)
      setDriveNeedsReconnect(false)
      toast(result.email ? `Connected as ${result.email}.` : 'Connected to Google Drive.')
    } catch (err) {
      handleDriveError(err)
    } finally {
      setBusy(null)
    }
  }

  const handleOpenAccountModal = () => {
    setAccountChoice(email ? 'current' : 'add')
    setAccountModalOpen(true)
  }

  const handleConfirmAccount = () => {
    setAccountModalOpen(false)
    if (accountChoice === 'add') {
      void handleConnect(true)
      return
    }
    if (!connected) {
      void handleConnect(false)
    }
  }

  const handleBackupNow = async () => {
    setBusy('backup')
    setError(null)
    try {
      const payload = serializeBackup(buildBackup(data))
      const bytes = new Blob([payload]).size
      const uploaded = await uploadBackup(payload, backupFileName())
      markBackup('drive', uploaded.size || bytes)
      setConnected(hasDriveToken())
      setEmail(getDriveSessionEmail())
      setDriveNeedsReconnect(false)
      toast(`Backed up to Google Drive (${formatBytes(uploaded.size || bytes)}).`)
    } catch (err) {
      handleDriveError(err)
    } finally {
      setBusy(null)
    }
  }

  const handleRestore = async () => {
    if (!hasDriveToken()) return
    setBusy('restore')
    setError(null)
    try {
      const files = await listBackups()
      syncSessionState()
      if (files.length === 0) {
        setError('No Drive backups yet. Your first backup will appear here.')
        return
      }
      const text = await downloadBackup(files[0].id)
      const validation = parseBackupText(text)
      if (!validation.ok || !validation.data) {
        setError(validation.errors[0] ?? 'This Drive backup could not be read.')
        return
      }
      onRestoreValidation(validation)
    } catch (err) {
      handleDriveError(err)
    } finally {
      setBusy(null)
    }
  }

  const handleDisconnect = async () => {
    setBusy('disconnect')
    setError(null)
    try {
      await disconnectDrive()
      setConnected(false)
      setEmail(null)
      setDriveNeedsReconnect(false)
      toast('Disconnected from Google Drive.', 'info')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <section className="card settings-card drive-card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Google Drive</h2>
            <p className="card-subtitle">
              Back up your data to Google Drive so you don&apos;t lose it if you switch devices.
            </p>
          </div>
          <span className={connected ? 'local-badge drive-badge--connected' : 'local-badge'}>
            {connected ? <CloudCheck size={14} /> : <CloudArrowUp size={14} />}
            {connected ? 'Connected' : 'Not connected'}
          </span>
        </div>

        <div className="drive-stats">
          <div className="drive-stat-line">
            <span>Last Backup:</span>{' '}
            <strong>
              {data.backup.lastDriveAt ? formatDateTime(data.backup.lastDriveAt) : 'Never'}
            </strong>
          </div>
          {typeof data.backup.lastDriveBytes === 'number' && data.backup.lastDriveBytes > 0 && (
            <div className="drive-stat-line">
              <span>Size:</span> <strong>{formatBytes(data.backup.lastDriveBytes)}</strong>
            </div>
          )}
        </div>

        {driveNeedsReconnect && !connected && (
          <button
            type="button"
            className="drive-reconnect-banner"
            onClick={() => handleConnect(false)}
            disabled={busy !== null}
          >
            <WarningCircle size={16} weight="fill" aria-hidden="true" />
            <span>Backup due — tap to connect</span>
          </button>
        )}

        <div className="drive-actions">
          {connected ? (
            <>
              <button
                type="button"
                className="btn btn-primary drive-pill-btn"
                onClick={handleBackupNow}
                disabled={busy !== null}
              >
                {busy === 'backup' && <CircleNotch size={16} className="spin" />}
                Back up
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleRestore}
                disabled={busy !== null}
              >
                {busy === 'restore' && <CircleNotch size={16} className="spin" />}
                Restore
              </button>
              <button
                type="button"
                className="btn btn-ghost drive-disconnect-btn"
                onClick={handleDisconnect}
                disabled={busy !== null}
              >
                Disconnect
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary drive-pill-btn"
              onClick={() => handleConnect(false)}
              disabled={busy !== null}
            >
              {busy === 'connect' && <CircleNotch size={16} className="spin" />}
              Connect
            </button>
          )}
        </div>

        {error && (
          <div className="import-alert" data-tone="error" role="alert">
            <WarningCircle size={16} weight="fill" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="drive-wa-list">
          <button
            type="button"
            className="drive-wa-row drive-wa-row--button"
            onClick={handleOpenAccountModal}
            disabled={busy !== null}
          >
            <span className="drive-wa-row-text">
              <span className="drive-wa-title">Google Account</span>
              <span className="drive-wa-sub">
                {connected
                  ? email ?? 'Connected'
                  : email
                    ? `${email} · Reconnect to back up`
                    : 'Not connected'}
              </span>
            </span>
            <CaretRight size={15} className="drive-wa-caret" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="drive-wa-row drive-wa-row--button"
            onClick={() => setScheduleOpen(true)}
            disabled={busy !== null}
          >
            <span className="drive-wa-row-text">
              <span className="drive-wa-title">Automatic backups</span>
              <span className="drive-wa-sub">{AUTO_MODE_LABELS[autoMode]}</span>
            </span>
            <CaretRight size={15} className="drive-wa-caret" aria-hidden="true" />
          </button>
        </div>
      </section>

      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        labelledBy="drive-account-title"
        className="modal-sm"
      >
        <header className="modal-header">
          <div>
            <h2 className="modal-title" id="drive-account-title">
              Choose an account
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setAccountModalOpen(false)}
            aria-label="Close"
          >
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="editor-body">
          <fieldset className="restore-modes">
            <legend className="sr-only">Google Account</legend>
            {email && (
              <label
                className="restore-mode drive-radio-row"
                data-selected={accountChoice === 'current'}
              >
                <input
                  type="radio"
                  name="drive-account-choice"
                  value="current"
                  checked={accountChoice === 'current'}
                  onChange={() => setAccountChoice('current')}
                />
                <span>
                  <strong>{email}</strong>
                </span>
              </label>
            )}
            <label
              className="restore-mode drive-radio-row"
              data-selected={accountChoice === 'add'}
            >
              <input
                type="radio"
                name="drive-account-choice"
                value="add"
                checked={accountChoice === 'add'}
                onChange={() => setAccountChoice('add')}
              />
              <span>
                <strong>Add account</strong>
              </span>
            </label>
          </fieldset>
        </div>

        <footer className="modal-footer">
          <span />
          <div className="editor-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAccountModalOpen(false)}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirmAccount}>
              Confirm
            </button>
          </div>
        </footer>
      </Modal>

      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        labelledBy="drive-auto-title"
        className="modal-sm"
      >
        <header className="modal-header">
          <div>
            <h2 className="modal-title" id="drive-auto-title">
              Automatic backups
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setScheduleOpen(false)}
            aria-label="Close"
          >
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="editor-body">
          <fieldset className="restore-modes">
            <legend className="sr-only">Automatic backup cadence</legend>
            {AUTO_MODE_OPTIONS.map((option) => (
              <label
                key={option.key}
                className="restore-mode drive-radio-row"
                data-selected={autoMode === option.key}
              >
                <input
                  type="radio"
                  name="drive-auto-backup"
                  value={option.key}
                  checked={autoMode === option.key}
                  onChange={() => {
                    setDriveAutoBackup(option.key)
                    setScheduleOpen(false)
                    toast(
                      option.key === 'off'
                        ? 'Automatic Drive backups turned off.'
                        : `Automatic Drive backups set to ${option.label.toLowerCase()}.`,
                      'info',
                    )
                  }}
                />
                <span>
                  <strong>{option.label}</strong>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
      </Modal>
    </>
  )
}
