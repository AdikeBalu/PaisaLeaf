import { useMemo, useState } from 'react'
import { CaretDown } from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  categoryBreakdown,
  monthlySeries,
  paymentBreakdown,
  percentChange,
  savingsRate,
  txTotals,
  txsForMonth,
} from '../lib/analytics'
import { addMonths, formatDate, monthLabel, monthLongLabel } from '../lib/date'
import { formatINR, formatPercent, pluralize, capitalize } from '../lib/format'
import { buildInsights } from '../lib/insights'
import { PageHeader, SectionHeader } from '../components/PageHeader'
import { MonthSwitcher } from '../components/MonthSwitcher'
import { DonutChart, IncomeExpenseChart, SavingsChart, TrendChart } from '../components/charts'
import { EmptyState } from '../components/EmptyState'
import { InsightCard, InsightEmpty } from '../components/InsightCard'
import { Icon } from '../components/Icon'

function deltaText(current: number, previous: number, label: string): string {
  if (previous === 0 && current === 0) return `No activity in ${label}`
  if (previous === 0) return 'New this month'
  const change = percentChange(current, previous)
  if (change === null) return `Compared with ${label}`
  if (Math.abs(change) < 0.5) return `Same as ${label}`
  return `${formatPercent(Math.abs(change))} ${change > 0 ? 'higher' : 'lower'} than ${label}`
}

export function Reports() {
  const { data } = useStore()
  const { selectedMonth, setSelectedMonth, openTransactionEditor } = useUI()
  const [range, setRange] = useState<6 | 12>(6)
  const [insightsOpen, setInsightsOpen] = useState(true)
  const [recurringOpen, setRecurringOpen] = useState(true)
  const [trendTab, setTrendTab] = useState<'spending' | 'savings'>('spending')
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense')
  const monthStartDay = data.profile.monthStartDay

  const monthTxs = useMemo(
    () => txsForMonth(data.transactions, selectedMonth, monthStartDay),
    [data.transactions, selectedMonth, monthStartDay],
  )
  const totals = useMemo(() => txTotals(monthTxs), [monthTxs])
  const previousMonth = addMonths(selectedMonth, -1)
  const previousTotals = useMemo(
    () => txTotals(txsForMonth(data.transactions, previousMonth, monthStartDay)),
    [data.transactions, previousMonth, monthStartDay],
  )
  const rate = savingsRate(totals.income, totals.expense)

  const series = useMemo(
    () => monthlySeries(data.transactions, selectedMonth, range, monthStartDay),
    [data.transactions, selectedMonth, range, monthStartDay],
  )
  const rangeHasData = series.some((point) => point.income > 0 || point.expense > 0)
  const rangeNet = series.reduce((sum, point) => sum + point.savings, 0)
  const rangeLabel = `${monthLabel(series[0].key)} – ${monthLabel(series[series.length - 1].key)}`

  const categorySlices = useMemo(
    () =>
      categoryBreakdown(
        monthTxs,
        breakdownType === 'expense' ? data.expenseCategories : data.incomeCategories,
        breakdownType,
      ),
    [monthTxs, data.expenseCategories, data.incomeCategories, breakdownType],
  )
  const categoryTotal = breakdownType === 'expense' ? totals.expense : totals.income
  const donutData = categorySlices.map((slice) => ({
    id: slice.category.id,
    label: slice.category.name,
    value: slice.total,
    color: slice.category.color,
  }))

  const paymentSlices = useMemo(
    () => paymentBreakdown(monthTxs, data.paymentMethods),
    [monthTxs, data.paymentMethods],
  )

  const insightResult = useMemo(
    () => buildInsights(data, selectedMonth),
    [data, selectedMonth],
  )
  const recurring = insightResult.recurring

  const collapseToggle = (open: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      className="icon-btn report-collapse-btn"
      data-open={open}
      aria-expanded={open}
      aria-label={open ? `Collapse ${label}` : `Expand ${label}`}
      onClick={onToggle}
    >
      <CaretDown size={16} />
    </button>
  )

  return (
    <>
      <PageHeader
        title="Reports"
        actions={
          <MonthSwitcher
            value={selectedMonth}
            onChange={setSelectedMonth}
            startDay={monthStartDay}
          />
        }
      />

      <div className="report-summary">
        <div className="card report-summary-item">
          <div className="stat-top">
            <span className="stat-icon stat-icon--income" aria-hidden="true">
              <Icon name="income" size={16} />
            </span>
            <span className="report-summary-label">Income</span>
          </div>
          <strong className="is-income">{formatINR(totals.income)}</strong>
          <small data-tone="good">
            {deltaText(totals.income, previousTotals.income, monthLabel(previousMonth))}
          </small>
        </div>
        <div className="card report-summary-item">
          <div className="stat-top">
            <span className="stat-icon stat-icon--expense" aria-hidden="true">
              <Icon name="expense" size={16} />
            </span>
            <span className="report-summary-label">Expenses</span>
          </div>
          <strong className="is-expense">{formatINR(totals.expense)}</strong>
          <small
            data-tone={totals.expense <= previousTotals.expense ? 'good' : 'bad'}
          >
            {deltaText(totals.expense, previousTotals.expense, monthLabel(previousMonth))}
          </small>
        </div>
        <div className="card report-summary-item">
          <div className="stat-top">
            <span className="stat-icon stat-icon--savings" aria-hidden="true">
              <Icon name="savings" size={16} />
            </span>
            <span className="report-summary-label">Savings</span>
          </div>
          <strong>{formatINR(totals.net)}</strong>
          <small data-tone={totals.net >= 0 ? 'good' : 'bad'}>
            {totals.net >= 0 ? 'Kept this month' : 'Spent more than earned'}
          </small>
        </div>
        <div className="card report-summary-item">
          <div className="stat-top">
            <span className="stat-icon stat-icon--rate" aria-hidden="true">
              <Icon name="chart" size={16} />
            </span>
            <span className="report-summary-label">Savings rate</span>
          </div>
          <strong>{totals.income > 0 ? formatPercent(rate) : '—'}</strong>
          <small>{totals.income > 0 ? 'of income kept' : 'No income recorded'}</small>
        </div>
      </div>

      <section
        className={`card report-card insights-panel${insightsOpen ? '' : ' report-card--collapsed'}`}
      >
        <SectionHeader
          title="Smart insights"
          action={
            <div className="report-card-actions">
              <span
                className="chart-total chart-total--strong"
                aria-label={pluralize(insightResult.insights.length, 'insight')}
              >
                {insightResult.insights.length}
              </span>
              {collapseToggle(insightsOpen, () => setInsightsOpen((open) => !open), 'Smart insights')}
            </div>
          }
        />
        {insightsOpen &&
          (insightResult.insights.length > 0 ? (
            <div className="insight-grid insight-grid--full">
              {insightResult.insights.map((insight) => (
                <InsightCard key={insight.id} insight={insight} />
              ))}
            </div>
          ) : (
            <InsightEmpty
              message={
                insightResult.monthTransactions === 0
                  ? `Nothing is recorded in ${monthLongLabel(selectedMonth)} yet. Pick a month with transactions, or add some.`
                  : 'No strong pattern stands out for this month. That is a valid result — not every month needs a lesson.'
              }
            />
          ))}
      </section>

      <section className={`card report-card${recurringOpen ? '' : ' report-card--collapsed'}`}>
        <SectionHeader
          title="Recurring payments"
          action={
            <div className="report-card-actions">
              <span className="chart-total">
                <strong>
                  {formatINR(recurring.reduce((sum, item) => sum + item.averageAmount, 0))}
                </strong>{' '}
                / month
              </span>
              {collapseToggle(
                recurringOpen,
                () => setRecurringOpen((open) => !open),
                'Recurring payments',
              )}
            </div>
          }
        />
        {recurringOpen &&
          (recurring.length > 0 ? (
            <div className="recurring-table">
              <div className="recurring-table-head">
                <span>Payment</span>
                <span>Average</span>
                <span>Seen</span>
                <span>Last</span>
                <span>Next likely</span>
              </div>
              {recurring.map((item) => (
                <div className="recurring-table-row" key={item.key}>
                  <span className="recurring-table-name">
                    <strong>{item.name}</strong>
                    <small data-confidence={item.confidence}>{capitalize(item.confidence)} confidence</small>
                  </span>
                  <span>{formatINR(item.averageAmount)}</span>
                  <span>{pluralize(item.monthsSeen, 'month')}</span>
                  <span>{formatDate(item.lastDate, { format: data.profile.dateFormat })}</span>
                  <span>{formatDate(item.nextDate, { format: data.profile.dateFormat })}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="repeat"
              title="No recurring payments detected"
              description="Record the same rent, subscription or EMI in three months and it will be listed here."
              compact
            />
          ))}
      </section>

      <div className="report-grid">
        <section className="card report-card">
          <SectionHeader
            title="Category breakdown"
            action={<span className="chart-total chart-total--strong">{formatINR(categoryTotal)}</span>}
          />
          <div
            className="segmented-control breakdown-toggle"
            role="group"
            aria-label="Category breakdown type"
          >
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
              total={categoryTotal}
              centerLabel={breakdownType === 'expense' ? 'Spent' : 'Earned'}
            />
          ) : (
            <EmptyState
              icon="chart"
              title={breakdownType === 'expense' ? 'No expenses yet' : 'No income yet'}
              description={`Nothing has been recorded for ${monthLongLabel(selectedMonth)}.`}
              actionLabel={breakdownType === 'expense' ? 'Add an expense' : 'Add income'}
              onAction={() => openTransactionEditor(null, { type: breakdownType })}
              compact
            />
          )}
        </section>

        <section className="card report-card">
          <SectionHeader title="Payment mix" />
          {paymentSlices.length > 0 ? (
            <div className="payment-breakdown">
              {paymentSlices.map((slice) => (
                <div className="payment-row" key={slice.method.id}>
                  <span className="payment-icon">
                    <Icon name={slice.method.icon} size={17} />
                  </span>
                  <div className="payment-main">
                    <div className="payment-line">
                      <span>{slice.method.name}</span>
                      <strong>{formatINR(slice.total)}</strong>
                    </div>
                    <div className="payment-bar" aria-hidden="true">
                      <span style={{ width: `${slice.percent}%` }} />
                    </div>
                    <div className="payment-meta">
                      <span>
                        {slice.count} {slice.count === 1 ? 'transaction' : 'transactions'}
                      </span>
                      <span>{formatPercent(slice.percent)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="wallet"
              title="No payments to break down"
              description="This month’s payment methods will appear here."
              compact
            />
          )}
        </section>
      </div>

      <div className="report-toolbar">
        <div className="segmented-control" role="group" aria-label="Report range">
          <button
            type="button"
            data-active={range === 6}
            aria-pressed={range === 6}
            onClick={() => setRange(6)}
          >
            6 months
          </button>
          <button
            type="button"
            data-active={range === 12}
            aria-pressed={range === 12}
            onClick={() => setRange(12)}
          >
            12 months
          </button>
        </div>
        <span className="report-range-label">{rangeLabel}</span>
      </div>

      <section className="card report-card">
        <SectionHeader
          title="Income vs expenses"
          description={`${rangeLabel} · ${monthLongLabel(selectedMonth)} highlighted`}
          action={
            <span className="chart-total chart-total--pill">
              Net <strong>{formatINR(rangeNet)}</strong>
            </span>
          }
        />
        {rangeHasData ? (
          <IncomeExpenseChart points={series} highlight={selectedMonth} />
        ) : (
          <EmptyState
            icon="reports"
            title="No activity in this range"
            description="Add a few transactions and the monthly comparison will take shape here."
            actionLabel="Add transaction"
            onAction={() => openTransactionEditor()}
            compact
          />
        )}
      </section>

      <section className="card report-card">
        <SectionHeader
          title="Monthly trends"
          description={
            trendTab === 'spending'
              ? `Expenses over the last ${range} months`
              : 'What you kept at the end of each month'
          }
          action={
            <div className="report-card-actions">
              <span className="chart-total">
                {trendTab === 'spending' ? (
                  <>
                    Avg{' '}
                    <strong>
                      {formatINR(
                        series.reduce((sum, point) => sum + point.expense, 0) /
                          Math.max(series.length, 1),
                      )}
                    </strong>
                  </>
                ) : (
                  <>
                    Saved{' '}
                    <strong>
                      {formatINR(series.reduce((sum, point) => sum + point.savings, 0))}
                    </strong>
                  </>
                )}
              </span>
              <div className="segmented-control" role="group" aria-label="Monthly trend view">
                <button
                  type="button"
                  data-active={trendTab === 'spending'}
                  aria-pressed={trendTab === 'spending'}
                  onClick={() => setTrendTab('spending')}
                >
                  Spending
                </button>
                <button
                  type="button"
                  data-active={trendTab === 'savings'}
                  aria-pressed={trendTab === 'savings'}
                  onClick={() => setTrendTab('savings')}
                >
                  Savings
                </button>
              </div>
            </div>
          }
        />
        {rangeHasData ? (
          trendTab === 'spending' ? (
            <TrendChart
              points={series.map((point) => ({ label: point.label, value: point.expense }))}
              color="var(--red)"
              label="Monthly spending trend"
            />
          ) : (
            <SavingsChart points={series} />
          )
        ) : (
          <EmptyState
            icon={trendTab === 'spending' ? 'trend' : 'savings'}
            title={trendTab === 'spending' ? 'Not enough history yet' : 'No savings to chart yet'}
            description={
              trendTab === 'spending'
                ? 'Your spending trend will appear once you record expenses.'
                : 'Record income and expenses to see what is left over each month.'
            }
            compact
          />
        )}
      </section>
    </>
  )
}
