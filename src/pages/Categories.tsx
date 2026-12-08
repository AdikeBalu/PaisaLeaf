import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { Check, ListBullets, PencilSimple, Plus, SquaresFour, Trash, X } from '@phosphor-icons/react'
import type { Category, TxType } from '../types'
import { fallbackCategory, useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { CATEGORY_COLORS } from '../lib/data'
import { countByCategory } from '../lib/analytics'
import { formatINR, pluralize } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { Icon, CATEGORY_ICON_OPTIONS } from '../components/Icon'

export function Categories() {
  const { data, deleteCategory } = useStore()
  const { toast, confirm } = useUI()
  const [type, setType] = useState<TxType>('expense')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
  )
  const [editing, setEditing] = useState<Category | 'new' | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)')
    const sync = () => setIsMobile(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  const effectiveView = isMobile ? 'list' : view

  const rawCategories = type === 'expense' ? data.expenseCategories : data.incomeCategories
  const categories = useMemo(
    () =>
      [...rawCategories].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      ),
    [rawCategories],
  )

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const tx of data.transactions) {
      const current = map.get(tx.categoryId) ?? { count: 0, total: 0 }
      current.count += 1
      current.total += tx.amount
      map.set(tx.categoryId, current)
    }
    return map
  }, [data.transactions])

  const handleDelete = async (category: Category) => {
    const used = countByCategory(data.transactions, category.id)
    const remaining = rawCategories.filter((item) => item.id !== category.id)
    const fallback = fallbackCategory(remaining, type)
    const ok = await confirm({
      title: `Delete “${category.name}”?`,
      description:
        used > 0
          ? `${pluralize(used, 'transaction')} will move to ${fallback?.name ?? 'another category'}. This category’s budgets will be removed.`
          : 'This category is not used by any transactions yet.',
      confirmLabel: 'Delete category',
      danger: true,
    })
    if (!ok) return
    const result = deleteCategory(type, category.id)
    if (!result.ok) {
      toast(result.message ?? 'Could not delete category.', 'error')
      return
    }
    toast(
      result.moved > 0
        ? `Category deleted. ${pluralize(result.moved, 'transaction')} moved to ${result.targetName}.`
        : 'Category deleted.',
      'info',
    )
    setEditing(null)
  }

  const statFor = (category: Category) =>
    stats.get(category.id) ?? { count: 0, total: 0 }

  const metaText = (category: Category) => {
    const stat = statFor(category)
    return stat.count > 0
      ? `${pluralize(stat.count, 'transaction')} · ${formatINR(stat.total)} ${type === 'expense' ? 'spent' : 'received'}`
      : 'No transactions yet'
  }

  const renderActions = (category: Category) => (
    <div className="category-card-actions">
      <button
        type="button"
        className="icon-btn"
        onClick={() => setEditing(category)}
        aria-label={`Edit ${category.name}`}
      >
        <PencilSimple size={15} />
      </button>
      <button
        type="button"
        className="icon-btn icon-btn--danger"
        onClick={() => handleDelete(category)}
        aria-label={`Delete ${category.name}`}
      >
        <Trash size={15} />
      </button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Categories"
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing('new')}
          >
            <Plus size={16} weight="bold" />
            New category
          </button>
        }
      />

      <div className="category-toolbar">
        <div className="segmented-control" role="tablist" aria-label="Category type">
          <button
            type="button"
            role="tab"
            aria-selected={type === 'expense'}
            data-active={type === 'expense'}
            onClick={() => setType('expense')}
          >
            Expenses
            <span className="segmented-count">{data.expenseCategories.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={type === 'income'}
            data-active={type === 'income'}
            onClick={() => setType('income')}
          >
            Income
            <span className="segmented-count">{data.incomeCategories.length}</span>
          </button>
        </div>
        <div
          className="segmented-control category-view-toggle desktop-only"
          role="group"
          aria-label="Category layout"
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

      {effectiveView === 'grid' ? (
        <div className="category-grid">
          {categories.map((category) => (
            <article
              className="card category-card"
              key={category.id}
              style={{ '--cat-color': category.color } as CSSProperties}
            >
              <div className="category-card-top">
                <span
                  className="category-card-icon"
                  style={{
                    color: category.color,
                    background: `color-mix(in srgb, ${category.color} 13%, transparent)`,
                  }}
                >
                  <Icon name={category.icon} size={21} />
                </span>
                {renderActions(category)}
              </div>
              <h3 className="category-card-name">{category.name}</h3>
              <p className="category-card-meta">{metaText(category)}</p>
            </article>
          ))}

          <button
            type="button"
            className="add-category-tile"
            onClick={() => setEditing('new')}
          >
            <span className="add-category-plus">
              <Plus size={19} weight="bold" />
            </span>
            <span>New {type === 'expense' ? 'expense' : 'income'} category</span>
          </button>
        </div>
      ) : (
        <ul className="category-list">
          {categories.map((category) => (
            <li
              className="card category-row"
              key={category.id}
              style={{ '--cat-color': category.color } as CSSProperties}
            >
              <span
                className="category-row-icon"
                style={{
                  color: category.color,
                  background: `color-mix(in srgb, ${category.color} 13%, transparent)`,
                }}
              >
                <Icon name={category.icon} size={18} />
              </span>
              <div className="category-row-main">
                <span className="category-row-name">{category.name}</span>
                <span className="category-row-meta">{metaText(category)}</span>
              </div>
              {renderActions(category)}
            </li>
          ))}

          <li>
            <button
              type="button"
              className="category-row category-row--add"
              onClick={() => setEditing('new')}
            >
              <span className="add-category-plus">
                <Plus size={15} weight="bold" />
              </span>
              <span>New {type === 'expense' ? 'expense' : 'income'} category</span>
            </button>
          </li>
        </ul>
      )}

      {editing && (
        <CategoryEditor
          type={type}
          initial={editing === 'new' ? undefined : editing}
          existing={categories}
          onDelete={editing === 'new' ? undefined : () => handleDelete(editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

interface CategoryEditorProps {
  type: TxType
  initial?: Category
  existing: Category[]
  onDelete?: () => void
  onClose: () => void
}

function CategoryEditor({ type, initial, existing, onDelete, onClose }: CategoryEditorProps) {
  const { addCategory, updateCategory } = useStore()
  const { toast } = useUI()
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? 'other')
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[existing.length % CATEGORY_COLORS.length])
  const [error, setError] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Give this category a name.')
      return
    }
    const duplicate = existing.some(
      (category) =>
        category.id !== initial?.id &&
        category.name.trim().toLowerCase() === trimmed.toLowerCase(),
    )
    if (duplicate) {
      setError('A category with this name already exists.')
      return
    }
    if (initial) {
      updateCategory(type, initial.id, { name: trimmed, icon, color })
      toast('Category updated.')
    } else {
      addCategory(type, { name: trimmed, icon, color })
      toast('Category added.')
    }
    onClose()
  }

  return (
    <Modal open onClose={onClose} labelledBy="category-editor-title" className="category-editor">
      <form onSubmit={handleSubmit} noValidate>
        <header className="modal-header">
          <div>
            <h2 className="modal-title" id="category-editor-title">
              {initial ? 'Edit category' : `New ${type} category`}
            </h2>
            <p className="modal-subtitle">
              Pick a name, an icon and a colour you will recognise at a glance.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} weight="bold" />
          </button>
        </header>

        <div className="editor-body">
          <div className="category-preview-row">
            <span
              className="category-preview"
              style={{
                color,
                background: `color-mix(in srgb, ${color} 12%, transparent)`,
              }}
            >
              <Icon name={icon} size={20} />
              {name.trim() || 'Category name'}
            </span>
          </div>

          <div className="field">
            <label htmlFor="category-name">Name</label>
            <input
              id="category-name"
              className="input"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setError('')
              }}
              placeholder={type === 'expense' ? 'e.g. Subscriptions' : 'e.g. Rental income'}
              maxLength={30}
              data-autofocus
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'category-name-error' : undefined}
              autoComplete="off"
            />
            {error && (
              <p className="field-error" id="category-name-error">
                {error}
              </p>
            )}
          </div>

          <div className="field">
            <span className="field-label" id="icon-picker-label">
              Icon
            </span>
            <div
              className="icon-picker"
              role="group"
              aria-labelledby="icon-picker-label"
            >
              {CATEGORY_ICON_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className="icon-picker-option"
                  data-selected={icon === option.key}
                  onClick={() => setIcon(option.key)}
                  aria-label={option.label}
                  aria-pressed={icon === option.key}
                  title={option.label}
                >
                  <Icon name={option.key} size={18} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="color-picker-label">
              Colour
            </span>
            <div className="color-picker" role="group" aria-labelledby="color-picker-label">
              {CATEGORY_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  className="color-swatch"
                  style={{ background: swatch }}
                  data-selected={color === swatch}
                  onClick={() => setColor(swatch)}
                  aria-label={`Colour ${swatch}`}
                  aria-pressed={color === swatch}
                >
                  {color === swatch && <Check size={13} weight="bold" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="modal-footer">
          {onDelete ? (
            <button type="button" className="btn btn-ghost-danger" onClick={onDelete}>
              <Trash size={16} />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="editor-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? 'Save changes' : 'Add category'}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}
