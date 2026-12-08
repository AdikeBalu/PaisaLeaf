import type { AppData } from '../types'
import { summaryRows, TRANSACTION_CSV_HEADERS, transactionsToCsv } from './csv'
import { downloadText, fileStamp } from './download'
import { formatINR } from './format'

/**
 * XLSX support is loaded on demand so the main bundle does not pay for the
 * spreadsheet parser until the user actually exports or imports a workbook.
 */

function rowsFromSheet(rows: unknown[][]): string[][] {
  return rows.map((row) =>
    row.map((value) => {
      if (value instanceof Date) {
        const pad = (n: number) => String(n).padStart(2, '0')
        return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
      }
      if (value === null || value === undefined) return ''
      return String(value)
    }),
  )
}

export async function readXlsxRows(file: File): Promise<string[][]> {
  const XLSX = await import('xlsx')
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) throw new Error('The workbook has no sheets.')
  const sheet = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  })
  return rowsFromSheet(rows)
}

export async function exportXlsx(data: AppData): Promise<void> {
  const XLSX = await import('xlsx')
  const workbook = XLSX.utils.book_new()
  const expenseById = new Map(data.expenseCategories.map((c) => [c.id, c]))
  const incomeById = new Map(data.incomeCategories.map((c) => [c.id, c]))
  const methodById = new Map(data.paymentMethods.map((m) => [m.id, m]))

  const transactionRows: unknown[][] = [
    TRANSACTION_CSV_HEADERS as unknown as string[],
    ...[...data.transactions]
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((tx) => [
        tx.date,
        tx.type,
        tx.name,
        tx.amount,
        (tx.type === 'expense' ? expenseById : incomeById).get(tx.categoryId)?.name ?? '',
        methodById.get(tx.paymentMethodId)?.name ?? '',
        tx.notes,
        tx.sample ? 'yes' : '',
        tx.id,
        tx.createdAt,
        tx.updatedAt,
      ]),
  ]

  const transactionSheet = XLSX.utils.aoa_to_sheet(transactionRows)
  transactionSheet['!cols'] = [
    { wch: 12 },
    { wch: 10 },
    { wch: 32 },
    { wch: 12 },
    { wch: 18 },
    { wch: 16 },
    { wch: 36 },
    { wch: 8 },
    { wch: 38 },
  ]
  XLSX.utils.book_append_sheet(workbook, transactionSheet, 'Transactions')

  const summary = summaryRows(
    data.transactions,
    [...data.expenseCategories, ...data.incomeCategories],
    data.paymentMethods,
  )
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(summary), 'Summary')
  XLSX.writeFile(workbook, `paisaleaf-transactions-${fileStamp()}.xlsx`)
}

export function exportCsv(data: AppData): void {
  const csv = transactionsToCsv(
    data.transactions,
    [...data.expenseCategories, ...data.incomeCategories],
    data.paymentMethods,
  )
  downloadText(`paisaleaf-transactions-${fileStamp()}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8')
}

export function backupSummaryText(data: AppData): string {
  const income = data.transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0)
  const expense = data.transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0)
  return `${data.transactions.length} transactions · ${formatINR(income - expense)} net`
}
