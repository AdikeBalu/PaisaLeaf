import type { Category, PaymentMethod, Transaction } from '../types'
import { formatINR } from './format'

/**
 * Small, dependency-free CSV codec. Handles quoted fields, embedded newlines,
 * escaped quotes, a UTF-8 BOM and comma/semicolon/tab delimiters.
 */

export type Delimiter = ',' | ';' | '\t'

export function detectDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 4000)
  const counts: Record<Delimiter, number> = {
    ',': (sample.match(/,/g) ?? []).length,
    ';': (sample.match(/;/g) ?? []).length,
    '\t': (sample.match(/\t/g) ?? []).length,
  }
  return (Object.entries(counts) as [Delimiter, number][]).sort((a, b) => b[1] - a[1])[0][0]
}

export function parseCsv(text: string, delimiter?: Delimiter): string[][] {
  const input = text.replace(/^\uFEFF/, '')
  const sep = delimiter ?? detectDelimiter(input)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      quoted = true
    } else if (char === sep) {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1
      row.push(field)
      field = ''
      if (row.some((cell) => cell.trim() !== '')) rows.push(row)
      row = []
    } else {
      field += char
    }
  }

  row.push(field)
  if (row.some((cell) => cell.trim() !== '')) rows.push(row)
  return rows
}

function escapeCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')
}

export const TRANSACTION_CSV_HEADERS = [
  'Date',
  'Type',
  'Name',
  'Amount',
  'Category',
  'Payment Method',
  'Notes',
  'Sample',
  'Id',
  'Created At',
  'Updated At',
] as const

export function transactionsToCsv(
  transactions: Transaction[],
  categories: Category[],
  methods: PaymentMethod[],
): string {
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  const methodById = new Map(methods.map((method) => [method.id, method]))
  const rows: unknown[][] = [TRANSACTION_CSV_HEADERS as unknown as string[]]

  for (const tx of [...transactions].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push([
      tx.date,
      tx.type,
      tx.name,
      tx.amount.toFixed(2),
      categoryById.get(tx.categoryId)?.name ?? '',
      methodById.get(tx.paymentMethodId)?.name ?? '',
      tx.notes,
      tx.sample ? 'yes' : '',
      tx.id,
      tx.createdAt,
      tx.updatedAt,
    ])
  }

  return toCsv(rows)
}

/** Human-readable summary sheet used by the XLSX export. */
export function summaryRows(
  transactions: Transaction[],
  categories: Category[],
  methods: PaymentMethod[],
): unknown[][] {
  const income = transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0)
  const expense = transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0)
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  const byCategory = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue
    const name = categoryById.get(tx.categoryId)?.name ?? 'Uncategorised'
    byCategory.set(name, (byCategory.get(name) ?? 0) + tx.amount)
  }
  const byMethod = new Map<string, number>()
  const methodById = new Map(methods.map((method) => [method.id, method]))
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue
    const name = methodById.get(tx.paymentMethodId)?.name ?? 'Other'
    byMethod.set(name, (byMethod.get(name) ?? 0) + tx.amount)
  }

  return [
    ['PaisaLeaf export summary'],
    [],
    ['Transactions', transactions.length],
    ['Income', formatINR(income)],
    ['Expenses', formatINR(expense)],
    ['Net', formatINR(income - expense)],
    [],
    ['Expenses by category'],
    ...[...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([name, total]) => [name, formatINR(total)]),
    [],
    ['Expenses by payment method'],
    ...[...byMethod.entries()].sort((a, b) => b[1] - a[1]).map(([name, total]) => [name, formatINR(total)]),
  ]
}
