import { useEffect, useMemo, useState } from 'react'
import {
  CalendarBlank,
  CaretDown,
  Check,
  Funnel,
  ListBullets,
  ListChecks,
  MagnifyingGlass,
  Plus,
  SquaresFour,
  Trash,
  X,
} from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { sortTransactions, transactionMonths, txTotals } from '../lib/analytics'
import {
  currentFinancialMonthKey,
  financialMonthKey,
  formatDayHeader,
  monthLabel,
  monthsBack,
} from '../lib/date'
import { formatINR, pluralize } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { TransactionRow } from '../components/TransactionRow'
import type { Transaction } from '../types'

type TypeFilter = 'all' | 'income' | 'expense'
type TxSort = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'name-asc'

const TYPE_TABS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
]

export function Transactions() {
  const { data, deleteTransaction } = useStore()
  const { openTransactionEditor, toast, confirm } = useUI()

  const [search, setSearch] = useState('')
  const [monthFilter, setMonthFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [sortBy, setSortBy] = useState<TxSort>('date-desc')

  const months = useMemo(
    () => transactionMonths(data.transactions, data.profile.monthStartDay),
    [data.transactions, data.profile.monthStartDay],
  )
  const categoryById = useMemo(
    () =>
      new Map(
        [...data.expenseCategories, ...data.incomeCategories].map((category) => [
          category.id,
          category,
        ]),
      ),
    [data.expenseCategories, data.incomeCategories],
  )
  const methodById = useMemo(
    () => new Map(data.paymentMethods.map((method) => [method.id, method])),
    [data.paymentMethods],
  )

  const categoryOptions = useMemo(() => {
    if (typeFilter === 'income') return data.incomeCategories
    if (typeFilter === 'expense') return data.expenseCategories
    return [...data.expenseCategories, ...data.incomeCategories]
  }, [typeFilter, data.expenseCategories, data.incomeCategories])

  const activeFilterCount = [
    search.trim().length > 0,
    monthFilter !== 'all',
    typeFilter !== 'all',
    categoryFilter !== 'all',
    methodFilter !== 'all',
    fromDate.length > 0,
    toDate.length > 0,
  ].filter(Boolean).length

  const advancedFilterCount = [
    categoryFilter !== 'all',
    methodFilter !== 'all',
    fromDate.length > 0,
    toDate.length > 0,
  ].filter(Boolean).length

  const clearFilters = () => {
    setSearch('')
    setMonthFilter('all')
    setTypeFilter('all')
    setCategoryFilter('all')
    setMethodFilter('all')
    setFromDate('')
    setToDate('')
  }

  const monthScope = useMemo(() => {
    if (monthFilter !== 'last3' && monthFilter !== 'last6') return null
    const end = currentFinancialMonthKey(data.profile.monthStartDay)
    return new Set(monthsBack(end, monthFilter === 'last3' ? 3 : 6))
  }, [monthFilter, data.profile.monthStartDay])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return data.transactions.filter((tx) => {
      if (query && !tx.name.toLowerCase().includes(query)) return false
      if (monthFilter !== 'all') {
        const txMonth = financialMonthKey(tx.date, data.profile.monthStartDay)
        if (monthScope ? !monthScope.has(txMonth) : txMonth !== monthFilter) return false
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false
      if (methodFilter !== 'all' && tx.paymentMethodId !== methodFilter) return false
      if (fromDate && tx.date < fromDate) return false
      if (toDate && tx.date > toDate) return false
      return true
    })
  }, [
    data.transactions,
    search,
    monthFilter,
    monthScope,
    typeFilter,
    categoryFilter,
    methodFilter,
    fromDate,
    toDate,
    data.profile.monthStartDay,
  ])

  const filteredTotals = useMemo(() => txTotals(filtered), [filtered])

  const sortedFiltered = useMemo(() => {
    switch (sortBy) {
      case 'date-asc':
        return [...filtered].sort(
          (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
        )
      case 'amount-desc':
        return [...filtered].sort(
          (a, b) => b.amount - a.amount || b.date.localeCompare(a.date),
        )
      case 'amount-asc':
        return [...filtered].sort(
          (a, b) => a.amount - b.amount || b.date.localeCompare(a.date),
        )
      case 'name-asc':
        return [...filtered].sort(
          (a, b) => a.name.localeCompare(b.name) || b.date.localeCompare(a.date),
        )
      default:
        return sortTransactions(filtered)
    }
  }, [filtered, sortBy])

  const dateGrouped = sortBy === 'date-desc' || sortBy === 'date-asc'

  const groups = useMemo(() => {
    if (!dateGrouped) return []
    const map = new Map<string, typeof filtered>()
    for (const tx of sortedFiltered) {
      const list = map.get(tx.date) ?? []
      list.push(tx)
      map.set(tx.date, list)
    }
    return [...map.entries()]
  }, [dateGrouped, sortedFiltered])

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Delete this transaction?',
      description: `“${name}” will be removed from your records.`,
      confirmLabel: 'Delete transaction',
      danger: true,
    })
    if (!ok) return
    deleteTransaction(id)
    toast('Transaction deleted.', 'info')
  }

  useEffect(() => {
    if (!selecting) return
    setSelectedIds((prev) => {
      const visible = new Set(filtered.map((tx) => tx.id))
      const next = new Set<string>()
      let changed = false
      for (const id of prev) {
        if (visible.has(id)) next.add(id)
        else changed = true
      }
      return changed ? next : prev
    })
  }, [filtered, selecting])

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((tx) => selectedIds.has(tx.id))

  const toggleSelecting = () => {
    setSelecting((on) => !on)
    setSelectedIds(new Set())
  }

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    setSelectedIds(
      allVisibleSelected ? new Set() : new Set(filtered.map((tx) => tx.id)),
    )
  }

  const toggleGroup = (items: Transaction[]) => {
    const allSelected = items.every((tx) => selectedIds.has(tx.id))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const tx of items) {
        if (allSelected) next.delete(tx.id)
        else next.add(tx.id)
      }
      return next
    })
  }

  const handleBulkDelete = async () => {
    const ids = [...selectedIds]
    if (ids.length === 0) return
    const label = pluralize(ids.length, 'transaction')
    const ok = await confirm({
      title: `Delete ${label}?`,
      description: 'The selected records will be removed from your history.',
      confirmLabel: `Delete ${label}`,
      danger: true,
    })
    if (!ok) return
    for (const id of ids) deleteTransaction(id)
    toast(`${label} deleted.`, 'info')
    setSelectedIds(new Set())
    setSelecting(false)
  }

  const renderRow = (tx: Transaction, showDate = false) => (
    <TransactionRow
      key={tx.id}
      transaction={tx}
      category={categoryById.get(tx.categoryId)}
      method={methodById.get(tx.paymentMethodId)}
      showDate={showDate}
      dateFormat={data.profile.dateFormat}
      variant={view === 'grid' ? 'card' : 'row'}
      selected={selectedIds.has(tx.id)}
      onSelect={selecting ? () => toggleSelected(tx.id) : undefined}
      onEdit={selecting ? undefined : (transaction) => openTransactionEditor(transaction)}
      onDelete={
        selecting ? undefined : (transaction) => handleDelete(transaction.id, transaction.name)
      }
    />
  )

  return (
    <>
      <PageHeader
        title="Transaction history"
        actions={
          <button
            type="button"
            className="btn btn-primary tx-add-btn"
            onClick={() => openTransactionEditor()}
          >
            <Plus size={16} weight="bold" />
            Add transaction
          </button>
        }
      />

      <div className="tx-tools">
        <div className="tx-toolbar">
          <div className="search-field">
            <MagnifyingGlass size={18} aria-hidden="true" />
            <input
              id="transaction-search"
              name="transaction-search"
              className="input search-input"
              type="search"
              placeholder="Search by name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search transactions by name"
            />
            {search && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>

        <div className="segmented-control tx-type-tabs" role="group" aria-label="Transaction type">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              data-active={typeFilter === tab.value}
              aria-pressed={typeFilter === tab.value}
              onClick={() => {
                if (tab.value === typeFilter) return
                setTypeFilter(tab.value)
                setCategoryFilter('all')
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tx-filter-row">
          <div className="select-field tx-select-wrap">
            <select
              className="tx-month-select"
              value={monthFilter}
              onChange={(event) => setMonthFilter(event.target.value)}
              aria-label="Filter by month"
            >
              <option value="all">All months</option>
              <option value="last3">Last 3 months</option>
              <option value="last6">Last 6 months</option>
              {months.map((month) => (
                <option key={month} value={month}>
                  {monthLabel(month)}
                </option>
              ))}
            </select>
            <CaretDown size={13} aria-hidden="true" />
          </div>

          <div className="select-field tx-select-wrap">
            <select
              className="tx-month-select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as TxSort)}
              aria-label="Sort transactions"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="amount-desc">Highest amount</option>
              <option value="amount-asc">Lowest amount</option>
              <option value="name-asc">Name (A–Z)</option>
            </select>
            <CaretDown size={13} aria-hidden="true" />
          </div>

          <span className="tx-count">
            {selecting
              ? `${selectedIds.size} of ${filtered.length} selected`
              : `${filtered.length} ${filtered.length === 1 ? 'transaction' : 'transactions'}`}
          </span>

          <div className="tx-filter-actions">
            {selecting && (
              <button
                type="button"
                className="tx-chip-text"
                onClick={toggleSelectAll}
                disabled={filtered.length === 0}
              >
                {allVisibleSelected ? 'Clear' : 'Select all'}
              </button>
            )}
            <button
              type="button"
              className="tx-chip-icon"
              data-active={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="filter-panel"
              aria-label="Advanced filters"
              title="Advanced filters"
            >
              <Funnel size={17} />
              {advancedFilterCount > 0 && (
                <span className="tx-filter-badge">{advancedFilterCount}</span>
              )}
            </button>
            <button
              type="button"
              className="tx-chip-icon"
              data-active={selecting}
              aria-pressed={selecting}
              onClick={toggleSelecting}
              aria-label={selecting ? 'Cancel selection' : 'Select transactions'}
              title={selecting ? 'Cancel selection' : 'Select transactions'}
            >
              <ListChecks size={17} />
            </button>
            {selecting && (
              <button
                type="button"
                className="tx-chip-icon tx-chip-icon--danger"
                onClick={handleBulkDelete}
                disabled={selectedIds.size === 0}
                aria-label={`Delete ${selectedIds.size} selected`}
                title="Delete selected"
              >
                <Trash size={17} />
              </button>
            )}
            <div
              className="segmented-control tx-view-toggle"
              role="group"
              aria-label="Transaction layout"
            >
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
            </div>
          </div>
        </div>

        <div
          className="filter-panel"
          id="filter-panel"
          data-open={filtersOpen}
          aria-label="Advanced transaction filters"
        >
          <div className="field">
            <label htmlFor="filter-category">Category</label>
            <div className="select-field">
              <select
                id="filter-category"
                className="input select"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="all">All categories</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              <CaretDown size={15} aria-hidden="true" />
            </div>
          </div>

          <div className="field">
            <label htmlFor="filter-method">Payment method</label>
            <div className="select-field">
              <select
                id="filter-method"
                className="input select"
                value={methodFilter}
                onChange={(event) => setMethodFilter(event.target.value)}
              >
                <option value="all">All methods</option>
                {data.paymentMethods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.name}
                  </option>
                ))}
              </select>
              <CaretDown size={15} aria-hidden="true" />
            </div>
          </div>

          <div className="field">
            <label htmlFor="filter-from">From</label>
            <div className="date-field">
              <CalendarBlank size={16} aria-hidden="true" />
              <input
                id="filter-from"
                type="date"
                className="input"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="filter-to">To</label>
            <div className="date-field">
              <CalendarBlank size={16} aria-hidden="true" />
              <input
                id="filter-to"
                type="date"
                className="input"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="filter-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearFilters}
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="tx-summary-cards">
        <div className="tx-summary-card">
          <span>Income</span>
          <strong className="tx-summary-value tx-summary-income">
            {formatINR(filteredTotals.income)}
          </strong>
        </div>
        <div className="tx-summary-card">
          <span>Expenses</span>
          <strong className="tx-summary-value tx-summary-expense">
            {formatINR(filteredTotals.expense)}
          </strong>
        </div>
        <div className="tx-summary-card">
          <span>Net</span>
          <strong
            className="tx-summary-value"
            data-negative={filteredTotals.net < 0}
          >
            {formatINR(filteredTotals.net)}
          </strong>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          {data.transactions.length === 0 ? (
            <EmptyState
              icon="receipt"
              title="No transactions yet"
              description="Add your first income or expense and it will appear here instantly."
              actionLabel="Add transaction"
              onAction={() => openTransactionEditor()}
            />
          ) : (
            <EmptyState
              icon="search"
              title="No matching transactions"
              description="Try a different search or loosen a filter to see more."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          )}
        </div>
      ) : dateGrouped ? (
        <div className="tx-groups">
          {groups.map(([date, items]) => {
            const dayTotals = txTotals(items)
            const groupSelected =
              items.length > 0 && items.every((tx) => selectedIds.has(tx.id))
            return (
              <section className="tx-group" key={date}>
                <header className="tx-group-head">
                  <div className="tx-group-title">
                    {selecting && (
                      <button
                        type="button"
                        className="tx-group-check"
                        data-checked={groupSelected}
                        aria-pressed={groupSelected}
                        onClick={() => toggleGroup(items)}
                        aria-label={`${groupSelected ? 'Deselect' : 'Select'} all on ${formatDayHeader(date, data.profile.dateFormat)}`}
                      >
                        {groupSelected && <Check size={11} weight="bold" />}
                      </button>
                    )}
                    <h2>{formatDayHeader(date, data.profile.dateFormat)}</h2>
                    <span
                      className="tx-group-count"
                      aria-label={pluralize(items.length, 'transaction')}
                    >
                      · {items.length}
                    </span>
                  </div>
                  <span className="tx-group-total" data-negative={dayTotals.net < 0}>
                    {dayTotals.net >= 0 ? '+' : '−'}
                    {formatINR(Math.abs(dayTotals.net))}
                  </span>
                </header>
                <div className={`card tx-list${view === 'grid' ? ' tx-list--grid' : ''}`}>
                  {items.map((tx) => renderRow(tx))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className={`card tx-list${view === 'grid' ? ' tx-list--grid' : ''}`}>
          {sortedFiltered.map((tx) => renderRow(tx, true))}
        </div>
      )}
    </>
  )
}
