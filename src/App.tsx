import { useCallback, useEffect, useRef, useState } from 'react'
import { StoreProvider, useStore } from './store/StoreProvider'
import { useUI } from './store/UIContext'
import { UIProvider } from './store/UIProvider'
import { Layout } from './components/Layout'
import { PWAStatus } from './components/PWAStatus'
import { backupFileName, buildBackup, serializeBackup } from './lib/backup'
import {
  getRememberedDriveEmail,
  hasDriveToken,
  isBackupDue,
  isDriveConfigured,
  isDriveUploadInFlight,
  requestDriveToken,
  uploadBackup,
} from './lib/drive'
import { routeFromHash, ROUTES, type RouteKey } from './lib/routes'
import { useTheme } from './lib/useTheme'
import { Dashboard } from './pages/Dashboard'
import { Transactions } from './pages/Transactions'
import { Budgets } from './pages/Budgets'
import { Reports } from './pages/Reports'
import { Categories } from './pages/Categories'
import { Settings } from './pages/Settings'

function useHashRoute(): RouteKey {
  const [route, setRoute] = useState<RouteKey>(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/dashboard')
    }
    return routeFromHash(window.location.hash)
  })

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return route
}

function useDriveAutoBackup() {
  const { data, hydrated, markBackup, setDriveNeedsReconnect } = useStore()
  const { toast } = useUI()
  const attemptedThisSession = useRef(false)
  const dataRef = useRef(data)
  dataRef.current = data

  const runCheck = useCallback(async () => {
    if (!hydrated || !isDriveConfigured()) return
    const current = dataRef.current
    const mode = current.settings.driveAutoBackup ?? 'off'
    if (mode === 'off') return
    if (!hasDriveToken() && !getRememberedDriveEmail()) return
    if (!isBackupDue(current.backup.lastDriveAt, mode)) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    if (isDriveUploadInFlight() || attemptedThisSession.current) return

    attemptedThisSession.current = true
    try {
      await requestDriveToken({ silent: true })
      const payload = serializeBackup(buildBackup(dataRef.current))
      const bytes = new Blob([payload]).size
      const uploaded = await uploadBackup(payload, backupFileName(), {
        allowInteractiveRefresh: false,
      })
      markBackup('drive', uploaded.size || bytes)
      setDriveNeedsReconnect(false)
      toast('Drive backup saved.', 'info')
    } catch {
      setDriveNeedsReconnect(true)
    }
  }, [hydrated, markBackup, setDriveNeedsReconnect, toast])

  useEffect(() => {
    void runCheck()
  }, [runCheck])

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runCheck()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [runCheck])
}

function AppShell() {
  const route = useHashRoute()
  useTheme()
  useDriveAutoBackup()

  useEffect(() => {
    window.scrollTo(0, 0)
    const meta = ROUTES.find((item) => item.key === route)
    document.title = `${meta?.label ?? 'Dashboard'} · PaisaLeaf`
  }, [route])

  let page
  switch (route) {
    case 'transactions':
      page = <Transactions />
      break
    case 'budgets':
      page = <Budgets />
      break
    case 'reports':
      page = <Reports />
      break
    case 'categories':
      page = <Categories />
      break
    case 'settings':
      page = <Settings />
      break
    default:
      page = <Dashboard />
  }

  return (
    <>
      <Layout route={route}>{page}</Layout>
      <PWAStatus />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <UIProvider>
        <AppShell />
      </UIProvider>
    </StoreProvider>
  )
}
