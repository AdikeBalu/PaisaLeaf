import type {
  Category,
  CategorySlice,
  MonthPoint,
  PaymentMethod,
  Transaction,
  Totals,
} from '../types'
import { addMonths, financialMonthKey, monthKeyOf, monthShort, monthsBack } from './date'

/**
 * Every month-scoped helper accepts `startDay` so a user who runs a non-calendar
 * financial month (for example the 25th) gets consistent buckets everywhere.
 * The default of 1 keeps the original calendar-month behaviour.
 */
function bucketKey(iso: string, startDay = 1): string {
  return startDay === 1 ? monthKeyOf(iso) : financialMonthKey(iso, startDay)
}

export function txTotals(transactions: Transaction[]): Totals {
  let income = 0
  let expense = 0
  for (const tx of transactions) {
    if (tx.type === 'income') income += tx.amount
    else expense += tx.amount
  }
  return { income, expense, net: income - expense }
}

export function txsForMonth(
  transactions: Transaction[],
  monthKey: string,
  startDay = 1,
): Transaction[] {
  return transactions.filter((tx) => bucketKey(tx.date, startDay) === monthKey)
}

export function sortTransactions(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.createdAt < b.createdAt ? 1 : -1
  })
}

const FALLBACK_CATEGORY: Category = {
  id: 'uncategorized',
  name: 'Uncategorized',
  icon: 'other',
  color: '#8C9A8F',
}

export function categoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  type: 'income' | 'expense' = 'expense',
): CategorySlice[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const totals = new Map<string, { category: Category; total: number; count: number }>()
  let grandTotal = 0

  for (const tx of transactions) {
    if (tx.type !== type) continue
    const category = byId.get(tx.categoryId) ?? FALLBACK_CATEGORY
    const current = totals.get(category.id) ?? { category, total: 0, count: 0 }
    current.total += tx.amount
    current.count += 1
    totals.set(category.id, current)
    grandTotal += tx.amount
  }

  return [...totals.values()]
    .map((entry) => ({
      ...entry,
      percent: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)
}

export interface PaymentSlice {
  method: PaymentMethod
  total: number
  count: number
  percent: number
}

export function paymentBreakdown(
  transactions: Transaction[],
  methods: PaymentMethod[],
  type: 'income' | 'expense' = 'expense',
): PaymentSlice[] {
  const byId = new Map(methods.map((method) => [method.id, method]))
  const fallback: PaymentMethod = { id: 'unknown', name: 'Other', icon: 'wallet' }
  const totals = new Map<string, { method: PaymentMethod; total: number; count: number }>()
  let grandTotal = 0

  for (const tx of transactions) {
    if (tx.type !== type) continue
    const method = byId.get(tx.paymentMethodId) ?? fallback
    const current = totals.get(method.id) ?? { method, total: 0, count: 0 }
    current.total += tx.amount
    current.count += 1
    totals.set(method.id, current)
    grandTotal += tx.amount
  }

  return [...totals.values()]
    .map((entry) => ({
      ...entry,
      percent: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)
}

export function monthlySeries(
  transactions: Transaction[],
  endMonthKey: string,
  count: number,
  startDay = 1,
): MonthPoint[] {
  const keys = monthsBack(endMonthKey, count)
  const map = new Map<string, { income: number; expense: number }>(
    keys.map((key) => [key, { income: 0, expense: 0 }]),
  )

  for (const tx of transactions) {
    const key = bucketKey(tx.date, startDay)
    const bucket = map.get(key)
    if (!bucket) continue
    if (tx.type === 'income') bucket.income += tx.amount
    else bucket.expense += tx.amount
  }

  return keys.map((key) => {
    const bucket = map.get(key) ?? { income: 0, expense: 0 }
    return {
      key,
      label: monthShort(key),
      shortLabel: monthShort(key),
      income: bucket.income,
      expense: bucket.expense,
      savings: bucket.income - bucket.expense,
    }
  })
}

export interface BalancePoint {
  key: string
  label: string
  value: number
}

/** Closing balance at the end of each month, for a compact sparkline. */
export function balanceSeries(
  transactions: Transaction[],
  endMonthKey: string,
  count: number,
  startDay = 1,
): BalancePoint[] {
  const keys = monthsBack(endMonthKey, count)
  return keys.map((key) => {
    let balance = 0
    for (const tx of transactions) {
      if (bucketKey(tx.date, startDay) > key) continue
      balance += tx.type === 'income' ? tx.amount : -tx.amount
    }
    return { key, label: monthShort(key), value: balance }
  })
}

export function spentInCategory(
  transactions: Transaction[],
  monthKey: string,
  categoryId: string,
  startDay = 1,
): number {
  let total = 0
  for (const tx of transactions) {
    if (
      tx.type === 'expense' &&
      tx.categoryId === categoryId &&
      bucketKey(tx.date, startDay) === monthKey
    ) {
      total += tx.amount
    }
  }
  return total
}

export function spentInMonth(
  transactions: Transaction[],
  monthKey: string,
  startDay = 1,
): number {
  let total = 0
  for (const tx of transactions) {
    if (tx.type === 'expense' && bucketKey(tx.date, startDay) === monthKey) total += tx.amount
  }
  return total
}

export type BudgetState = 'unset' | 'good' | 'warning' | 'over'

export interface BudgetLine {
  category: Category
  budget: number
  spent: number
  remaining: number
  percent: number
  state: BudgetState
}

export function budgetState(spent: number, budget: number): BudgetState {
  if (budget <= 0) return 'unset'
  const percent = (spent / budget) * 100
  if (percent >= 100) return 'over'
  if (percent >= 80) return 'warning'
  return 'good'
}

export function categoryBudgetLines(
  transactions: Transaction[],
  categories: Category[],
  budgets: Record<string, number>,
  monthKey: string,
  startDay = 1,
): BudgetLine[] {
  return categories.map((category) => {
    const budget = budgets[category.id] ?? 0
    const spent = spentInCategory(transactions, monthKey, category.id, startDay)
    const percent = budget > 0 ? (spent / budget) * 100 : 0
    return {
      category,
      budget,
      spent,
      remaining: budget - spent,
      percent,
      state: budgetState(spent, budget),
    }
  })
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

export function transactionMonths(transactions: Transaction[], startDay = 1): string[] {
  const set = new Set(transactions.map((tx) => bucketKey(tx.date, startDay)))
  return [...set].sort((a, b) => (a < b ? 1 : -1))
}

export function previousMonth(monthKey: string): string {
  return addMonths(monthKey, -1)
}

export function countByCategory(transactions: Transaction[], categoryId: string): number {
  return transactions.reduce(
    (count, tx) => (tx.categoryId === categoryId ? count + 1 : count),
    0,
  )
}

export function countByPaymentMethod(transactions: Transaction[], methodId: string): number {
  return transactions.reduce(
    (count, tx) => (tx.paymentMethodId === methodId ? count + 1 : count),
    0,
  )
}

export function savingsRate(income: number, expense: number): number {
  if (income <= 0) return 0
  return Math.max(((income - expense) / income) * 100, -999)
}
