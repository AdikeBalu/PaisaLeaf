import { createContext, useContext } from 'react'
import type { Transaction, TransactionDraft } from '../types'

export type ToastTone = 'success' | 'error' | 'info'
export type SettingsTab = 'preferences' | 'backup'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

export interface UIContextValue {
  selectedMonth: string
  setSelectedMonth: (month: string) => void
  toast: (message: string, tone?: ToastTone) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
  openTransactionEditor: (
    initial?: Transaction | null,
    defaults?: Partial<TransactionDraft>,
  ) => void
  closeTransactionEditor: () => void
  appSearchOpen: boolean
  openAppSearch: () => void
  closeAppSearch: () => void
  settingsTab: SettingsTab
  setSettingsTab: (tab: SettingsTab) => void
}

export const UIContext = createContext<UIContextValue | null>(null)

export function useUI(): UIContextValue {
  const value = useContext(UIContext)
  if (!value) throw new Error('useUI must be used inside UIProvider')
  return value
}
