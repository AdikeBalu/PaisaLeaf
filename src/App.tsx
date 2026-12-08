import { useEffect, useState } from 'react'
import { StoreProvider } from './store/StoreProvider'
import { UIProvider } from './store/UIProvider'
import { Layout } from './components/Layout'
import { PWAStatus } from './components/PWAStatus'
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

function AppShell() {
  const route = useHashRoute()
  useTheme()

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
