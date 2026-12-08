import type {
  AppData,
  Category,
  PaymentMethod,
  Transaction,
  TxType,
} from '../types'
import { CATEGORY_COLORS } from './data'
import { isValidISODate, pad2, toISO } from './date'
import { makeId } from './validation'
import { transactionFingerprint } from './backup'

/**
 * CSV/XLSX import pipeline: column mapping, forgiving value parsing, duplicate
 * detection and preview. Nothing is written until the caller applies a preview.
 */

export type ImportFieldKey =
  | 'date'
  | 'name'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'type'
  | 'category'
  | 'paymentMethod'
  | 'notes'

export interface ImportMapping {
  date: number
  name: number
  amount: number
  debit: number
  credit: number
  type: number
  category: number
  paymentMethod: number
  notes: number
}

export const IMPORT_FIELDS: {
  key: ImportFieldKey
  label: string
  required?: boolean
  hint?: string
}[] = [
  { key: 'date', label: 'Date', required: true },
  { key: 'name', label: 'Description', required: true },
  { key: 'amount', label: 'Amount', hint: 'One signed or unsigned amount column' },
  { key: 'debit', label: 'Debit column', hint: 'Optional separate expense column' },
  { key: 'credit', label: 'Credit column', hint: 'Optional separate income column' },
  { key: 'type', label: 'Type', hint: 'income / expense, credit / debit' },
  { key: 'category', label: 'Category' },
  { key: 'paymentMethod', label: 'Payment method' },
  { key: 'notes', label: 'Notes' },
]

const ALIASES: Record<ImportFieldKey, string[]> = {
  date: ['date', 'transaction date', 'txn date', 'posted', 'posting date', 'value date', 'when'],
  name: ['name', 'description', 'details', 'particulars', 'particular', 'narration', 'merchant', 'transaction'],
  amount: ['amount', 'value', 'transaction amount', 'amt', 'money'],
  debit: ['debit', 'withdrawal', 'withdrawals', 'dr', 'debit amount', 'expense', 'spent'],
  credit: ['credit', 'deposit', 'deposits', 'cr', 'credit amount', 'income', 'received'],
  type: ['type', 'direction', 'dr/cr', 'transaction type', 'kind'],
  category: ['category', 'categories', 'tag', 'group'],
  paymentMethod: ['payment method', 'payment', 'method', 'account', 'card', 'paid with', 'mode'],
  notes: ['notes', 'note', 'memo', 'comment', 'remarks'],
}

function cleanHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function emptyMapping(): ImportMapping {
  return {
    date: -1,
    name: -1,
    amount: -1,
    debit: -1,
    credit: -1,
    type: -1,
    category: -1,
    paymentMethod: -1,
    notes: -1,
  }
}

export function guessMapping(headers: string[]): ImportMapping {
  const mapping = emptyMapping()
  const normalised = headers.map(cleanHeader)
  for (const field of IMPORT_FIELDS) {
    const aliases = ALIASES[field.key]
    const index = normalised.findIndex((header) => aliases.includes(header))
    if (index >= 0) mapping[field.key] = index
  }
  return mapping
}

export function mappingIsUsable(mapping: ImportMapping): boolean {
  const hasAmount =
    mapping.amount >= 0 || mapping.debit >= 0 || mapping.credit >= 0
  return mapping.date >= 0 && mapping.name >= 0 && hasAmount
}

/* ------------------------------------------------------------------ */
/* Value parsing                                                       */
/* ------------------------------------------------------------------ */

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
}

function fromParts(year: number, month: number, day: number): string | null {
  if (year < 100) year += year >= 70 ? 1900 : 2000
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/**
 * Accepts ISO dates, day-first slash/dash dates (the common Indian format),
 * month names and Excel serial numbers. Day-first is deliberate: 03/04/2026
 * means 3 April, not 4 March.
 */
export function parseFlexibleDate(value: string): string | null {
  const text = value.trim()
  if (!text) return null
  if (isValidISODate(text)) return text

  const isoLike = text.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/)
  if (isoLike) return fromParts(Number(isoLike[1]), Number(isoLike[2]), Number(isoLike[3]))

  const numeric = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (numeric) {
    return fromParts(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]))
  }

  const named = text.match(/^(\d{1,2})[\s-]([A-Za-z]{3,9})[\s,-]+(\d{2,4})$/)
  if (named) {
    const month = MONTH_NAMES[named[2].slice(0, 4).toLowerCase()] ?? MONTH_NAMES[named[2].slice(0, 3).toLowerCase()]
    if (month) return fromParts(Number(named[3]), month, Number(named[1]))
  }

  const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (compact) return fromParts(Number(compact[1]), Number(compact[2]), Number(compact[3]))

  // Excel serial dates (1900 date system), only when the value is plausible.
  if (/^\d+(\.\d+)?$/.test(text)) {
    const serial = Number(text)
    if (serial > 20000 && serial < 80000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000)
      return toISO(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
    }
  }

  const parsed = new Date(text)
  if (!Number.isNaN(parsed.getTime())) {
    return toISO(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()))
  }
  return null
}

export function parseFlexibleNumber(value: string): number | null {
  let text = value.trim()
  if (!text) return null
  const negative = /^\(.*\)$/.test(text) || /^-/.test(text)
  text = text.replace(/[()]/g, '')
  text = text.replace(/(?:₹|rs\.?|inr|usd|\$)/gi, '')
  text = text.replace(/[,\s]/g, '')
  const match = text.match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const amount = Number(match[0])
  if (!Number.isFinite(amount)) return null
  return Math.abs(negative ? -amount : amount)
}

const INCOME_WORDS = new Set(['income', 'credit', 'cr', 'in', 'received', 'deposit', 'earning', 'earnings'])
const EXPENSE_WORDS = new Set(['expense', 'debit', 'dr', 'out', 'spent', 'spend', 'payment', 'withdrawal'])

export function parseTypeWord(value: string): TxType | null {
  const word = value.trim().toLowerCase()
  if (INCOME_WORDS.has(word)) return 'income'
  if (EXPENSE_WORDS.has(word)) return 'expense'
  return null
}

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

export type RowStatus = 'ready' | 'duplicate' | 'invalid'

export interface ImportPreviewRow {
  rowNumber: number
  status: RowStatus
  reason?: string
  transaction?: Transaction
  values: string[]
}

export interface ImportPreview {
  headers: string[]
  mapping: ImportMapping
  rows: ImportPreviewRow[]
  ready: number
  duplicates: number
  invalid: number
  categories: Category[]
  paymentMethods: PaymentMethod[]
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
}

function cell(row: string[], index: number): string {
  if (index < 0) return ''
  return (row[index] ?? '').trim()
}

export function analyzeRows(
  rows: string[][],
  mapping: ImportMapping,
  data: AppData,
  options: { skipDuplicates?: boolean } = {},
): ImportPreview {
  const headers = rows[0] ?? []
  const body = rows.slice(1)
  const expenseByName = new Map(
    data.expenseCategories.map((category) => [category.name.trim().toLowerCase(), category]),
  )
  const incomeByName = new Map(
    data.incomeCategories.map((category) => [category.name.trim().toLowerCase(), category]),
  )
  const methodByName = new Map(
    data.paymentMethods.map((method) => [method.name.trim().toLowerCase(), method]),
  )
  const newCategories: Category[] = []
  const newMethods: PaymentMethod[] = []
  const fingerprints = new Set(data.transactions.map(transactionFingerprint))
  const previewRows: ImportPreviewRow[] = []

  const resolveCategory = (name: string, type: TxType, rowNumber: number): Category => {
    const key = name.trim().toLowerCase()
    const existing =
      type === 'expense' ? expenseByName.get(key) : incomeByName.get(key)
    if (existing) return existing

    const id = `${type === 'expense' ? 'exp' : 'inc'}-import-${slug(name) || rowNumber}`
    const category: Category = {
      id,
      name: name.trim().slice(0, 40),
      icon: 'other',
      color: CATEGORY_COLORS[(newCategories.length + rowNumber) % CATEGORY_COLORS.length],
    }
    if (type === 'expense') expenseByName.set(key, category)
    else incomeByName.set(key, category)
    newCategories.push(category)
    return category
  }

  const resolveMethod = (name: string, rowNumber: number): PaymentMethod => {
    const key = name.trim().toLowerCase()
    const existing = methodByName.get(key)
    if (existing) return existing
    const method: PaymentMethod = {
      id: `pm-import-${slug(name) || rowNumber}`,
      name: name.trim().slice(0, 30),
      icon: 'wallet',
    }
    methodByName.set(key, method)
    newMethods.push(method)
    return method
  }

  body.forEach((row, index) => {
    if (row.every((entry) => entry.trim() === '')) return
    const rowNumber = index + 2
    const rawDate = cell(row, mapping.date)
    const rawName = cell(row, mapping.name)
    const rawNotes = cell(row, mapping.notes)

    if (!rawDate && !rawName && !cell(row, mapping.amount)) {
      previewRows.push({ rowNumber, status: 'invalid', reason: 'Empty row', values: row })
      return
    }

    const date = parseFlexibleDate(rawDate)
    if (!date) {
      previewRows.push({
        rowNumber,
        status: 'invalid',
        reason: rawDate ? `Unreadable date “${rawDate}”` : 'Missing date',
        values: row,
      })
      return
    }
    if (!rawName) {
      previewRows.push({
        rowNumber,
        status: 'invalid',
        reason: 'Missing description',
        values: row,
      })
      return
    }

    const debit = parseFlexibleNumber(cell(row, mapping.debit))
    const credit = parseFlexibleNumber(cell(row, mapping.credit))
    const direct = parseFlexibleNumber(cell(row, mapping.amount))
    const amount = credit ?? direct ?? debit
    if (amount === null || amount <= 0) {
      previewRows.push({
        rowNumber,
        status: 'invalid',
        reason: 'Missing or zero amount',
        values: row,
      })
      return
    }

    let type: TxType =
      parseTypeWord(cell(row, mapping.type)) ??
      (credit !== null && debit === null ? 'income' : 'expense')

    const categoryName = cell(row, mapping.category)
    if (categoryName) {
      if (incomeByName.has(categoryName.toLowerCase()) && !expenseByName.has(categoryName.toLowerCase())) {
        type = 'income'
      } else if (
        expenseByName.has(categoryName.toLowerCase()) &&
        !incomeByName.has(categoryName.toLowerCase())
      ) {
        type = 'expense'
      }
    }

    const fallbackCategory =
      type === 'expense' ? data.expenseCategories[0] : data.incomeCategories[0]
    const category = categoryName
      ? resolveCategory(categoryName, type, rowNumber)
      : (fallbackCategory ?? resolveCategory('Uncategorised', type, rowNumber))
    const methodName = cell(row, mapping.paymentMethod)
    const method = methodName
      ? resolveMethod(methodName, rowNumber)
      : (data.paymentMethods[0] ?? resolveMethod('Cash', rowNumber))

    const now = new Date().toISOString()
    const transaction: Transaction = {
      id: makeId('tx', `${rowNumber}-${date}`),
      type,
      name: rawName.slice(0, 120),
      date,
      amount: Math.round(amount * 100) / 100,
      categoryId: category.id,
      paymentMethodId: method.id,
      notes: rawNotes.slice(0, 500),
      createdAt: now,
      updatedAt: now,
    }

    const fingerprint = transactionFingerprint(transaction)
    if (fingerprints.has(fingerprint)) {
      previewRows.push({
        rowNumber,
        status: 'duplicate',
        reason: 'Already in your ledger',
        transaction,
        values: row,
      })
      return
    }

    if (options.skipDuplicates !== false) fingerprints.add(fingerprint)
    previewRows.push({ rowNumber, status: 'ready', transaction, values: row })
  })

  return {
    headers,
    mapping,
    rows: previewRows,
    ready: previewRows.filter((row) => row.status === 'ready').length,
    duplicates: previewRows.filter((row) => row.status === 'duplicate').length,
    invalid: previewRows.filter((row) => row.status === 'invalid').length,
    categories: newCategories,
    paymentMethods: newMethods,
  }
}

export interface ImportApplyStats {
  transactionsAdded: number
  categoriesAdded: number
  paymentMethodsAdded: number
}

export function applyImport(
  data: AppData,
  preview: ImportPreview,
): { data: AppData; stats: ImportApplyStats } {
  const transactions = preview.rows
    .filter((row) => row.status === 'ready' && row.transaction)
    .map((row) => row.transaction as Transaction)

  const expenseNew = preview.categories.filter(
    (category) => category.id.startsWith('exp-'),
  )
  const incomeNew = preview.categories.filter((category) => category.id.startsWith('inc-'))

  return {
    data: {
      ...data,
      transactions: [...data.transactions, ...transactions],
      expenseCategories: [...data.expenseCategories, ...expenseNew],
      incomeCategories: [...data.incomeCategories, ...incomeNew],
      paymentMethods: [...data.paymentMethods, ...preview.paymentMethods],
    },
    stats: {
      transactionsAdded: transactions.length,
      categoriesAdded: preview.categories.length,
      paymentMethodsAdded: preview.paymentMethods.length,
    },
  }
}
