import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CaretRight,
  MagnifyingGlass,
  Plus,
  TrendUp,
} from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  budgetState,
  categoryBreakdown,
  categoryBudgetLines,
  percentChange,
  savingsRate,
  sortTransactions,
  txTotals,
  txsForMonth,
  balanceSeries,
} from '../lib/analytics'
import {
  addMonths,
  currentFinancialMonthKey,
  daysLeftInFinancialMonth,
  formatDate,
  isCurrentFinancialMonth,
  monthLabel,
  monthLongLabel,
  todayISO,
} from '../lib/date'
import {
  formatINR,
  formatPercent,
  formatSignedINR,
  pluralize,
  capitalize,
} from '../lib/format'
import { buildInsights, topInsights } from '../lib/insights'
import { PageHeader, SectionHeader } from '../components/PageHeader'
import { MonthSwitcher } from '../components/MonthSwitcher'
import { ProgressBar } from '../components/ProgressBar'
import { TransactionRow } from '../components/TransactionRow'
import { DonutChart, Sparkline } from '../components/charts'
import { EmptyState } from '../components/EmptyState'
import { InsightCard, InsightEmpty } from '../components/InsightCard'
import { Icon } from '../components/Icon'

function changeText(current: number, previous: number, previousLabel: string): string {
  if (previous === 0 && current === 0) return 'No activity last month'
  if (previous === 0) return 'New this month'
  const change = percentChange(current, previous)
  if (change === null) return `Compared with ${previousLabel}`
  if (Math.abs(change) < 0.5) return `Same as ${previousLabel}`
  return `${formatPercent(Math.abs(change))} ${change > 0 ? 'higher' : 'lower'} than ${previousLabel}`
}

export function Dashboard() {
  const { data } = useStore()
  const { selectedMonth, setSelectedMonth, openTransactionEditor, openAppSearch } = useUI()
  const monthStartDay = data.profile.monthStartDay

  const monthTxs = useMemo(
    () => txsForMonth(data.transactions, selectedMonth, monthStartDay),
    [data.transactions, selectedMonth, monthStartDay],
  )
  const monthTotals = useMemo(() => txTotals(monthTxs), [monthTxs])
  const allTotals = useMemo(() => txTotals(data.transactions), [data.transactions])
  const previousMonth = addMonths(selectedMonth, -1)
  const previousTotals = useMemo(
    () => txTotals(txsForMonth(data.transactions, previousMonth, monthStartDay)),
    [data.transactions, previousMonth, monthStartDay],
  )
  const previousLabel = monthLabel(previousMonth)

  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense')

  const breakdown = useMemo(
    () =>
      categoryBreakdown(
        monthTxs,
        breakdownType === 'expense' ? data.expenseCategories : data.incomeCategories,
        breakdownType,
      ),
    [monthTxs, data.expenseCategories, data.incomeCategories, breakdownType],
  )
  const breakdownTotal = breakdownType === 'expense' ? monthTotals.expense : monthTotals.income
  const budget = data.budgets[selectedMonth]
  const overallBudget = budget?.overall ?? 0
  const spent = monthTotals.expense
  const overallPercent = overallBudget > 0 ? (spent / overallBudget) * 100 : 0
  const overallState = budgetState(spent, overallBudget)
  const remaining = overallBudget - spent

  const categoryLines = useMemo(
    () =>
      categoryBudgetLines(
        monthTxs,
        data.expenseCategories,
        budget?.categories ?? {},
        selectedMonth,
        monthStartDay,
      ).filter((line) => line.budget > 0),
    [monthTxs, data.expenseCategories, budget?.categories, selectedMonth, monthStartDay],
  )
  const attention = categoryLines
    .filter((line) => line.state === 'over' || line.state === 'warning')
    .sort((a, b) => b.percent - a.percent)[0]

  const recent = useMemo(() => sortTransactions(data.transactions).slice(0, 5), [data.transactions])
  const categoryById = useMemo(
    () => new Map(data.expenseCategories.map((category) => [category.id, category])),
    [data.expenseCategories],
  )
  const incomeCategoryById = useMemo(
    () => new Map(data.incomeCategories.map((category) => [category.id, category])),
    [data.incomeCategories],
  )
  const methodById = useMemo(
    () => new Map(data.paymentMethods.map((method) => [method.id, method])),
    [data.paymentMethods],
  )

  const sparkValues = useMemo(
    () =>
      balanceSeries(data.transactions, selectedMonth, 6, monthStartDay).map(
        (point) => point.value,
      ),
    [data.transactions, selectedMonth, monthStartDay],
  )

  const donutData = useMemo(() => {
    const top = breakdown.slice(0, 5).map((slice) => ({
      id: slice.category.id,
      label: slice.category.name,
      value: slice.total,
      color: slice.category.color,
    }))
    if (breakdown.length > 5) {
      const rest = breakdown.slice(5).reduce((sum, slice) => sum + slice.total, 0)
      top.push({
        id: 'rest',
        label: `${breakdown.length - 5} more categories`,
        value: rest,
        color: '#9AA69D',
      })
    }
    return top
  }, [breakdown])

  const trackedMonths = useMemo(
    () => new Set(data.transactions.map((tx) => tx.date.slice(0, 7))).size,
    [data.transactions],
  )

  const rate = savingsRate(monthTotals.income, monthTotals.expense)
  const monthState = isCurrentFinancialMonth(selectedMonth, monthStartDay)
    ? `${daysLeftInFinancialMonth(selectedMonth, monthStartDay)} days left`
    : selectedMonth < currentFinancialMonthKey(monthStartDay)
      ? 'Closed month'
      : 'Upcoming month'

  const insightResult = useMemo(
    () => buildInsights(data, selectedMonth),
    [data, selectedMonth],
  )
  const insights = topInsights(insightResult, 3)
  const upcomingRecurring = insightResult.recurring
    .filter((item) => item.nextDate >= todayISO())
    .slice(0, 3)

  const profileName = data.profile.name.trim()
  const pageTitle = profileName ? `Welcome back, ${profileName} 👋` : 'Dashboard'

  return (
    <>
      <PageHeader
        title={pageTitle}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary desktop-only"
              onClick={openAppSearch}
              aria-label="Search app"
            >
              <MagnifyingGlass size={15} />
              Search
            </button>
            <MonthSwitcher
              value={selectedMonth}
              onChange={setSelectedMonth}
              startDay={monthStartDay}
            />
            <button
              type="button"
              className="btn btn-primary desktop-only"
              onClick={() => openTransactionEditor()}
            >
              <Plus size={16} weight="bold" />
              Transaction
            </button>
          </>
        }
      />

      <div className="dash-hero-grid">
        <section className="balance-card">
          <div className="balance-orbit balance-orbit--one" aria-hidden="true" />
          <div className="balance-orbit balance-orbit--two" aria-hidden="true" />
          <div className="balance-head">
            <span className="balance-label">Net cash flow</span>
            <span className="balance-chip">
              {trackedMonths > 0 ? `${pluralize(trackedMonths, 'month')} tracked` : 'Fresh start'}
            </span>
          </div>
          <p className="balance-amount">{formatINR(allTotals.net)}</p>
          <div className="balance-foot">
            <div className="balance-stat">
              <span>Net this month</span>
              <strong data-positive={monthTotals.net >= 0}>
                {formatSignedINR(monthTotals.net, monthTotals.net >= 0 ? 'income' : 'expense')}
              </strong>
            </div>
            <div className="balance-stat">
              <span>Savings rate</span>
              <strong>{monthTotals.income > 0 ? formatPercent(rate) : '—'}</strong>
            </div>
            <div className="balance-spark" aria-hidden="true">
              <Sparkline values={sparkValues} width={176} height={54} />
            </div>
          </div>
        </section>

        <section className="card budget-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Monthly budget</h2>
              <p className="card-subtitle">{monthLongLabel(selectedMonth)}</p>
            </div>
            <a className="text-link" href="#/budgets">
              {overallBudget > 0 ? 'Edit' : 'Set budget'}
              <CaretRight size={13} weight="bold" />
            </a>
          </div>

          {overallBudget > 0 ? (
            <>
              <div className="budget-figure-row">
                <span className="budget-figure">{formatPercent(overallPercent)}</span>
                <span className={`status-chip status-chip--${overallState}`}>
                  {overallState === 'over'
                    ? 'Over budget'
                    : overallState === 'warning'
                      ? 'Almost there'
                      : 'On track'}
                </span>
              </div>
              <p className="budget-caption">
                {formatINR(spent)} of {formatINR(overallBudget)} spent
              </p>
              <ProgressBar percent={overallPercent} state={overallState} label="Overall budget used" height={10} />
              <div className="budget-foot">
                <span data-negative={remaining < 0}>
                  {remaining >= 0
                    ? `${formatINR(remaining)} remaining`
                    : `${formatINR(Math.abs(remaining))} over`}
                </span>
                <span>{monthState}</span>
              </div>
              <p className="budget-note">
                {attention ? (
                  attention.state === 'over' ? (
                    <>
                      <span className="note-dot note-dot--over" />
                      {attention.category.name} is {formatPercent(attention.percent - 100)} over its
                      limit
                    </>
                  ) : (
                    <>
                      <span className="note-dot note-dot--warning" />
                      {attention.category.name} has used {formatPercent(attention.percent)} of its
                      budget
                    </>
                  )
                ) : (
                  <>
                    <span className="note-dot note-dot--good" />
                    All category budgets look healthy
                  </>
                )}
              </p>
            </>
          ) : (
            <div className="budget-empty">
              <span className="budget-empty-icon">
                <Icon name="budgets" size={22} />
              </span>
              <p>
                No budget set for {monthLongLabel(selectedMonth)}. Give the month a gentle
                ceiling.
              </p>
              <a href="#/budgets" className="btn btn-secondary btn-sm">
                Set a monthly budget
              </a>
            </div>
          )}
        </section>
      </div>

      <div className="stat-grid">
        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-icon stat-icon--income">
              <ArrowDownLeft size={18} weight="bold" />
            </span>
            <span className="stat-label">Income</span>
          </div>
          <p className="stat-value">{formatINR(monthTotals.income)}</p>
          <p className="stat-delta" data-tone="good">
            {changeText(monthTotals.income, previousTotals.income, previousLabel)}
          </p>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-icon stat-icon--expense">
              <ArrowUpRight size={18} weight="bold" />
            </span>
            <span className="stat-label">Expenses</span>
          </div>
          <p className="stat-value">{formatINR(monthTotals.expense)}</p>
          <p
            className="stat-delta"
            data-tone={
              monthTotals.expense <= previousTotals.expense ? 'good' : 'bad'
            }
          >
            {changeText(monthTotals.expense, previousTotals.expense, previousLabel)}
          </p>
        </article>

        <article className="card stat-card">
          <div className="stat-top">
            <span className="stat-icon stat-icon--savings">
              <TrendUp size={18} weight="bold" />
            </span>
            <span className="stat-label">Savings</span>
          </div>
          <p className="stat-value">{formatINR(monthTotals.net)}</p>
          <p className="stat-delta" data-tone={monthTotals.net >= 0 ? 'good' : 'bad'}>
            {monthTotals.income > 0
              ? `${formatPercent(rate)} of income kept`
              : 'No income recorded this month'}
          </p>
        </article>
      </div>

      <div className="dash-insights-grid">
        <section className="card insights-panel">
          <SectionHeader
            title="Monthly insights"
            action={
              <a className="text-link" href="#/reports">
                All insights
                <CaretRight size={13} weight="bold" />
              </a>
            }
          />
          {insights.length > 0 ? (
            <div className="insight-grid">
              {insights.map((insight) => (
                <InsightCard key={insight.id} insight={insight} compact />
              ))}
            </div>
          ) : (
            <InsightEmpty
              message={
                insightResult.monthTransactions === 0
                  ? `Nothing is recorded in ${monthLongLabel(selectedMonth)} yet, so there is no pattern to read.`
                  : 'Add a budget or a few more transactions and patterns will start to appear.'
              }
            />
          )}
        </section>

        <section className="card recurring-card">
          <SectionHeader title="Upcoming recurring" />
          {upcomingRecurring.length > 0 ? (
            <div className="recurring-list">
              {upcomingRecurring.map((item) => (
                <div className="recurring-row" key={item.key}>
                  <span className="recurring-date">
                    <strong>{formatDate(item.nextDate, { format: data.profile.dateFormat, year: false })}</strong>
                    <small>next likely</small>
                  </span>
                  <div className="recurring-text">
                    <strong>{item.name}</strong>
                    <small>
                      {pluralize(item.monthsSeen, 'month')} · {capitalize(item.confidence)}{' '}
                      confidence
                    </small>
                  </div>
                  <span className="recurring-amount">{formatINR(item.averageAmount)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="recurring-empty">
              <span className="recurring-empty-icon">
                <Icon name="calendar" size={20} />
              </span>
              <p>
                Repeat payments such as rent or subscriptions will show up here once they appear
                in three different months.
              </p>
            </div>
          )}
        </section>
      </div>

      <div className="dash-lower-grid">
        <section className="card breakdown-card">
          <SectionHeader
            title={breakdownType === 'expense' ? 'Where it went' : 'Where it came from'}
            action={
              <a className="text-link" href="#/reports">
                Reports
                <CaretRight size={13} weight="bold" />
              </a>
            }
          />
          <div className="segmented-control breakdown-toggle" role="group" aria-label="Breakdown type">
            <button
              type="button"
              data-active={breakdownType === 'expense'}
              aria-pressed={breakdownType === 'expense'}
              onClick={() => setBreakdownType('expense')}
            >
              Expense
            </button>
            <button
              type="button"
              data-active={breakdownType === 'income'}
              aria-pressed={breakdownType === 'income'}
              onClick={() => setBreakdownType('income')}
            >
              Income
            </button>
          </div>
          {donutData.length > 0 ? (
            <DonutChart
              data={donutData}
              total={breakdownTotal}
              centerLabel={breakdownType === 'expense' ? 'Spent' : 'Earned'}
            />
          ) : (
            <EmptyState
              icon="chart"
              title={breakdownType === 'expense' ? 'No spending yet' : 'No income yet'}
              description={`Nothing has been recorded for ${monthLongLabel(selectedMonth)}.`}
              actionLabel={breakdownType === 'expense' ? 'Add an expense' : 'Add income'}
              onAction={() => openTransactionEditor(null, { type: breakdownType })}
              compact
            />
          )}
        </section>

        <section className="card recent-card">
          <SectionHeader
            title="Recent transactions"
            action={
              <a className="text-link" href="#/transactions">
                View all
                <CaretRight size={13} weight="bold" />
              </a>
            }
          />
          {recent.length > 0 ? (
            <div className="tx-list">
              {recent.map((tx) => {
                const category =
                  (tx.type === 'expense'
                    ? categoryById.get(tx.categoryId)
                    : incomeCategoryById.get(tx.categoryId)) ?? undefined
                return (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    category={category}
                    method={methodById.get(tx.paymentMethodId)}
                    showDate
                    dateFormat={data.profile.dateFormat}
                    onEdit={(transaction) => openTransactionEditor(transaction)}
                  />
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon="receipt"
              title="Your ledger is empty"
              description="Add your first income or expense to see it here."
              actionLabel="Add transaction"
              onAction={() => openTransactionEditor()}
              compact
            />
          )}
        </section>
      </div>
    </>
  )
}
