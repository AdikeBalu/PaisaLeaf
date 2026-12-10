export type TxType = 'income' | 'expense'

export type ThemeMode = 'light' | 'dark'

export type DateFormat = 'd-mmm-yyyy' | 'dd-mm-yyyy' | 'mm-dd-yyyy' | 'yyyy-mm-dd'

/**
 * Local, single-user profile. There is no account, login, or cloud identity.
 * `currency` is intentionally limited to INR: the app has no exchange-rate
 * model, so offering other currencies would only change the symbol without
 * converting the money.
 */
export interface UserProfile {
  name: string
  avatar: string // small data URL produced by the avatar resizer, or ''
  currency: 'INR'
  dateFormat: DateFormat
  defaultMonthlyBudget: number // 0 means no preference
  monthStartDay: number // 1..28; 1 = calendar month
}

export type BackupSchedule = 'manual' | 'daily' | 'weekly'

export type DriveAutoBackupMode = 'off' | 'daily' | 'weekly'

/** Metadata about user-initiated and scheduled backups. Additive and optional on older data. */
export interface BackupMeta {
  lastLocalAt?: string
  lastRestoreAt?: string
  lastLocalBytes?: number
  lastDriveAt?: string
  lastDriveBytes?: number
  schedule?: BackupSchedule
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
}

export interface PaymentMethod {
  id: string
  name: string
  icon: string
}

export interface Transaction {
  id: string
  type: TxType
  name: string
  date: string // YYYY-MM-DD (local)
  amount: number
  categoryId: string
  paymentMethodId: string
  notes: string
  createdAt: string
  updatedAt: string
  sample?: boolean
}

export interface MonthlyBudget {
  overall: number
  categories: Record<string, number>
  sample?: boolean
}

export interface AppSettings {
  theme: ThemeMode
  /** Last payment method used in the editor, so entry feels quicker. */
  lastPaymentMethodId?: string
  /** Last category chosen per transaction type. */
  lastCategoryByType?: Partial<Record<TxType, string>>
  /** Automatic Google Drive backup cadence. Defaults to 'off'. */
  driveAutoBackup?: DriveAutoBackupMode
}

export interface AppData {
  version: number
  createdAt: string
  transactions: Transaction[]
  expenseCategories: Category[]
  incomeCategories: Category[]
  paymentMethods: PaymentMethod[]
  budgets: Record<string, MonthlyBudget>
  settings: AppSettings
  profile: UserProfile
  backup: BackupMeta
}

export interface CategorySlice {
  category: Category
  total: number
  count: number
  percent: number
}

export interface Totals {
  income: number
  expense: number
  net: number
}

export interface MonthPoint {
  key: string
  label: string
  shortLabel: string
  income: number
  expense: number
  savings: number
}

export interface TransactionDraft {
  type: TxType
  name: string
  date: string
  amount: number
  categoryId: string
  paymentMethodId: string
  notes: string
}
