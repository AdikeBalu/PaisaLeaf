import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppData,
  BackupMeta,
  BackupSchedule,
  Category,
  DriveAutoBackupMode,
  PaymentMethod,
  ThemeMode,
  Transaction,
  TransactionDraft,
  TxType,
  UserProfile,
} from '../types'
import { CATEGORY_COLORS, clearSampleData, countSampleData, createEmptyData } from '../lib/data'
import { loadData, loadLocalSavedAt, saveData } from '../lib/storage'
import {
  readAutoBackups,
  readStoredLedger,
  saveAutoBackupSnapshot,
  writeStoredLedger,
  type AutoBackupEntry,
} from '../lib/db'
import { buildBackup, serializeBackup } from '../lib/backup'
import { currentFinancialMonthKey } from '../lib/date'
import { normalizeAppData, normalizeProfile } from '../lib/validation'

function uid(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

export interface CategoryInput {
  name: string
  icon: string
  color: string
}

export interface DeleteCategoryResult {
  ok: boolean
  moved: number
  targetName?: string
  message?: string
}

export interface DeletePaymentResult {
  ok: boolean
  moved: number
  targetName?: string
  message?: string
}

interface StoreValue {
  data: AppData
  hydrated: boolean
  addTransaction: (draft: TransactionDraft) => Transaction
  updateTransaction: (id: string, draft: TransactionDraft) => void
  deleteTransaction: (id: string) => void
  addCategory: (type: TxType, input: CategoryInput) => Category
  updateCategory: (type: TxType, id: string, input: CategoryInput) => void
  deleteCategory: (type: TxType, id: string) => DeleteCategoryResult
  addPaymentMethod: (name: string, icon: string) => PaymentMethod
  updatePaymentMethod: (id: string, name: string, icon: string) => void
  deletePaymentMethod: (id: string) => DeletePaymentResult
  setOverallBudget: (monthKey: string, amount: number) => void
  setCategoryBudget: (monthKey: string, categoryId: string, amount: number) => void
  removeCategoryBudget: (monthKey: string, categoryId: string) => void
  copyBudgets: (fromMonth: string, toMonth: string) => boolean
  setTheme: (theme: ThemeMode) => void
  setPaymentMethodPreference: (methodId: string) => void
  updateProfile: (patch: Partial<UserProfile>) => void
  autoBackups: AutoBackupEntry[]
  setBackupSchedule: (schedule: BackupSchedule) => void
  setDriveAutoBackup: (mode: DriveAutoBackupMode) => void
  driveNeedsReconnect: boolean
  setDriveNeedsReconnect: (value: boolean) => void
  backupNow: () => Promise<AutoBackupEntry>
  markBackup: (kind: 'local' | 'restore' | 'drive', bytes?: number) => void
  replaceData: (next: AppData | unknown) => AppData
  clearSample: () => number
  resetAll: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function categoriesFor(data: AppData, type: TxType): Category[] {
  return type === 'expense' ? data.expenseCategories : data.incomeCategories
}

export function fallbackCategory(categories: Category[], type: TxType): Category | undefined {
  const preferredNames = type === 'expense' ? ['personal', 'miscellaneous'] : ['other income', 'other']
  return (
    categories.find((category) => preferredNames.includes(category.name.toLowerCase())) ??
    categories[0]
  )
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData())
  const [hydrated, setHydrated] = useState(false)
  const [autoBackups, setAutoBackups] = useState<AutoBackupEntry[]>([])
  const [driveNeedsReconnect, setDriveNeedsReconnect] = useState(false)
  const autoBackupInFlight = useRef(false)
  const initialData = useRef(data)
  const localSavedAtAtBoot = useRef<number | null>(loadLocalSavedAt())

  /**
   * Hydrate from IndexedDB once. The local copy wins only when it is newer,
   * which can happen if the previous session ended before the IDB write.
   */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const stored = await readStoredLedger()
      if (cancelled) return
      if (stored) {
        const localSavedAt = localSavedAtAtBoot.current
        if (localSavedAt !== null && localSavedAt > stored.savedAt) {
          await writeStoredLedger(initialData.current)
        } else {
          const next = normalizeAppData(stored.data).data
          setData((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
        }
      } else {
        await writeStoredLedger(initialData.current)
      }
      if (!cancelled) {
        const snapshots = await readAutoBackups()
        if (!cancelled) {
          setAutoBackups(snapshots)
          setHydrated(true)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    saveData(data)
    if (!hydrated) return
    const timer = window.setTimeout(() => {
      void writeStoredLedger(data)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [data, hydrated])

  const addTransaction = useCallback((draft: TransactionDraft): Transaction => {
    const now = new Date().toISOString()
    const transaction: Transaction = {
      id: uid('tx'),
      type: draft.type,
      name: draft.name.trim(),
      date: draft.date,
      amount: Math.round(draft.amount * 100) / 100,
      categoryId: draft.categoryId,
      paymentMethodId: draft.paymentMethodId,
      notes: draft.notes.trim(),
      createdAt: now,
      updatedAt: now,
    }
    setData((prev) => ({
      ...prev,
      transactions: [...prev.transactions, transaction],
      settings: {
        ...prev.settings,
        lastPaymentMethodId: draft.paymentMethodId,
        lastCategoryByType: {
          ...prev.settings.lastCategoryByType,
          [draft.type]: draft.categoryId,
        },
      },
    }))
    return transaction
  }, [])

  const updateTransaction = useCallback((id: string, draft: TransactionDraft) => {
    const now = new Date().toISOString()
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.id === id
          ? {
              ...tx,
              type: draft.type,
              name: draft.name.trim(),
              date: draft.date,
              amount: Math.round(draft.amount * 100) / 100,
              categoryId: draft.categoryId,
              paymentMethodId: draft.paymentMethodId,
              notes: draft.notes.trim(),
              updatedAt: now,
              sample: false,
            }
          : tx,
      ),
      settings: {
        ...prev.settings,
        lastPaymentMethodId: draft.paymentMethodId,
        lastCategoryByType: {
          ...prev.settings.lastCategoryByType,
          [draft.type]: draft.categoryId,
        },
      },
    }))
  }, [])

  const deleteTransaction = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }))
  }, [])

  const addCategory = useCallback((type: TxType, input: CategoryInput): Category => {
    const category: Category = {
      id: uid(type === 'expense' ? 'exp' : 'inc'),
      name: input.name.trim(),
      icon: input.icon,
      color: input.color,
    }
    setData((prev) => {
      if (type === 'expense') {
        return { ...prev, expenseCategories: [...prev.expenseCategories, category] }
      }
      return { ...prev, incomeCategories: [...prev.incomeCategories, category] }
    })
    return category
  }, [])

  const updateCategory = useCallback((type: TxType, id: string, input: CategoryInput) => {
    setData((prev) => {
      const mapCategory = (category: Category) =>
        category.id === id
          ? {
              ...category,
              name: input.name.trim(),
              icon: input.icon,
              color: input.color,
            }
          : category
      if (type === 'expense') {
        return { ...prev, expenseCategories: prev.expenseCategories.map(mapCategory) }
      }
      return { ...prev, incomeCategories: prev.incomeCategories.map(mapCategory) }
    })
  }, [])

  const deleteCategory = useCallback((type: TxType, id: string): DeleteCategoryResult => {
    const categories = categoriesFor(data, type)
    if (categories.length <= 1) {
      return {
        ok: false,
        moved: 0,
        message: 'Keep at least one category so every transaction has a home.',
      }
    }
    const remaining = categories.filter((category) => category.id !== id)
    const fallback = fallbackCategory(remaining, type)
    if (!fallback) {
      return { ok: false, moved: 0, message: 'Could not find a category to move transactions to.' }
    }
    const moved = data.transactions.filter((tx) => tx.categoryId === id).length

    setData((prev) => {
      const nextBudgets = Object.fromEntries(
        Object.entries(prev.budgets).map(([key, budget]) => {
          if (!(id in budget.categories)) return [key, budget]
          const categoriesCopy = { ...budget.categories }
          delete categoriesCopy[id]
          return [key, { ...budget, categories: categoriesCopy, sample: false }]
        }),
      )
      return {
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.categoryId === id ? { ...tx, categoryId: fallback.id } : tx,
        ),
        expenseCategories:
          type === 'expense'
            ? prev.expenseCategories.filter((category) => category.id !== id)
            : prev.expenseCategories,
        incomeCategories:
          type === 'income'
            ? prev.incomeCategories.filter((category) => category.id !== id)
            : prev.incomeCategories,
        budgets: nextBudgets,
      }
    })

    return { ok: true, moved, targetName: fallback.name }
  }, [data])

  const addPaymentMethod = useCallback((name: string, icon: string): PaymentMethod => {
    const method: PaymentMethod = {
      id: uid('pm'),
      name: name.trim(),
      icon,
    }
    setData((prev) => ({ ...prev, paymentMethods: [...prev.paymentMethods, method] }))
    return method
  }, [])

  const updatePaymentMethod = useCallback((id: string, name: string, icon: string) => {
    setData((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.map((method) =>
        method.id === id ? { ...method, name: name.trim(), icon } : method,
      ),
    }))
  }, [])

  const deletePaymentMethod = useCallback((id: string): DeletePaymentResult => {
    if (data.paymentMethods.length <= 1) {
      return {
        ok: false,
        moved: 0,
        message: 'Keep at least one payment method so every transaction is accounted for.',
      }
    }
    const remaining = data.paymentMethods.filter((method) => method.id !== id)
    const fallback =
      remaining.find((method) => method.name.toLowerCase() === 'cash') ?? remaining[0]
    const moved = data.transactions.filter((tx) => tx.paymentMethodId === id).length

    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.paymentMethodId === id ? { ...tx, paymentMethodId: fallback.id } : tx,
      ),
      paymentMethods: prev.paymentMethods.filter((method) => method.id !== id),
    }))

    return { ok: true, moved, targetName: fallback.name }
  }, [data])

  const setOverallBudget = useCallback((monthKey: string, amount: number) => {
    setData((prev) => {
      const existing = prev.budgets[monthKey] ?? { overall: 0, categories: {} }
      return {
        ...prev,
        budgets: {
          ...prev.budgets,
          [monthKey]: {
            ...existing,
            overall: Math.max(0, Math.round(amount * 100) / 100),
            sample: false,
          },
        },
      }
    })
  }, [])

  const setCategoryBudget = useCallback(
    (monthKey: string, categoryId: string, amount: number) => {
      setData((prev) => {
        const existing = prev.budgets[monthKey] ?? { overall: 0, categories: {} }
        return {
          ...prev,
          budgets: {
            ...prev.budgets,
            [monthKey]: {
              ...existing,
              categories: {
                ...existing.categories,
                [categoryId]: Math.max(0, Math.round(amount * 100) / 100),
              },
              sample: false,
            },
          },
        }
      })
    },
    [],
  )

  const removeCategoryBudget = useCallback((monthKey: string, categoryId: string) => {
    setData((prev) => {
      const existing = prev.budgets[monthKey]
      if (!existing) return prev
      const categories = { ...existing.categories }
      delete categories[categoryId]
      return {
        ...prev,
        budgets: {
          ...prev.budgets,
          [monthKey]: { ...existing, categories, sample: false },
        },
      }
    })
  }, [])

  const copyBudgets = useCallback((fromMonth: string, toMonth: string): boolean => {
    const source = data.budgets[fromMonth]
    if (!source) return false
    setData((prev) => ({
      ...prev,
      budgets: {
        ...prev.budgets,
        [toMonth]: {
          overall: source.overall,
          categories: { ...source.categories },
          sample: false,
        },
      },
    }))
    return true
  }, [data])

  const setTheme = useCallback((theme: ThemeMode) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, theme } }))
  }, [])

  const setPaymentMethodPreference = useCallback((methodId: string) => {
    setData((prev) =>
      prev.settings.lastPaymentMethodId === methodId
        ? prev
        : { ...prev, settings: { ...prev.settings, lastPaymentMethodId: methodId } },
    )
  }, [])

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setData((prev) => ({ ...prev, profile: normalizeProfile({ ...prev.profile, ...patch }) }))
  }, [])

  const setBackupSchedule = useCallback((schedule: BackupSchedule) => {
    setData((prev) => ({
      ...prev,
      backup: { ...prev.backup, schedule },
    }))
  }, [])

  const setDriveAutoBackup = useCallback((driveAutoBackup: DriveAutoBackupMode) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, driveAutoBackup },
    }))
  }, [])

  const markBackup = useCallback(
    (kind: 'local' | 'restore' | 'drive', bytes?: number) => {
      const now = new Date().toISOString()
      setData((prev) => {
        const backup: BackupMeta = { ...prev.backup }
        if (kind === 'local') {
          backup.lastLocalAt = now
          if (typeof bytes === 'number') backup.lastLocalBytes = bytes
        } else if (kind === 'drive') {
          backup.lastDriveAt = now
          if (typeof bytes === 'number') backup.lastDriveBytes = bytes
        } else {
          backup.lastRestoreAt = now
        }
        return { ...prev, backup }
      })
    },
    [],
  )

  const replaceData = useCallback((next: AppData | unknown): AppData => {
    const normalized = normalizeAppData(next)
    setData(normalized.data)
    return normalized.data
  }, [])

  const clearSample = useCallback((): number => {
    const removed = countSampleData(data).transactions
    setData((prev) => clearSampleData(prev))
    return removed
  }, [data])

  const resetAll = useCallback(() => {
    setData((prev) => {
      const empty = createEmptyData()
      empty.settings.theme = prev.settings.theme
      return empty
    })
  }, [])

  const backupNow = useCallback(async (): Promise<AutoBackupEntry> => {
    const now = new Date().toISOString()
    const payload = serializeBackup(buildBackup(data))
    const bytes = new Blob([payload]).size
    const entry: AutoBackupEntry = {
      id: uid('autobackup'),
      createdAt: now,
      bytes,
      txCount: data.transactions.length,
      payload,
    }
    const snapshots = await saveAutoBackupSnapshot(entry)
    setAutoBackups(snapshots)
    markBackup('local', bytes)
    return entry
  }, [data, markBackup])

  useEffect(() => {
    if (!hydrated || autoBackupInFlight.current) return
    const schedule = data.backup.schedule ?? 'manual'
    if (schedule === 'manual') return
    const intervalMs =
      schedule === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000
    const lastMs = data.backup.lastLocalAt ? Date.parse(data.backup.lastLocalAt) : NaN
    if (Number.isFinite(lastMs) && Date.now() - lastMs < intervalMs) return

    autoBackupInFlight.current = true
    void backupNow().finally(() => {
      autoBackupInFlight.current = false
    })
  }, [hydrated, data.backup.schedule, data.backup.lastLocalAt, backupNow])

  const value = useMemo<StoreValue>(
    () => ({
      data,
      hydrated,
      autoBackups,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addPaymentMethod,
      updatePaymentMethod,
      deletePaymentMethod,
      setOverallBudget,
      setCategoryBudget,
      removeCategoryBudget,
      copyBudgets,
      setTheme,
      setPaymentMethodPreference,
      updateProfile,
      setBackupSchedule,
      setDriveAutoBackup,
      driveNeedsReconnect,
      setDriveNeedsReconnect,
      backupNow,
      markBackup,
      replaceData,
      clearSample,
      resetAll,
    }),
    [
      data,
      hydrated,
      autoBackups,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addPaymentMethod,
      updatePaymentMethod,
      deletePaymentMethod,
      setOverallBudget,
      setCategoryBudget,
      removeCategoryBudget,
      copyBudgets,
      setTheme,
      setPaymentMethodPreference,
      updateProfile,
      setBackupSchedule,
      setDriveAutoBackup,
      driveNeedsReconnect,
      backupNow,
      markBackup,
      replaceData,
      clearSample,
      resetAll,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore must be used inside StoreProvider')
  return value
}

export function useCategories(type: TxType): Category[] {
  const { data } = useStore()
  return type === 'expense' ? data.expenseCategories : data.incomeCategories
}

export function useSelectedMonthDefaults() {
  const { data } = useStore()
  const month = currentFinancialMonthKey(data.profile.monthStartDay)
  return { month }
}

export function nextCategoryColor(existing: Category[]): string {
  return CATEGORY_COLORS[existing.length % CATEGORY_COLORS.length]
}
