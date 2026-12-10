import type {
  AppData,
  BackupMeta,
  BackupSchedule,
  Category,
  DriveAutoBackupMode,
  MonthlyBudget,
  PaymentMethod,
  ThemeMode,
  Transaction,
  UserProfile,
} from '../types'
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_PROFILE,
  defaultExpenseCategories,
  defaultIncomeCategories,
  defaultPaymentMethods,
} from './data'
import { clampMonthStartDay, isValidISODate, todayISO } from './date'
import { DATE_FORMATS } from './date'

/**
 * Deep normalisation for persisted and imported data.
 *
 * `normalizeAppData` is intentionally lenient: it repairs what it can instead of
 * dropping a whole record, because this runs on the user's only copy of their
 * ledger. The import path uses `validateBackupPayload`, which is strict enough
 * to report per-row problems before anything is written.
 */

export interface NormalizedData {
  data: AppData
  warnings: string[]
}

export type Confidence = 'high' | 'low'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asNonNegative(value: unknown, fallback = 0): number {
  const n = asFiniteNumber(value, fallback)
  return n < 0 ? 0 : Math.round(n * 100) / 100
}

export function makeId(prefix: string, seed: string | number = Date.now()): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${seed}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

function normalizeTheme(value: unknown): ThemeMode {
  return value === 'dark' || value === 'midnight' ? 'dark' : 'light'
}

const DATE_FORMAT_KEYS = new Set<string>(DATE_FORMATS.map((item) => item.key))

export function normalizeProfile(raw: unknown): UserProfile {
  if (!isRecord(raw)) return { ...DEFAULT_PROFILE }
  const format = raw.dateFormat
  return {
    name: asString(raw.name).slice(0, 60),
    avatar: asString(raw.avatar).startsWith('data:image/')
      ? asString(raw.avatar).slice(0, 200_000)
      : '',
    currency: 'INR',
    dateFormat:
      typeof format === 'string' && DATE_FORMAT_KEYS.has(format)
        ? (format as UserProfile['dateFormat'])
        : DEFAULT_PROFILE.dateFormat,
    defaultMonthlyBudget: asNonNegative(raw.defaultMonthlyBudget),
    monthStartDay: clampMonthStartDay(asFiniteNumber(raw.monthStartDay, 1)),
  }
}

export function normalizeBackupMeta(raw: unknown): BackupMeta {
  if (!isRecord(raw)) return {}
  const strings = (key: string) =>
    typeof raw[key] === 'string' ? (raw[key] as string) : undefined
  const schedule: BackupSchedule | undefined =
    raw.schedule === 'manual' || raw.schedule === 'daily' || raw.schedule === 'weekly'
      ? raw.schedule
      : undefined
  return {
    lastLocalAt: strings('lastLocalAt'),
    lastRestoreAt: strings('lastRestoreAt'),
    lastLocalBytes:
      typeof raw.lastLocalBytes === 'number' && Number.isFinite(raw.lastLocalBytes)
        ? raw.lastLocalBytes
        : undefined,
    lastDriveAt: strings('lastDriveAt'),
    lastDriveBytes:
      typeof raw.lastDriveBytes === 'number' && Number.isFinite(raw.lastDriveBytes)
        ? raw.lastDriveBytes
        : undefined,
    schedule,
  }
}

function normalizeCategory(raw: unknown, index: number, kind: string): Category | null {
  if (!isRecord(raw)) return null
  const name = asString(raw.name).trim()
  if (!name) return null
  const id = asString(raw.id).trim() || `${kind}-restored-${index}`
  return {
    id,
    name: name.slice(0, 40),
    icon: asString(raw.icon, 'other') || 'other',
    color: /^#[0-9a-fA-F]{6}$/.test(asString(raw.color)) ? asString(raw.color) : '#8C9A8F',
  }
}

function normalizeCategories(raw: unknown, fallback: Category[], kind: string): Category[] {
  if (!Array.isArray(raw)) return fallback
  const seen = new Set<string>()
  const result: Category[] = []
  raw.forEach((entry, index) => {
    const category = normalizeCategory(entry, index, kind)
    if (!category || seen.has(category.id)) return
    seen.add(category.id)
    result.push(category)
  })
  return result.length > 0 ? result : fallback
}

function normalizePaymentMethod(raw: unknown, index: number): PaymentMethod | null {
  if (!isRecord(raw)) return null
  const name = asString(raw.name).trim()
  if (!name) return null
  return {
    id: asString(raw.id).trim() || `pm-restored-${index}`,
    name: name.slice(0, 30),
    icon: asString(raw.icon, 'wallet') || 'wallet',
  }
}

function normalizePaymentMethods(raw: unknown): PaymentMethod[] {
  if (!Array.isArray(raw)) return defaultPaymentMethods()
  const seen = new Set<string>()
  const result: PaymentMethod[] = []
  raw.forEach((entry, index) => {
    const method = normalizePaymentMethod(entry, index)
    if (!method || seen.has(method.id)) return
    seen.add(method.id)
    result.push(method)
  })
  return result.length > 0 ? result : defaultPaymentMethods()
}

export interface TransactionContext {
  expenseIds: Set<string>
  incomeIds: Set<string>
  methodIds: Set<string>
}

export function transactionContext(data: AppData): TransactionContext {
  return {
    expenseIds: new Set(data.expenseCategories.map((category) => category.id)),
    incomeIds: new Set(data.incomeCategories.map((category) => category.id)),
    methodIds: new Set(data.paymentMethods.map((method) => method.id)),
  }
}

export interface TransactionParseResult {
  transaction: Transaction | null
  error?: string
}

/**
 * Parses one transaction record. In lenient mode a record is repaired rather
 * than discarded; in strict mode (imports) a missing or invalid core field is an
 * error and the row is skipped.
 */
export function parseTransaction(
  raw: unknown,
  index: number,
  context: TransactionContext,
  fallbackCategoryId: string,
  fallbackMethodId: string,
  strict = false,
): TransactionParseResult {
  if (!isRecord(raw)) {
    return { transaction: null, error: `Row ${index + 1}: not a transaction record.` }
  }

  const type = raw.type === 'income' || raw.type === 'expense' ? raw.type : null
  const name = asString(raw.name).trim()
  const date = asString(raw.date).trim()
  const amount = asFiniteNumber(raw.amount, NaN)
  const categoryId = asString(raw.categoryId).trim()
  const methodId = asString(raw.paymentMethodId).trim()

  if (strict) {
    if (!type) return { transaction: null, error: `Row ${index + 1}: type must be income or expense.` }
    if (!name) return { transaction: null, error: `Row ${index + 1}: name is required.` }
    if (!isValidISODate(date)) {
      return { transaction: null, error: `Row ${index + 1}: “${date || 'empty'}” is not a valid date.` }
    }
    if (!Number.isFinite(amount) || amount < 0) {
      return { transaction: null, error: `Row ${index + 1}: amount must be a positive number.` }
    }
  }

  const resolvedType = type ?? 'expense'
  const categorySet = resolvedType === 'expense' ? context.expenseIds : context.incomeIds
  const resolvedCategory = categorySet.has(categoryId) ? categoryId : fallbackCategoryId
  const resolvedMethod = context.methodIds.has(methodId) ? methodId : fallbackMethodId
  const now = new Date().toISOString()
  const fallbackDate = isValidISODate(asString(raw.createdAt).slice(0, 10))
    ? asString(raw.createdAt).slice(0, 10)
    : todayISO()

  return {
    transaction: {
      id: asString(raw.id).trim() || makeId('tx', `${index}-${date}`),
      type: resolvedType,
      name: name || 'Untitled transaction',
      date: isValidISODate(date) ? date : fallbackDate,
      amount: Number.isFinite(amount) ? Math.abs(Math.round(amount * 100) / 100) : 0,
      categoryId: resolvedCategory,
      paymentMethodId: resolvedMethod,
      notes: asString(raw.notes).slice(0, 500),
      createdAt: asString(raw.createdAt) || now,
      updatedAt: asString(raw.updatedAt) || asString(raw.createdAt) || now,
      ...(raw.sample === true ? { sample: true } : {}),
    },
  }
}

function normalizeBudget(raw: unknown): MonthlyBudget | null {
  if (!isRecord(raw)) return null
  const categories: Record<string, number> = {}
  if (isRecord(raw.categories)) {
    for (const [key, value] of Object.entries(raw.categories)) {
      const amount = asFiniteNumber(value, NaN)
      if (Number.isFinite(amount) && amount >= 0) {
        categories[key] = Math.round(amount * 100) / 100
      }
    }
  }
  return {
    overall: asNonNegative(raw.overall),
    categories,
    ...(raw.sample === true ? { sample: true } : {}),
  }
}

export function normalizeBudgets(raw: unknown): Record<string, MonthlyBudget> {
  if (!isRecord(raw)) return {}
  const budgets: Record<string, MonthlyBudget> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}$/.test(key)) continue
    const budget = normalizeBudget(value)
    if (budget) budgets[key] = budget
  }
  return budgets
}

function firstCategoryId(categories: Category[]): string {
  return categories[0]?.id ?? ''
}

/**
 * Lenient deep normalisation used when loading localStorage. Unknown record
 * shapes are repaired instead of silently dropped, and the return value reports
 * what had to be fixed so the UI can surface it if needed.
 */
export function normalizeAppData(raw: unknown): NormalizedData {
  const warnings: string[] = []
  const source = isRecord(raw) ? raw : {}
  const fallback = {
    expenseCategories: defaultExpenseCategories(),
    incomeCategories: defaultIncomeCategories(),
    paymentMethods: defaultPaymentMethods(),
  }

  const expenseCategories = normalizeCategories(
    source.expenseCategories,
    fallback.expenseCategories,
    'exp',
  )
  const incomeCategories = normalizeCategories(
    source.incomeCategories,
    fallback.incomeCategories,
    'inc',
  )
  const paymentMethods = normalizePaymentMethods(source.paymentMethods)

  const context: TransactionContext = {
    expenseIds: new Set(expenseCategories.map((category) => category.id)),
    incomeIds: new Set(incomeCategories.map((category) => category.id)),
    methodIds: new Set(paymentMethods.map((method) => method.id)),
  }

  const transactions: Transaction[] = []
  const seenIds = new Set<string>()
  if (Array.isArray(source.transactions)) {
    source.transactions.forEach((entry, index) => {
      const parsed = parseTransaction(
        entry,
        index,
        context,
        firstCategoryId(expenseCategories),
        paymentMethods[0]?.id ?? '',
      )
      if (!parsed.transaction) {
        warnings.push(`Dropped an unreadable transaction at position ${index + 1}.`)
        return
      }
      let transaction = parsed.transaction
      if (seenIds.has(transaction.id)) {
        transaction = { ...transaction, id: makeId('tx', `${index}-${transaction.date}`) }
      }
      seenIds.add(transaction.id)
      transactions.push(transaction)
    })
  }

  const settingsSource = isRecord(source.settings) ? source.settings : {}
  const lastPaymentMethodId =
    typeof settingsSource.lastPaymentMethodId === 'string' &&
    context.methodIds.has(settingsSource.lastPaymentMethodId)
      ? settingsSource.lastPaymentMethodId
      : undefined
  const lastCategoryByTypeRaw = isRecord(settingsSource.lastCategoryByType)
    ? settingsSource.lastCategoryByType
    : {}
  const lastCategoryByType: AppData['settings']['lastCategoryByType'] = {}
  if (
    typeof lastCategoryByTypeRaw.expense === 'string' &&
    context.expenseIds.has(lastCategoryByTypeRaw.expense)
  ) {
    lastCategoryByType.expense = lastCategoryByTypeRaw.expense
  }
  if (
    typeof lastCategoryByTypeRaw.income === 'string' &&
    context.incomeIds.has(lastCategoryByTypeRaw.income)
  ) {
    lastCategoryByType.income = lastCategoryByTypeRaw.income
  }

  const driveAutoBackup: DriveAutoBackupMode =
    settingsSource.driveAutoBackup === 'daily' || settingsSource.driveAutoBackup === 'weekly'
      ? settingsSource.driveAutoBackup
      : 'off'

  return {
    data: {
      version: CURRENT_SCHEMA_VERSION,
      createdAt: typeof source.createdAt === 'string' ? source.createdAt : new Date().toISOString(),
      transactions,
      expenseCategories,
      incomeCategories,
      paymentMethods,
      budgets: normalizeBudgets(source.budgets),
      settings: {
        theme: normalizeTheme(settingsSource.theme),
        ...(lastPaymentMethodId ? { lastPaymentMethodId } : {}),
        ...(Object.keys(lastCategoryByType).length > 0 ? { lastCategoryByType } : {}),
        driveAutoBackup,
      },
      profile: normalizeProfile(source.profile),
      backup: normalizeBackupMeta(source.backup),
    },
    warnings,
  }
}
