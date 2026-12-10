import type { AppData, Category, PaymentMethod, Transaction } from '../types'
import { CURRENT_SCHEMA_VERSION } from './data'
import { fileStamp } from './download'
import { isValidISODate } from './date'
import {
  makeId,
  normalizeAppData,
  parseTransaction,
  transactionContext,
} from './validation'

/**
 * Backup envelope and restore pipeline.
 *
 * A backup is a JSON envelope rather than a bare AppData object so a future
 * format change can be detected instead of silently misread. Restoring also
 * accepts a bare AppData object for files produced by earlier builds.
 */

export const BACKUP_APP = 'paisaleaf'
const LEGACY_BACKUP_APP = 'artha'
export const BACKUP_FORMAT_VERSION = 1
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024

export interface BackupPayload {
  app: typeof BACKUP_APP
  formatVersion: number
  schemaVersion: number
  exportedAt: string
  counts: {
    transactions: number
    expenseCategories: number
    incomeCategories: number
    paymentMethods: number
    budgets: number
  }
  data: AppData
}

export function buildBackup(data: AppData): BackupPayload {
  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    counts: {
      transactions: data.transactions.length,
      expenseCategories: data.expenseCategories.length,
      incomeCategories: data.incomeCategories.length,
      paymentMethods: data.paymentMethods.length,
      budgets: Object.keys(data.budgets).length,
    },
    data,
  }
}

export function backupFileName(date = new Date()): string {
  return `paisaleaf-backup-${fileStamp(date)}.json`
}

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2)
}

export interface BackupValidation {
  ok: boolean
  data?: AppData
  errors: string[]
  warnings: string[]
  meta?: {
    exportedAt?: string
    schemaVersion?: number
    counts: BackupPayload['counts']
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Validates a parsed backup object. Structural problems are errors (nothing is
 * written); individual transaction problems are collected and reported before
 * the caller decides whether to continue.
 */
export function validateBackupPayload(raw: unknown): BackupValidation {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isRecord(raw)) {
    return { ok: false, errors: ['This file does not contain a JSON object.'], warnings }
  }

  if ('app' in raw && raw.app !== BACKUP_APP && raw.app !== LEGACY_BACKUP_APP) {
    return { ok: false, errors: ['This is not a PaisaLeaf backup file.'], warnings }
  }

  const container = isRecord(raw.data) ? raw.data : raw
  if (!Array.isArray(container.transactions)) {
    errors.push('The backup has no transaction list.')
  }
  if ('expenseCategories' in container && !Array.isArray(container.expenseCategories)) {
    errors.push('Expense categories are not a list.')
  }
  if ('incomeCategories' in container && !Array.isArray(container.incomeCategories)) {
    errors.push('Income categories are not a list.')
  }
  if ('paymentMethods' in container && !Array.isArray(container.paymentMethods)) {
    errors.push('Payment methods are not a list.')
  }
  if ('budgets' in container && !isRecord(container.budgets)) {
    errors.push('Budgets are not an object keyed by month.')
  }

  const normalized = normalizeAppData(container)
  const context = transactionContext(normalized.data)
  const expenseFallback = normalized.data.expenseCategories[0]?.id ?? ''
  const methodFallback = normalized.data.paymentMethods[0]?.id ?? ''

  if (Array.isArray(container.transactions)) {
    container.transactions.forEach((entry, index) => {
      if (!isRecord(entry)) {
        warnings.push(`Row ${index + 1} is not a transaction and was skipped.`)
        return
      }
      const date = typeof entry.date === 'string' ? entry.date : ''
      if (date && !isValidISODate(date)) {
        warnings.push(`Row ${index + 1} has the invalid date “${date}” and was skipped.`)
        return
      }
      const parsed = parseTransaction(
        entry,
        index,
        context,
        expenseFallback,
        methodFallback,
        true,
      )
      if (!parsed.transaction) {
        warnings.push(parsed.error ?? `Row ${index + 1} could not be read.`)
      }
    })
  }

  if (isRecord(container.budgets)) {
    for (const key of Object.keys(container.budgets)) {
      if (!/^\d{4}-\d{2}$/.test(key)) {
        warnings.push(`Budget month “${key}” is not a valid YYYY-MM key.`)
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors, warnings }

  return {
    ok: true,
    data: normalized.data,
    errors,
    warnings,
    meta: {
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : undefined,
      schemaVersion:
        typeof raw.schemaVersion === 'number' ? raw.schemaVersion : undefined,
      counts: {
        transactions: normalized.data.transactions.length,
        expenseCategories: normalized.data.expenseCategories.length,
        incomeCategories: normalized.data.incomeCategories.length,
        paymentMethods: normalized.data.paymentMethods.length,
        budgets: Object.keys(normalized.data.budgets).length,
      },
    },
  }
}

export function parseBackupText(text: string): BackupValidation {
  const bytes = new Blob([text]).size
  if (bytes > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      errors: ['That file is larger than 25 MB. It does not look like a PaisaLeaf backup.'],
      warnings: [],
    }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return {
      ok: false,
      errors: ['This file is not valid JSON. Choose a PaisaLeaf .json backup.'],
      warnings: [],
    }
  }
  return validateBackupPayload(parsed)
}

/* ------------------------------------------------------------------ */
/* Merge                                                               */
/* ------------------------------------------------------------------ */

export function transactionFingerprint(tx: {
  type: string
  date: string
  amount: number
  name: string
  categoryId: string
}): string {
  return [
    tx.type,
    tx.date,
    tx.amount.toFixed(2),
    tx.name.trim().toLowerCase(),
    tx.categoryId,
  ].join('|')
}

export interface MergeStats {
  transactionsAdded: number
  transactionsSkipped: number
  categoriesAdded: number
  paymentMethodsAdded: number
  budgetsMerged: number
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function mergeCategories(
  current: Category[],
  incoming: Category[],
): { list: Category[]; map: Map<string, string>; added: number } {
  const list = [...current]
  const byId = new Map(current.map((category) => [category.id, category]))
  const byName = new Map(
    current.map((category) => [category.name.trim().toLowerCase(), category]),
  )
  const map = new Map<string, string>()
  let added = 0

  for (const category of incoming) {
    const direct = byId.get(category.id)
    if (direct) {
      map.set(category.id, direct.id)
      continue
    }
    const named = byName.get(category.name.trim().toLowerCase())
    if (named) {
      map.set(category.id, named.id)
      continue
    }
    const copy = clone(category)
    list.push(copy)
    byId.set(copy.id, copy)
    byName.set(copy.name.trim().toLowerCase(), copy)
    map.set(category.id, copy.id)
    added += 1
  }

  return { list, map, added }
}

function mergePaymentMethods(
  current: PaymentMethod[],
  incoming: PaymentMethod[],
): { list: PaymentMethod[]; map: Map<string, string>; added: number } {
  const list = [...current]
  const byId = new Map(current.map((method) => [method.id, method]))
  const byName = new Map(
    current.map((method) => [method.name.trim().toLowerCase(), method]),
  )
  const map = new Map<string, string>()
  let added = 0

  for (const method of incoming) {
    const direct = byId.get(method.id)
    if (direct) {
      map.set(method.id, direct.id)
      continue
    }
    const named = byName.get(method.name.trim().toLowerCase())
    if (named) {
      map.set(method.id, named.id)
      continue
    }
    const copy = clone(method)
    list.push(copy)
    byId.set(copy.id, copy)
    byName.set(copy.name.trim().toLowerCase(), copy)
    map.set(method.id, copy.id)
    added += 1
  }

  return { list, map, added }
}

/**
 * Merge keeps the current ledger as the base. Incoming records are added only
 * when their fingerprint is new, so restoring the same backup twice is safe.
 */
export function mergeData(
  current: AppData,
  incoming: AppData,
): { data: AppData; stats: MergeStats } {
  const expense = mergeCategories(current.expenseCategories, incoming.expenseCategories)
  const income = mergeCategories(current.incomeCategories, incoming.incomeCategories)
  const methods = mergePaymentMethods(current.paymentMethods, incoming.paymentMethods)

  const stats: MergeStats = {
    transactionsAdded: 0,
    transactionsSkipped: 0,
    categoriesAdded: expense.added + income.added,
    paymentMethodsAdded: methods.added,
    budgetsMerged: 0,
  }

  const existingIds = new Set(current.transactions.map((tx) => tx.id))
  const fingerprints = new Set(current.transactions.map(transactionFingerprint))
  const transactions: Transaction[] = [...current.transactions]

  for (const tx of incoming.transactions) {
    const remapped: Transaction = {
      ...tx,
      categoryId:
        expense.map.get(tx.categoryId) ?? income.map.get(tx.categoryId) ?? tx.categoryId,
      paymentMethodId: methods.map.get(tx.paymentMethodId) ?? tx.paymentMethodId,
      sample: tx.sample ? true : undefined,
    }
    if (fingerprints.has(transactionFingerprint(remapped))) {
      stats.transactionsSkipped += 1
      continue
    }
    if (existingIds.has(remapped.id)) {
      remapped.id = makeId('tx', `${remapped.date}-${transactions.length}`)
    }
    existingIds.add(remapped.id)
    fingerprints.add(transactionFingerprint(remapped))
    transactions.push(remapped)
    stats.transactionsAdded += 1
  }

  const budgets = clone(current.budgets)
  for (const [month, incomingBudget] of Object.entries(incoming.budgets)) {
    const target = budgets[month]
    if (!target) {
      budgets[month] = clone(incomingBudget)
      stats.budgetsMerged += 1
      continue
    }
    let changed = false
    if (target.overall <= 0 && incomingBudget.overall > 0) {
      target.overall = incomingBudget.overall
      changed = true
    }
    for (const [categoryId, amount] of Object.entries(incomingBudget.categories)) {
      if (!(categoryId in target.categories) && amount > 0) {
        target.categories[categoryId] = amount
        changed = true
      }
    }
    if (changed) stats.budgetsMerged += 1
  }

  const adoptIdentity = !current.profile.name && Boolean(incoming.profile.name)
  const adoptBudget =
    current.profile.defaultMonthlyBudget <= 0 && incoming.profile.defaultMonthlyBudget > 0

  return {
    data: {
      ...current,
      transactions,
      expenseCategories: expense.list,
      incomeCategories: income.list,
      paymentMethods: methods.list,
      budgets,
      profile: {
        ...current.profile,
        name: adoptIdentity ? incoming.profile.name : current.profile.name,
        avatar: current.profile.avatar || incoming.profile.avatar,
        defaultMonthlyBudget: adoptBudget
          ? incoming.profile.defaultMonthlyBudget
          : current.profile.defaultMonthlyBudget,
        monthStartDay:
          current.profile.monthStartDay === 1 && incoming.profile.monthStartDay !== 1
            ? incoming.profile.monthStartDay
            : current.profile.monthStartDay,
        dateFormat:
          adoptIdentity && incoming.profile.dateFormat
            ? incoming.profile.dateFormat
            : current.profile.dateFormat,
      },
    },
    stats,
  }
}
