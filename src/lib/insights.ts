import type { AppData, Category, Transaction } from '../types'
import {
  categoryBudgetLines,
  categoryBreakdown,
  percentChange,
  savingsRate,
  txsForMonth,
  txTotals,
} from './analytics'
import {
  addMonths,
  daysBetween,
  daysElapsedInFinancialMonth,
  daysInFinancialMonth,
  daysLeftInFinancialMonth,
  financialMonthKey,
  financialMonthStart,
  monthKeyOf,
  monthLongLabel,
  parseISO,
  todayISO,
  toISO,
} from './date'
import { formatINR, formatPercent, pluralize } from './format'

/**
 * Rule-based smart insights. Every rule is a pure function of the ledger, so
 * the same month always produces the same advice. Insufficient data returns no
 * insight rather than a confident-sounding but meaningless statistic.
 */

export type InsightTone = 'positive' | 'warning' | 'critical' | 'neutral'

export type InsightCategory = 'budget' | 'spending' | 'savings' | 'pattern' | 'recurring'

export interface Insight {
  id: string
  tone: InsightTone
  category: InsightCategory
  title: string
  detail: string
  metric?: string
  comparison?: string
  suggestion?: string
  actionLabel?: string
  actionHref?: string
  priority: number
}

export interface RecurringItem {
  key: string
  name: string
  categoryId: string
  averageAmount: number
  occurrences: number
  monthsSeen: number
  lastDate: string
  nextDate: string
  confidence: 'high' | 'medium'
}

export interface InsightResult {
  insights: Insight[]
  recurring: RecurringItem[]
  monthsTracked: number
  hasData: boolean
  monthTransactions: number
  partialMonth: boolean
}

function shiftDate(iso: string, days: number): string {
  const date = parseISO(iso)
  date.setDate(date.getDate() + days)
  return toISO(date)
}

function clampDay(monthKey: string, day: number): string {
  const monthLength = daysInFinancialMonth(monthKey, 1)
  return `${monthKey}-${String(Math.min(day, monthLength)).padStart(2, '0')}`
}

/** Expenses from the previous financial month up to the same elapsed point. */
function previousPeriodTransactions(
  transactions: Transaction[],
  monthKey: string,
  startDay: number,
): Transaction[] {
  const elapsed = daysElapsedInFinancialMonth(monthKey, startDay)
  if (elapsed <= 0) return []
  const previousKey = addMonths(monthKey, -1)
  const start = financialMonthStart(previousKey, startDay)
  const cutoff = shiftDate(start, elapsed - 1)
  return transactions.filter((tx) => tx.date >= start && tx.date <= cutoff)
}

function previousPeriodExpenses(
  transactions: Transaction[],
  monthKey: string,
  startDay: number,
): number {
  return previousPeriodTransactions(transactions, monthKey, startDay).reduce(
    (sum, tx) => (tx.type === 'expense' ? sum + tx.amount : sum),
    0,
  )
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

function roundToNearest(value: number, step: number): number {
  return Math.round(value / step) * step
}

export interface CategoryLimitSuggestion {
  categoryId: string
  average: number
  suggested: number
  months: number
}

/**
 * Average monthly spend per expense category over the three financial months
 * before `monthKey`. The insight card and the budget editor both call this, so
 * the amount a user is offered is the amount they can apply.
 */
export function categoryLimitSuggestions(
  data: AppData,
  monthKey: string,
  startDay = data.profile.monthStartDay,
): Map<string, CategoryLimitSuggestion> {
  const lookback = new Set([
    addMonths(monthKey, -1),
    addMonths(monthKey, -2),
    addMonths(monthKey, -3),
  ])
  const totals = new Map<string, { total: number; months: Set<string> }>()

  for (const tx of data.transactions) {
    if (tx.type !== 'expense') continue
    const key = financialMonthKey(tx.date, startDay)
    if (!lookback.has(key)) continue
    const entry = totals.get(tx.categoryId) ?? { total: 0, months: new Set<string>() }
    entry.total += tx.amount
    entry.months.add(key)
    totals.set(tx.categoryId, entry)
  }

  const suggestions = new Map<string, CategoryLimitSuggestion>()
  for (const [categoryId, entry] of totals) {
    if (entry.months.size < 2) continue
    const average = entry.total / entry.months.size
    if (average < 500) continue
    suggestions.set(categoryId, {
      categoryId,
      average,
      suggested: Math.max(roundToNearest(average, 100), 500),
      months: entry.months.size,
    })
  }
  return suggestions
}

function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\d+/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detectRecurring(data: AppData, months = 6): RecurringItem[] {
  const startDay = data.profile.monthStartDay
  const currentMonth = data.transactions.reduce(
    (latest, tx) => {
      const key = financialMonthKey(tx.date, startDay)
      return key > latest ? key : latest
    },
    financialMonthKey(todayISO(), startDay),
  )
  const window = new Set(
    Array.from({ length: months }, (_, index) => addMonths(currentMonth, -index)),
  )

  const groups = new Map<
    string,
    { name: string; categoryId: string; amounts: number[]; dates: string[]; months: Set<string> }
  >()

  for (const tx of data.transactions) {
    if (tx.type !== 'expense') continue
    const key = normaliseName(tx.name)
    if (!key || key.length < 3) continue
    const monthKey = financialMonthKey(tx.date, startDay)
    if (!window.has(monthKey)) continue
    const group = groups.get(key) ?? {
      name: tx.name,
      categoryId: tx.categoryId,
      amounts: [],
      dates: [],
      months: new Set<string>(),
    }
    group.amounts.push(tx.amount)
    group.dates.push(tx.date)
    group.months.add(monthKey)
    groups.set(key, group)
  }

  const items: RecurringItem[] = []
  for (const [key, group] of groups) {
    if (group.months.size < 3) continue
    const average = group.amounts.reduce((sum, amount) => sum + amount, 0) / group.amounts.length
    if (average < 100) continue
    const max = Math.max(...group.amounts)
    const min = Math.min(...group.amounts)
    if (max / Math.max(min, 1) > 1.6) continue
    const lastDate = [...group.dates].sort().at(-1) as string
    const day = Number(lastDate.slice(8, 10))
    const nextMonth = addMonths(monthKeyOf(lastDate), 1)
    items.push({
      key,
      name: group.name,
      categoryId: group.categoryId,
      averageAmount: Math.round(average * 100) / 100,
      occurrences: group.amounts.length,
      monthsSeen: group.months.size,
      lastDate,
      nextDate: clampDay(nextMonth, day),
      confidence: group.months.size >= 4 ? 'high' : 'medium',
    })
  }

  return items.sort((a, b) => b.averageAmount - a.averageAmount).slice(0, 6)
}

export function buildInsights(data: AppData, monthKey: string): InsightResult {
  const startDay = data.profile.monthStartDay
  const monthTxs = txsForMonth(data.transactions, monthKey, startDay)
  const totals = txTotals(monthTxs)
  const previousMonth = addMonths(monthKey, -1)
  const previousTxs = txsForMonth(data.transactions, previousMonth, startDay)
  const previousTotals = txTotals(previousTxs)
  const monthsTracked = new Set(
    data.transactions.map((tx) => financialMonthKey(tx.date, startDay)),
  ).size
  const partialMonth =
    daysElapsedInFinancialMonth(monthKey, startDay) < daysInFinancialMonth(monthKey, startDay) &&
    daysElapsedInFinancialMonth(monthKey, startDay) > 0

  const insights: Insight[] = []
  const budget = data.budgets[monthKey]
  const overall = budget?.overall ?? 0
  const expenseCount = monthTxs.filter((tx) => tx.type === 'expense').length
  const budgetPercent = overall > 0 ? (totals.expense / overall) * 100 : 0
  const elapsedDays = daysElapsedInFinancialMonth(monthKey, startDay)
  const totalDays = daysInFinancialMonth(monthKey, startDay)
  const daysLeft = daysLeftInFinancialMonth(monthKey, startDay)

  /* Budget health -------------------------------------------------- */
  if (overall > 0) {
    const percent = (totals.expense / overall) * 100
    if (percent >= 100) {
      insights.push({
        id: 'budget-overall-over',
        tone: 'critical',
        category: 'budget',
        title: 'You are over the monthly budget',
        detail: `${formatINR(totals.expense)} spent against a ${formatINR(overall)} limit.`,
        metric: `${formatPercent(percent)} used`,
        suggestion:
          'Pause non-essential spending for the rest of the month, or adjust the limit if it was unrealistic.',
        actionLabel: 'Review budget',
        actionHref: '#/budgets',
        priority: 120,
      })
    } else if (percent >= 80) {
      insights.push({
        id: 'budget-overall-near',
        tone: 'warning',
        category: 'budget',
        title: 'The monthly budget is nearly used',
        detail: `${formatINR(overall - totals.expense)} left after spending ${formatINR(totals.expense)}.`,
        metric: `${formatPercent(percent)} used`,
        suggestion: 'A small margin remains. Keep the next few days light.',
        actionLabel: 'Review budget',
        actionHref: '#/budgets',
        priority: 100,
      })
    } else if (percent > 0 && percent < 50 && partialMonth) {
      insights.push({
        id: 'budget-overall-comfortable',
        tone: 'positive',
        category: 'budget',
        title: 'Spending is comfortably inside the budget',
        detail: `${formatPercent(percent)} of the ${formatINR(overall)} limit used so far.`,
        metric: `${formatINR(overall - totals.expense)} left`,
        suggestion: 'This is the point where saving the remainder feels easiest.',
        actionLabel: 'See budgets',
        actionHref: '#/budgets',
        priority: 45,
      })
    }
  } else if (totals.expense > 0) {
    insights.push({
      id: 'budget-missing',
      tone: 'neutral',
      category: 'budget',
      title: 'No budget set for this month',
      detail: `${formatINR(totals.expense)} has already gone out without a ceiling.`,
      suggestion: 'A monthly limit turns spending into a choice, not a surprise.',
      actionLabel: 'Set a budget',
      actionHref: '#/budgets',
      priority: 55,
    })
  }

  if (data.expenseCategories.length > 0) {
    const lines = categoryBudgetLines(
      monthTxs,
      data.expenseCategories,
      budget?.categories ?? {},
      monthKey,
      startDay,
    )
      .filter((line) => line.budget > 0 && line.state !== 'good')
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 2)
    for (const line of lines) {
      insights.push({
        id: `budget-category-${line.category.id}`,
        tone: line.state === 'over' ? 'critical' : 'warning',
        category: 'budget',
        title:
          line.state === 'over'
            ? `${line.category.name} is over its limit`
            : `${line.category.name} is close to its limit`,
        detail: `${formatINR(line.spent)} of ${formatINR(line.budget)} used (${formatPercent(line.percent)}).`,
        suggestion:
          line.state === 'over'
            ? `Move the excess from another category or reset the ${line.category.name} limit.`
            : `Only ${formatINR(Math.max(line.remaining, 0))} remains for this category.`,
        actionLabel: 'Adjust limit',
        actionHref: '#/budgets',
        priority: line.state === 'over' ? 110 : 90,
      })
    }
  }

  /* Budget pace and daily allowance -------------------------------- */
  if (overall > 0 && totals.expense > 0 && elapsedDays > 0 && partialMonth) {
    const projected = (totals.expense / elapsedDays) * totalDays
    if (projected > overall * 1.03) {
      insights.push({
        id: 'budget-projected-over',
        tone: 'warning',
        category: 'budget',
        title: 'On pace to go over the monthly budget',
        detail: `At the current rate, ${monthLongLabel(monthKey)} will end near ${formatINR(Math.round(projected))} against a ${formatINR(overall)} limit.`,
        metric: `${formatINR(Math.round(projected))} projected`,
        suggestion: `Keep the remaining ${daysLeft} day${daysLeft === 1 ? '' : 's'} under ${formatINR(Math.max(overall - totals.expense, 0))} in total.`,
        actionLabel: 'Review budget',
        actionHref: '#/budgets',
        priority: 106,
      })
    }
  }

  if (overall > 0 && totals.expense < overall && daysLeft > 0 && budgetPercent < 100) {
    const allowance = (overall - totals.expense) / daysLeft
    insights.push({
      id: 'budget-daily-allowance',
      tone: 'neutral',
      category: 'budget',
      title: `About ${formatINR(Math.max(Math.floor(allowance), 0))} a day is left in the budget`,
      detail: `${formatINR(overall - totals.expense)} remains for ${daysLeft} day${daysLeft === 1 ? '' : 's'} in ${monthLongLabel(monthKey)}.`,
      metric: `${formatINR(Math.max(Math.floor(allowance), 0))} / day`,
      suggestion: 'A daily figure is easier to keep in mind than a monthly total.',
      actionLabel: 'See budgets',
      actionHref: '#/budgets',
      priority: 44,
    })
  }

  /* Spending trend ------------------------------------------------- */
  if (monthsTracked >= 2 && previousTotals.expense > 0 && expenseCount >= 2) {
    const previousComparable = partialMonth
      ? previousPeriodExpenses(data.transactions, monthKey, startDay)
      : previousTotals.expense
    const change = percentChange(totals.expense, previousComparable)
    if (change !== null && change >= 15 && totals.expense > 0) {
      insights.push({
        id: 'spending-up',
        tone: 'warning',
        category: 'spending',
        title: 'Spending is running higher than last month',
        detail: `${formatINR(totals.expense)} this month versus ${formatINR(previousComparable)} at the same point in ${monthLongLabel(previousMonth)}.`,
        metric: `${formatPercent(change)} higher`,
        suggestion: 'Check the largest categories below before the month closes.',
        actionLabel: 'Open reports',
        actionHref: '#/reports',
        priority: 85,
      })
    } else if (change !== null && change <= -10) {
      insights.push({
        id: 'spending-down',
        tone: 'positive',
        category: 'spending',
        title: 'Spending is lower than last month',
        detail: `${formatINR(totals.expense)} so far versus ${formatINR(previousComparable)} at the same point last month.`,
        metric: `${formatPercent(Math.abs(change))} lower`,
        suggestion: 'Whatever changed, it is working. Consider moving the difference to savings.',
        actionLabel: 'Open reports',
        actionHref: '#/reports',
        priority: 70,
      })
    }
  }

  /* Category movements --------------------------------------------- */
  const breakdown = categoryBreakdown(monthTxs, data.expenseCategories)
  if (monthsTracked >= 2 && previousTotals.expense > 0) {
    const comparisonTxs = partialMonth
      ? previousPeriodTransactions(data.transactions, monthKey, startDay)
      : previousTxs
    const previousBreakdown = categoryBreakdown(comparisonTxs, data.expenseCategories)
    const previousByCategory = new Map(
      previousBreakdown.map((slice) => [slice.category.id, slice]),
    )
    const movements = breakdown
      .map((slice) => {
        const before = previousByCategory.get(slice.category.id)
        if (!before || before.total < 300 || slice.total < 500) return null
        const change = percentChange(slice.total, before.total)
        if (change === null || Math.abs(change) < 20) return null
        return { slice, before, change }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))

    const increased = movements.find((entry) => entry.change > 0)
    const decreased = movements.find((entry) => entry.change < 0)
    const comparisonSuffix = partialMonth ? 'at the same point last month' : 'last month'

    if (increased) {
      insights.push({
        id: `spending-category-up-${increased.slice.category.id}`,
        tone: 'warning',
        category: 'spending',
        title: `${increased.slice.category.name} spending is up ${formatPercent(increased.change)}`,
        detail: `${formatINR(increased.slice.total)} versus ${formatINR(increased.before.total)} ${comparisonSuffix}.`,
        metric: `${formatPercent(increased.change)} higher`,
        suggestion: `Look at the ${pluralize(increased.slice.count, 'payment')} in this category before the month closes.`,
        actionLabel: 'See breakdown',
        actionHref: '#/reports',
        priority: 84,
      })
    }

    if (decreased) {
      insights.push({
        id: `spending-category-down-${decreased.slice.category.id}`,
        tone: 'positive',
        category: 'spending',
        title: `${decreased.slice.category.name} spending is down ${formatPercent(Math.abs(decreased.change))}`,
        detail: `${formatINR(decreased.slice.total)} versus ${formatINR(decreased.before.total)} ${comparisonSuffix}.`,
        metric: `${formatPercent(Math.abs(decreased.change))} lower`,
        suggestion: 'If this was deliberate, the difference is a good candidate for savings.',
        actionLabel: 'See breakdown',
        actionHref: '#/reports',
        priority: 66,
      })
    }
  }

  /* Savings -------------------------------------------------------- */
  if (totals.income > 0) {
    const rate = savingsRate(totals.income, totals.expense)
    if (rate >= 20) {
      insights.push({
        id: 'savings-strong',
        tone: 'positive',
        category: 'savings',
        title: 'A healthy share of income is staying with you',
        detail: `${formatINR(totals.income - totals.expense)} kept from ${formatINR(totals.income)} of income.`,
        metric: `${formatPercent(rate)} savings rate`,
        suggestion: 'Consider moving part of it into a separate savings or investment pot.',
        actionLabel: 'View reports',
        actionHref: '#/reports',
        priority: 75,
      })
    } else if (totals.net < 0) {
      insights.push({
        id: 'savings-negative',
        tone: 'warning',
        category: 'savings',
        title: 'Expenses are ahead of income this month',
        detail: `You have spent ${formatINR(Math.abs(totals.net))} more than you earned in ${monthLongLabel(monthKey)}.`,
        suggestion: 'If this is a one-off large payment, note it; otherwise trim the biggest flexible category.',
        actionLabel: 'View reports',
        actionHref: '#/reports',
        priority: 95,
      })
    }

    const previousSavings = previousTotals.net
    const savingsDifference = totals.net - previousSavings
    if (
      !partialMonth &&
      previousTotals.income > 0 &&
      Math.abs(savingsDifference) >= 1000 &&
      Math.abs(savingsDifference) >= Math.abs(previousSavings) * 0.1
    ) {
      const improved = savingsDifference > 0
      insights.push({
        id: improved ? 'savings-improved' : 'savings-declined',
        tone: improved ? 'positive' : 'warning',
        category: 'savings',
        title: improved
          ? `You kept ${formatINR(savingsDifference)} more than last month`
          : `You kept ${formatINR(Math.abs(savingsDifference))} less than last month`,
        detail: `${formatINR(totals.net)} saved in ${monthLongLabel(monthKey)} versus ${formatINR(previousSavings)} in ${monthLongLabel(previousMonth)}.`,
        metric: `${improved ? '+' : '−'}${formatINR(Math.abs(savingsDifference))}`,
        suggestion: improved
          ? 'Move the extra into a separate savings pot before it gets absorbed.'
          : 'Compare the two months to see which category caused the drop.',
        actionLabel: 'View reports',
        actionHref: '#/reports',
        priority: improved ? 72 : 88,
      })
    }
  } else if (totals.expense > 0) {
    insights.push({
      id: 'income-missing',
      tone: 'neutral',
      category: 'savings',
      title: 'No income recorded this month',
      detail: 'Savings rate needs income to be meaningful.',
      suggestion: 'Record salary or other income so the savings rate is not left blank.',
      actionLabel: 'Add income',
      actionHref: undefined,
      priority: 50,
    })
  }

  /* Patterns ------------------------------------------------------- */
  const top = breakdown[0]
  if (top && totals.expense > 0 && top.percent >= 35 && breakdown.length >= 2) {
    insights.push({
      id: `pattern-dominant-${top.category.id}`,
      tone: 'neutral',
      category: 'pattern',
      title: `${top.category.name} is the largest expense group`,
      detail: `${formatINR(top.total)} across ${pluralize(top.count, 'transaction')} — ${formatPercent(top.percent)} of the month.`,
      suggestion: 'Check whether this share matches your priorities.',
      actionLabel: 'See breakdown',
      actionHref: '#/reports',
      priority: 60,
    })
  }

  const expenses = monthTxs.filter((tx) => tx.type === 'expense')
  if (expenses.length >= 5) {
    const average = totals.expense / expenses.length
    const unusual = expenses
      .filter((tx) => tx.amount >= average * 2.5 && tx.amount >= 1000)
      .sort((a, b) => b.amount - a.amount)[0]
    if (unusual) {
      insights.push({
        id: `pattern-unusual-${unusual.id}`,
        tone: 'neutral',
        category: 'pattern',
        title: 'One payment stands out this month',
        detail: `“${unusual.name}” at ${formatINR(unusual.amount)} is well above your average expense of ${formatINR(average)}.`,
        suggestion: 'Large one-offs are fine, but they distort month-to-month comparisons.',
        actionLabel: 'View transaction',
        actionHref: '#/transactions',
        priority: 58,
      })
    }
  }

  const smallPurchases = expenses.filter((tx) => tx.amount <= 300)
  if (smallPurchases.length >= 8) {
    const smallTotal = smallPurchases.reduce((sum, tx) => sum + tx.amount, 0)
    insights.push({
      id: 'pattern-small-purchases',
      tone: 'neutral',
      category: 'pattern',
      title: 'Small purchases are adding up',
      detail: `${pluralize(smallPurchases.length, 'payment')} of ₹300 or less total ${formatINR(smallTotal)}.`,
      suggestion: 'Grouping these into a weekly cash limit often makes them easier to see.',
      actionLabel: 'Review transactions',
      actionHref: '#/transactions',
      priority: 52,
    })
  }

  /* Daily and weekly rhythms --------------------------------------- */
  if (expenses.length >= 8 && totals.expense > 0) {
    const byWeekday = new Array<number>(7).fill(0)
    for (const tx of expenses) {
      byWeekday[parseISO(tx.date).getDay()] += tx.amount
    }
    const peakDay = byWeekday.indexOf(Math.max(...byWeekday))
    const peakShare = (byWeekday[peakDay] / totals.expense) * 100
    const weekendTotal = byWeekday[0] + byWeekday[6]
    const weekdayTotal = byWeekday.slice(1, 6).reduce((sum, value) => sum + value, 0)
    const weekendShare = (weekendTotal / totals.expense) * 100
    const weekendAverage = weekendTotal / 2
    const weekdayAverage = weekdayTotal / 5

    if (weekendShare >= 40 && weekendAverage > weekdayAverage * 1.25) {
      insights.push({
        id: 'pattern-weekend',
        tone: 'neutral',
        category: 'pattern',
        title: `Weekends absorb ${formatPercent(weekendShare)} of spending`,
        detail: `${formatINR(weekendTotal)} went out across weekends in ${monthLongLabel(monthKey)}.`,
        metric: `${formatPercent(weekendShare)} of expenses`,
        suggestion: 'A separate weekend allowance keeps weekday spending from feeling restricted.',
        actionLabel: 'Review transactions',
        actionHref: '#/transactions',
        priority: 62,
      })
    } else if (peakShare >= 25) {
      insights.push({
        id: `pattern-weekday-${peakDay}`,
        tone: 'neutral',
        category: 'pattern',
        title: `${WEEKDAY_NAMES[peakDay]}s carry the most spending`,
        detail: `${formatINR(byWeekday[peakDay])} of ${formatINR(totals.expense)} was spent on ${WEEKDAY_NAMES[peakDay]}s — ${formatPercent(peakShare)} of the month.`,
        metric: `${formatPercent(peakShare)} of expenses`,
        suggestion: 'If that day involves a routine treat, decide its limit before it arrives.',
        actionLabel: 'Review transactions',
        actionHref: '#/transactions',
        priority: 62,
      })
    }
  }

  /* Week-by-week rhythm ------------------------------------------- */
  if (expenses.length >= 8 && totals.expense > 0 && totalDays >= 14) {
    const fullWeeks = Math.floor(totalDays / 7)
    const completeWeeks = partialMonth
      ? Math.min(fullWeeks, Math.floor(elapsedDays / 7))
      : fullWeeks

    if (completeWeeks >= 2) {
      const start = financialMonthStart(monthKey, startDay)
      const weekly = new Array<number>(fullWeeks).fill(0)
      for (const tx of expenses) {
        const index = Math.floor(daysBetween(start, tx.date) / 7)
        if (index >= 0 && index < fullWeeks) weekly[index] += tx.amount
      }

      const considered = weekly.slice(0, completeWeeks)
      const consideredTotal = considered.reduce((sum, amount) => sum + amount, 0)
      const weeksWithSpend = considered.filter((amount) => amount > 0).length

      if (weeksWithSpend >= 2 && consideredTotal > 0) {
        const latest = considered[completeWeeks - 1]
        const before = considered[completeWeeks - 2]
        const change = before > 0 ? percentChange(latest, before) : null
        const peak = considered.indexOf(Math.max(...considered))
        const peakShare = (considered[peak] / consideredTotal) * 100

        if (change !== null && Math.abs(change) >= 20) {
          const up = change > 0
          insights.push({
            id: `pattern-weekly-${up ? 'up' : 'down'}-${completeWeeks}`,
            tone: up ? 'warning' : 'positive',
            category: 'pattern',
            title: up ? 'The latest full week was heavier' : 'The latest full week was lighter',
            detail: `${formatINR(latest)} in week ${completeWeeks} versus ${formatINR(before)} in week ${completeWeeks - 1}.`,
            metric: `${formatPercent(Math.abs(change))} ${up ? 'higher' : 'lower'}`,
            suggestion: up
              ? 'Check whether a one-off landed in that week before it becomes a habit.'
              : 'A lighter week is worth repeating; note what changed.',
            actionLabel: 'Review transactions',
            actionHref: '#/transactions',
            priority: 59,
          })
        } else if (peakShare >= 30) {
          insights.push({
            id: `pattern-weekly-peak-${peak}`,
            tone: 'neutral',
            category: 'pattern',
            title: `Week ${peak + 1} carried the most spending`,
            detail: `${formatINR(considered[peak])} of ${formatINR(consideredTotal)} across the month’s full weeks — ${formatPercent(peakShare)}.`,
            metric: `${formatPercent(peakShare)} of full-week spend`,
            suggestion: 'If that week had a one-off, note it; otherwise plan a lighter week next month.',
            actionLabel: 'Review transactions',
            actionHref: '#/transactions',
            priority: 58,
          })
        }
      }
    }
  }

  /* Budget limit suggestion ---------------------------------------- */
  if (data.expenseCategories.length > 0) {
    const budgeted = new Set(Object.keys(budget?.categories ?? {}))
    const suggestions = categoryLimitSuggestions(data, monthKey, startDay)
    const candidate = data.expenseCategories
      .filter((category) => !budgeted.has(category.id))
      .map((category) => ({ category, suggestion: suggestions.get(category.id) }))
      .filter(
        (entry): entry is { category: Category; suggestion: CategoryLimitSuggestion } =>
          Boolean(entry.suggestion),
      )
      .sort((a, b) => b.suggestion.suggested - a.suggestion.suggested)[0]

    if (candidate) {
      insights.push({
        id: `suggestion-budget-${candidate.category.id}`,
        tone: 'neutral',
        category: 'budget',
        title: `Consider a ${formatINR(candidate.suggestion.suggested)} budget for ${candidate.category.name}`,
        detail: `You averaged ${formatINR(Math.round(candidate.suggestion.average))} a month on ${candidate.category.name} over the last ${pluralize(candidate.suggestion.months, 'month')}.`,
        metric: `${formatINR(candidate.suggestion.suggested)} suggested`,
        suggestion: 'A limit near your recent average is easy to keep and easy to notice.',
        actionLabel: 'Set budget',
        actionHref: '#/budgets',
        priority: 38,
      })
    }
  }

  /* Recurring ------------------------------------------------------ */
  const recurring = detectRecurring(data)
  if (recurring.length > 0 && monthTxs.length > 0) {
    const monthly = recurring.reduce((sum, item) => sum + item.averageAmount, 0)
    insights.push({
      id: 'recurring-summary',
      tone: 'neutral',
      category: 'recurring',
      title: `${pluralize(recurring.length, 'recurring payment')} detected`,
      detail: `They add up to about ${formatINR(monthly)} a month.`,
      suggestion: 'Review anything you no longer use before the next debit.',
      actionLabel: 'See recurring',
      actionHref: '#/reports',
      priority: 65,
    })
  }

  return {
    insights: insights.sort((a, b) => b.priority - a.priority),
    recurring,
    monthsTracked,
    hasData: data.transactions.length > 0,
    monthTransactions: monthTxs.length,
    partialMonth,
  }
}

export function topInsights(result: InsightResult, count = 3): Insight[] {
  return result.insights.slice(0, count)
}
