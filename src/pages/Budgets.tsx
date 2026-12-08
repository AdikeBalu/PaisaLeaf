import { useMemo, useState } from 'react'
import { ArrowsDownUp, ListBullets, PencilSimple, Plus, SquaresFour } from '@phosphor-icons/react'
import type { Category } from '../types'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import {
  budgetState,
  categoryBudgetLines,
  spentInMonth,
  txsForMonth,
} from '../lib/analytics'
import { categoryLimitSuggestions } from '../lib/insights'
import {
  addMonths,
  currentFinancialMonthKey,
  daysLeftInFinancialMonth,
  isCurrentFinancialMonth,
  monthLabel,
  monthLongLabel,
  monthShort,
} from '../lib/date'
import { formatINR, formatPercent, pluralize } from '../lib/format'
import { PageHeader, SectionHeader } from '../components/PageHeader'
import { MonthSwitcher } from '../components/MonthSwitcher'
import { ProgressBar } from '../components/ProgressBar'
import { BudgetEditor } from '../components/BudgetEditor'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'

type Editing = { kind: 'overall' } | { kind: 'category'; category: Category } | null
type BudgetSort = 'percent' | 'spent' | 'limit' | 'name'

export function Budgets() {
  const {
    data,
    setOverallBudget,
    setCategoryBudget,
    removeCategoryBudget,
    copyBudgets,
  } = useStore()
  const { selectedMonth, setSelectedMonth, toast, confirm } = useUI()
  const [editing, setEditing] = useState<Editing>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [sortBy, setSortBy] = useState<BudgetSort>('percent')
  const monthStartDay = data.profile.monthStartDay
  const defaultBudget = data.profile.defaultMonthlyBudget

  const budget = data.budgets[selectedMonth]
  const overall = budget?.overall ?? 0
  const categoryBudgets = budget?.categories ?? {}
  const monthTxs = useMemo(
    () => txsForMonth(data.transactions, selectedMonth, monthStartDay),
    [data.transactions, selectedMonth, monthStartDay],
  )
  const spent = useMemo(
    () => spentInMonth(monthTxs, selectedMonth, monthStartDay),
    [monthTxs, selectedMonth, monthStartDay],
  )
  const percent = overall > 0 ? (spent / overall) * 100 : 0
  const state = budgetState(spent, overall)
  const remaining = overall - spent

  const lines = useMemo(
    () =>
      categoryBudgetLines(
        monthTxs,
        data.expenseCategories,
        categoryBudgets,
        selectedMonth,
        monthStartDay,
      ),
    [monthTxs, data.expenseCategories, categoryBudgets, selectedMonth, monthStartDay],
  )
  const limitSuggestions = useMemo(
    () => categoryLimitSuggestions(data, selectedMonth, monthStartDay),
    [data, selectedMonth, monthStartDay],
  )
  const budgeted = useMemo(() => {
    const items = lines.filter((line) => line.budget > 0)
    return items.sort((a, b) => {
      switch (sortBy) {
        case 'spent':
          return b.spent - a.spent || b.percent - a.percent
        case 'limit':
          return b.budget - a.budget || b.percent - a.percent
        case 'name':
          return a.category.name.localeCompare(b.category.name)
        default:
          return b.percent - a.percent
      }
    })
  }, [lines, sortBy])
  const unbudgeted = useMemo(
    () =>
      lines
        .filter((line) => line.budget <= 0)
        .sort((a, b) => b.spent - a.spent || a.category.name.localeCompare(b.category.name)),
    [lines],
  )
  const allocated = budgeted.reduce((sum, line) => sum + line.budget, 0)
  const unallocated = overall - allocated

  const previousMonth = addMonths(selectedMonth, -1)
  const previousBudget = data.budgets[previousMonth]
  const hasPrevious = Boolean(
    previousBudget &&
      (previousBudget.overall > 0 || Object.keys(previousBudget.categories).length > 0),
  )
  const hasCurrent = overall > 0 || budgeted.length > 0

  const monthState = isCurrentFinancialMonth(selectedMonth, monthStartDay)
    ? daysLeftInFinancialMonth(selectedMonth, monthStartDay) === 0
      ? 'Last day'
      : `${pluralize(daysLeftInFinancialMonth(selectedMonth, monthStartDay), 'day')} left`
    : selectedMonth < currentFinancialMonthKey(monthStartDay)
      ? 'Month closed'
      : 'Upcoming month'

  const openOverall = () => setEditing({ kind: 'overall' })
  const openCategory = (category: Category) => setEditing({ kind: 'category', category })

  const handleSave = (amount: number) => {
    if (!editing) return
    if (editing.kind === 'overall') {
      setOverallBudget(selectedMonth, amount)
      toast('Overall budget updated.')
    } else {
      setCategoryBudget(selectedMonth, editing.category.id, amount)
      toast(`${editing.category.name} budget updated.`)
    }
    setEditing(null)
  }

  const handleRemove = async () => {
    if (!editing) return
    const label =
      editing.kind === 'overall' ? 'overall budget' : `${editing.category.name} budget`
    const ok = await confirm({
      title: `Remove ${label}?`,
      description: `The ${monthLongLabel(selectedMonth)} limit will be cleared. Your transactions stay untouched.`,
      confirmLabel: 'Remove budget',
      danger: true,
    })
    if (!ok) return
    if (editing.kind === 'overall') setOverallBudget(selectedMonth, 0)
    else removeCategoryBudget(selectedMonth, editing.category.id)
    setEditing(null)
    toast('Budget removed.', 'info')
  }

  const handleCopy = async () => {
    if (!hasPrevious) return
    if (hasCurrent) {
      const ok = await confirm({
        title: 'Replace this month’s budgets?',
        description: `This copies the overall and category budgets from ${monthLongLabel(previousMonth)}.`,
        confirmLabel: 'Copy budgets',
      })
      if (!ok) return
    }
    if (copyBudgets(previousMonth, selectedMonth)) {
      toast(`Copied budgets from ${monthLabel(previousMonth)}.`)
    } else {
      toast('No budgets found in the previous month.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Budgets"
        actions={
          <MonthSwitcher
            value={selectedMonth}
            onChange={setSelectedMonth}
            startDay={monthStartDay}
          />
        }
      />

      <div className="budget-top-grid">
        <section className="card overall-budget" data-state={state}>
          <div className="card-head">
            <div>
              <h2 className="card-title">Overall budget</h2>
              <p className="card-subtitle">{monthLongLabel(selectedMonth)}</p>
            </div>
            {overall > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={openOverall}>
                <PencilSimple size={14} />
                Edit
              </button>
            )}
          </div>

          {overall > 0 ? (
            <>
              <div className="overall-figure-row">
                <p className="overall-amount">{formatINR(overall)}</p>
                <span className={`status-chip status-chip--${state}`}>
                  {state === 'over'
                    ? 'Over budget'
                    : state === 'warning'
                      ? 'Almost there'
                      : 'On track'}
                </span>
              </div>
              <div className="overall-progress-label">
                <span>{formatPercent(percent)} used</span>
                <span>
                  {formatINR(spent)} of {formatINR(overall)}
                </span>
              </div>
              <ProgressBar percent={percent} state={state} label="Overall budget used" height={12} />
              <div className="budget-metrics">
                <div>
                  <span>Spent</span>
                  <strong>{formatINR(spent)}</strong>
                </div>
                <div>
                  <span>{remaining >= 0 ? 'Remaining' : 'Over budget'}</span>
                  <strong data-negative={remaining < 0}>
                    {formatINR(Math.abs(remaining))}
                  </strong>
                </div>
                <div>
                  <span>Month</span>
                  <strong>{monthState}</strong>
                </div>
              </div>
            </>
          ) : (
            <div className="overall-empty">
              <EmptyState
                icon="budgets"
                title="No overall budget for this month"
                description={`You have spent ${formatINR(spent)} in ${monthLongLabel(selectedMonth)}. Set a ceiling to keep the month intentional.`}
                actionLabel="Set overall budget"
                onAction={openOverall}
                compact
              />
            </div>
          )}
        </section>

        <aside className="card allocation-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Category limits</h2>
              <p className="card-subtitle">
                {budgeted.length > 0
                  ? `${budgeted.length} of ${data.expenseCategories.length} categories budgeted`
                  : 'No category limits yet'}
              </p>
            </div>
            <span className="allocation-icon">
              <Icon name="chart" size={18} />
            </span>
          </div>

          {overall > 0 ? (
            <>
              <div className="allocation-row">
                <span>Allocated</span>
                <strong>{formatINR(allocated)}</strong>
              </div>
              <ProgressBar
                percent={overall > 0 ? (allocated / overall) * 100 : 0}
                state={allocated > overall ? 'over' : 'good'}
                label="Budget allocated to categories"
                height={7}
              />
              <div className="allocation-row allocation-row--muted">
                <span>{unallocated >= 0 ? 'Unallocated' : 'Over-allocated'}</span>
                <strong data-negative={unallocated < 0}>{formatINR(Math.abs(unallocated))}</strong>
              </div>
              {allocated > overall && (
                <p className="allocation-note">
                  Category limits add up to more than the overall budget. That is okay, but the
                  overall limit is the one that matters most.
                </p>
              )}
            </>
          ) : (
            <p className="allocation-copy">
              Set an overall budget and this card will show how much of it is carved up between
              categories.
            </p>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block allocation-copy-btn"
            onClick={handleCopy}
            disabled={!hasPrevious}
          >
            <ArrowsDownUp size={15} />
            {hasPrevious ? `Copy ${monthShort(previousMonth)} budgets` : 'No previous budgets'}
          </button>
        </aside>
      </div>

      <div className="budget-category-head">
        <SectionHeader
          title="Category budgets"
          action={
            budgeted.length > 0 ? (
              <div className="budget-category-actions">
                <select
                  className="tx-month-select budget-sort-select"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as BudgetSort)}
                  aria-label="Sort category budgets"
                >
                  <option value="percent">Highest % used</option>
                  <option value="spent">Most spent</option>
                  <option value="limit">Highest limit</option>
                  <option value="name">Name (A–Z)</option>
                </select>
                <div
                  className="segmented-control tx-view-toggle desktop-only"
                  role="group"
                  aria-label="Category budgets layout"
                >
                  <button
                    type="button"
                    data-active={view === 'grid'}
                    aria-pressed={view === 'grid'}
                    aria-label="Grid view"
                    title="Grid view"
                    onClick={() => setView('grid')}
                  >
                    <SquaresFour size={15} />
                  </button>
                  <button
                    type="button"
                    data-active={view === 'list'}
                    aria-pressed={view === 'list'}
                    aria-label="List view"
                    title="List view"
                    onClick={() => setView('list')}
                  >
                    <ListBullets size={15} />
                  </button>
                </div>
              </div>
            ) : undefined
          }
        />
      </div>

      {budgeted.length > 0 ? (
        <div
          className={`category-budget-grid${view === 'list' ? ' category-budget-grid--list' : ''}`}
        >
          {budgeted.map((line) => (
            <article className="card cat-budget" data-state={line.state} key={line.category.id}>
              <div className="cat-budget-head">
                <span
                  className="cat-budget-icon"
                  style={{
                    color: line.category.color,
                    background: `color-mix(in srgb, ${line.category.color} 13%, transparent)`,
                  }}
                >
                  <Icon name={line.category.icon} size={19} />
                </span>
                <div className="cat-budget-name">
                  <h3>{line.category.name}</h3>
                  <p>{formatINR(line.spent)} spent</p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => openCategory(line.category)}
                  aria-label={`Edit ${line.category.name} budget`}
                >
                  <PencilSimple size={15} />
                </button>
              </div>
              <div className="cat-budget-figures">
                <span className="cat-budget-limit">{formatINR(line.budget)}</span>
                <span className="cat-budget-percent" data-state={line.state}>
                  {formatPercent(line.percent)}
                </span>
              </div>
              <ProgressBar
                percent={line.percent}
                state={line.state}
                label={`${line.category.name} budget used`}
                height={7}
              />
              <div className="cat-budget-foot">
                <span data-negative={line.remaining < 0}>
                  {line.remaining >= 0
                    ? `${formatINR(line.remaining)} left`
                    : `${formatINR(Math.abs(line.remaining))} over`}
                </span>
                {line.state === 'over' ? (
                  <span className="cat-budget-flag">Needs attention</span>
                ) : line.state === 'warning' ? (
                  <span className="cat-budget-flag">Close to limit</span>
                ) : (
                  <span>{formatPercent(100 - line.percent)} left</span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon="budgets"
            title="No category budgets yet"
            description="Give the categories you care about their own monthly limits. You can add them below."
            actionLabel={overall > 0 ? undefined : 'Set overall budget'}
            onAction={overall > 0 ? undefined : openOverall}
            compact
          />
        </div>
      )}

      {unbudgeted.length > 0 && (
        <section className="unbudgeted-section">
          <SectionHeader
            title="Not budgeted yet"
            description="Add a limit, or leave these categories flexible."
          />
          <div className="card unbudgeted-list">
            {unbudgeted.map((line) => {
              const suggestion = limitSuggestions.get(line.category.id)
              return (
                <button
                  type="button"
                  key={line.category.id}
                  className="unbudgeted-row"
                  onClick={() => openCategory(line.category)}
                >
                  <span
                    className="cat-budget-icon"
                    style={{
                      color: line.category.color,
                      background: `color-mix(in srgb, ${line.category.color} 13%, transparent)`,
                    }}
                  >
                    <Icon name={line.category.icon} size={18} />
                  </span>
                  <span className="unbudgeted-text">
                    <span className="unbudgeted-name">{line.category.name}</span>
                    <span className="unbudgeted-meta">
                      {line.spent > 0
                        ? `${formatINR(line.spent)} spent this month`
                        : 'No spending this month'}
                      {suggestion ? ` · Suggested ${formatINR(suggestion.suggested)}` : ''}
                    </span>
                  </span>
                  <span className="unbudgeted-action">
                    Set limit
                    <Plus size={13} weight="bold" />
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {editing && (
        <BudgetEditor
          title={
            editing.kind === 'overall'
              ? overall > 0
                ? 'Edit overall budget'
                : 'Set overall budget'
              : `${editing.category.name} budget`
          }
          description={`A monthly limit for ${monthLongLabel(selectedMonth)}.`}
          initialAmount={
            editing.kind === 'overall'
              ? overall > 0
                ? overall
                : defaultBudget
              : (categoryBudgets[editing.category.id] ?? 0)
          }
          suggestion={
            editing.kind === 'category'
              ? limitSuggestions.get(editing.category.id)
              : undefined
          }
          onSave={handleSave}
          onRemove={editing.kind === 'overall' && overall > 0 ? handleRemove : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
