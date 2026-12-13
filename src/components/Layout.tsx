import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CaretLeft,
  CaretRight,
  MagnifyingGlass,
  Moon,
  Plus,
  Sun,
  UserCircle,
  X,
} from '@phosphor-icons/react'
import { ROUTES, type RouteKey } from '../lib/routes'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { useTheme } from '../lib/useTheme'
import { formatDate } from '../lib/date'
import { formatINR } from '../lib/format'
import { Logo } from './Logo'
import { Icon } from './Icon'
import { Modal } from './Modal'

interface LayoutProps {
  route: RouteKey
  children: ReactNode
}

const BOTTOM_ITEMS: { key: RouteKey; label: string; icon: string }[] = [
  { key: 'dashboard', label: 'Home', icon: 'home' },
  { key: 'transactions', label: 'History', icon: 'transactions' },
  { key: 'reports', label: 'Reports', icon: 'reports' },
]

export function Layout({ route, children }: LayoutProps) {
  const { data } = useStore()
  const {
    openTransactionEditor,
    appSearchOpen,
    openAppSearch,
    closeAppSearch,
    setSettingsTab,
  } = useUI()
  const { resolved, isDark, setTheme } = useTheme()
  const [moreOpen, setMoreOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [collapsed, setCollapsed] = useState(() => {
    const saved =
      window.localStorage.getItem('paisaleaf:sidebar:v1') ??
      window.localStorage.getItem('artha:sidebar:v1')
    return saved === 'collapsed'
  })

  useEffect(() => {
    window.localStorage.setItem('paisaleaf:sidebar:v1', collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of [...data.expenseCategories, ...data.incomeCategories]) {
      map.set(c.id, c.name)
    }
    return map
  }, [data.expenseCategories, data.incomeCategories])

  const methodMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of data.paymentMethods) {
      map.set(m.id, m.name)
    }
    return map
  }, [data.paymentMethods])

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return data.transactions
      .filter((tx) => {
        const cat = categoryMap.get(tx.categoryId) ?? ''
        const method = methodMap.get(tx.paymentMethodId) ?? ''
        const amountStr = String(tx.amount)
        return (
          tx.name.toLowerCase().includes(q) ||
          tx.notes.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          method.toLowerCase().includes(q) ||
          tx.type.toLowerCase().includes(q) ||
          tx.date.includes(q) ||
          amountStr.includes(q)
        )
      })
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
  }, [searchQuery, data.transactions, categoryMap, methodMap])

  const moneyRoutes = ROUTES.filter((item) => item.group === 'money')
  const manageRoutes = ROUTES.filter((item) => item.group === 'manage')
  const moreActive = route === 'budgets' || route === 'categories' || route === 'settings'
  const profileName = data.profile.name.trim()
  const avatarLetter = profileName ? profileName.charAt(0).toUpperCase() : ''

  const renderAvatar = (iconSize: number) =>
    data.profile.avatar ? (
      <img src={data.profile.avatar} alt="" />
    ) : avatarLetter ? (
      <span aria-hidden="true">{avatarLetter}</span>
    ) : (
      <UserCircle size={iconSize} aria-hidden="true" />
    )

  return (
    <div className="app-shell" data-collapsed={collapsed ? 'true' : 'false'}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar">
        <button
          type="button"
          className="sidebar-collapse"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <CaretRight size={14} weight="bold" /> : <CaretLeft size={14} weight="bold" />}
        </button>

        <div className="sidebar-brand">
          <a href="#/dashboard" className="brand-link" aria-label="PaisaLeaf dashboard">
            <Logo size={38} showTagline />
          </a>
        </div>

        <nav className="side-nav" aria-label="Sections">
          <p className="nav-group-label">Money</p>
          {moneyRoutes.map((item) => (
            <a
              key={item.key}
              href={`#/${item.key}`}
              className="nav-item"
              data-active={route === item.key}
              aria-current={route === item.key ? 'page' : undefined}
              aria-label={item.label}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} size={19} weight={route === item.key ? 'fill' : 'regular'} />
              <span>{item.label}</span>
            </a>
          ))}
          <p className="nav-group-label">Manage</p>
          {manageRoutes.map((item) => (
            <a
              key={item.key}
              href={`#/${item.key}`}
              className="nav-item"
              data-active={route === item.key}
              aria-current={route === item.key ? 'page' : undefined}
              aria-label={item.label}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} size={19} weight={route === item.key ? 'fill' : 'regular'} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <a
            href="#/settings"
            className="sidebar-profile"
            aria-label="Profile settings"
            title={profileName || 'Profile'}
            onClick={() => setSettingsTab('preferences')}
          >
            <span className="sidebar-avatar">{renderAvatar(19)}</span>
            <span className="sidebar-profile-name">{profileName || 'Profile'}</span>
          </a>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-topbar" data-scrolled={scrolled}>
          <a href="#/dashboard" className="brand-link" aria-label="PaisaLeaf dashboard">
            <Logo size={30} />
          </a>
          <div className="mobile-topbar-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setSearchQuery('')
                openAppSearch()
              }}
              aria-label="Search app"
            >
              <MagnifyingGlass size={19} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolved === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <a
              href="#/settings"
              className="topbar-avatar"
              aria-label="Profile settings"
              onClick={() => setSettingsTab('preferences')}
            >
              {renderAvatar(18)}
            </a>
          </div>
        </header>

        <main className="page" id="main" tabIndex={-1} key={route}>
          {children}
        </main>

        <footer className="app-footer">
          <span>PaisaLeaf · Local-first personal finance</span>
          <span className="app-footer-links">
            <a href="./privacy.html" target="_blank" rel="noopener noreferrer">
              Privacy Policy
            </a>
            <span aria-hidden="true">·</span>
            <a href="./terms.html" target="_blank" rel="noopener noreferrer">
              Terms of Service
            </a>
          </span>
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="Primary">
        <div className="bottom-nav-pill">
          {BOTTOM_ITEMS.map((item) => (
            <a
              key={item.key}
              href={`#/${item.key}`}
              className="bottom-nav-item"
              data-active={route === item.key}
              aria-current={route === item.key ? 'page' : undefined}
            >
              <Icon name={item.icon} size={20} weight={route === item.key ? 'fill' : 'regular'} />
              <span>{item.label}</span>
            </a>
          ))}

          <button
            type="button"
            className="bottom-nav-item"
            data-active={moreActive}
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
          >
            <Icon name="more" size={20} weight={moreActive ? 'fill' : 'regular'} />
            <span>Manage</span>
          </button>
        </div>

        <button
          type="button"
          className="bottom-add"
          onClick={() => openTransactionEditor()}
          aria-label="Add transaction"
        >
          <Plus size={22} weight="bold" />
        </button>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        labelledBy="more-title"
        className="nav-sheet"
      >
        <div className="nav-sheet-head">
          <h2 className="nav-sheet-title" id="more-title">
            Manage
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMoreOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} weight="bold" />
          </button>
        </div>
        <div className="nav-sheet-list">
          {ROUTES.filter((item) => ['budgets', 'categories', 'settings'].includes(item.key)).map(
            (item) => (
              <a
                key={item.key}
                href={`#/${item.key}`}
                className="nav-sheet-link"
                onClick={() => setMoreOpen(false)}
              >
                <span className="nav-sheet-icon">
                  <Icon name={item.icon} size={19} />
                </span>
                <span className="nav-sheet-link-text">
                  <span>{item.label}</span>
                </span>
                <CaretRight size={15} />
              </a>
            ),
          )}
        </div>
      </Modal>

      <Modal
        open={appSearchOpen}
        onClose={closeAppSearch}
        labelledBy="app-search-title"
        className="app-search-modal"
      >
        <div className="nav-sheet-head">
          <h2 className="nav-sheet-title" id="app-search-title">
            Search
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={closeAppSearch}
            aria-label="Close search"
          >
            <X size={18} weight="bold" />
          </button>
        </div>
        <div
          className="app-search-body"
          onTouchMove={() => searchInputRef.current?.blur()}
          onScroll={() => searchInputRef.current?.blur()}
        >
          <div className="search-field">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className="input search-input"
              placeholder="Search transactions or categories"
              aria-label="Search transactions or categories"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          {searchResults.length > 0 && (
            <div className="app-search-group">
              <p className="app-search-label">Transactions</p>
              <div className="app-search-list">
                {searchResults.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    className="app-search-row"
                    onClick={() => {
                      closeAppSearch()
                      openTransactionEditor(tx)
                    }}
                  >
                    <span className="app-search-row-main">
                      <strong>{tx.name}</strong>
                      <small>
                        {categoryMap.get(tx.categoryId) ?? 'Uncategorized'} ·{' '}
                        {formatDate(tx.date, { format: data.profile.dateFormat })}
                      </small>
                    </span>
                    <span className="app-search-amount" data-type={tx.type}>
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchQuery.trim() !== '' && searchResults.length === 0 && (
            <p className="app-search-empty">No matching transactions.</p>
          )}
        </div>
      </Modal>

      {data.transactions.length === 0 && (
        <span className="sr-only">No transactions recorded yet.</span>
      )}
    </div>
  )
}
