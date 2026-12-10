import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Transaction, TransactionDraft } from '../types'
import { currentFinancialMonthKey } from '../lib/date'
import { useStore } from './StoreProvider'
import {
  UIContext,
  type ConfirmOptions,
  type SettingsTab,
  type ToastTone,
  type UIContextValue,
} from './UIContext'
import { TransactionEditor } from '../components/TransactionEditor'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Toasts } from '../components/Toasts'

interface ToastState {
  id: string
  message: string
  tone: ToastTone
}

interface ConfirmState {
  options: ConfirmOptions
  resolve: (value: boolean) => void
}

interface EditorState {
  initial?: Transaction
  defaults?: Partial<TransactionDraft>
  key: number
}

export function UIProvider({ children }: { children: ReactNode }) {
  const { data } = useStore()
  const [selectedMonth, setSelectedMonth] = useState(() =>
    currentFinancialMonthKey(data.profile.monthStartDay),
  )
  const [toasts, setToasts] = useState<ToastState[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [appSearchOpen, setAppSearchOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('preferences')
  const toastId = useRef(0)
  const editorKey = useRef(0)

  const toast = useCallback((message: string, tone: ToastTone = 'success') => {
    toastId.current += 1
    const id = `toast-${toastId.current}`
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }])
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve })
    })
  }, [])

  const settleConfirm = useCallback(
    (value: boolean) => {
      if (!confirmState) return
      confirmState.resolve(value)
      setConfirmState(null)
    },
    [confirmState],
  )

  const openTransactionEditor = useCallback(
    (initial?: Transaction | null, defaults?: Partial<TransactionDraft>) => {
      editorKey.current += 1
      setEditor({
        initial: initial ?? undefined,
        defaults,
        key: editorKey.current,
      })
    },
    [],
  )

  const closeTransactionEditor = useCallback(() => {
    setEditor(null)
  }, [])

  const openAppSearch = useCallback(() => {
    setAppSearchOpen(true)
  }, [])

  const closeAppSearch = useCallback(() => {
    setAppSearchOpen(false)
  }, [])

  const value = useMemo<UIContextValue>(
    () => ({
      selectedMonth,
      setSelectedMonth,
      toast,
      confirm,
      openTransactionEditor,
      closeTransactionEditor,
      appSearchOpen,
      openAppSearch,
      closeAppSearch,
      settingsTab,
      setSettingsTab,
    }),
    [
      selectedMonth,
      toast,
      confirm,
      openTransactionEditor,
      closeTransactionEditor,
      appSearchOpen,
      openAppSearch,
      closeAppSearch,
      settingsTab,
    ],
  )

  return (
    <UIContext.Provider value={value}>
      {children}
      {editor && (
        <TransactionEditor
          key={editor.key}
          initial={editor.initial}
          defaults={editor.defaults}
          onClose={closeTransactionEditor}
        />
      )}
      {confirmState && (
        <ConfirmDialog options={confirmState.options} onResolve={settleConfirm} />
      )}
      <Toasts items={toasts} onDismiss={dismissToast} />
    </UIContext.Provider>
  )
}
