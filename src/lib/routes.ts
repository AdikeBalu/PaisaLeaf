export type RouteKey =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'reports'
  | 'categories'
  | 'settings'

export interface RouteMeta {
  key: RouteKey
  label: string
  icon: string
  group: 'money' | 'manage'
}

export const ROUTES: RouteMeta[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'money' },
  { key: 'transactions', label: 'Transactions', icon: 'transactions', group: 'money' },
  { key: 'reports', label: 'Reports', icon: 'reports', group: 'money' },
  { key: 'budgets', label: 'Budgets', icon: 'budgets', group: 'manage' },
  { key: 'categories', label: 'Categories', icon: 'categories', group: 'manage' },
  { key: 'settings', label: 'Settings', icon: 'settings', group: 'manage' },
]

export function isRouteKey(value: string): value is RouteKey {
  return ROUTES.some((route) => route.key === value)
}

export function routeFromHash(hash: string): RouteKey {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].trim()
  return isRouteKey(clean) ? clean : 'dashboard'
}

export function hashFor(route: RouteKey): string {
  return `#/${route}`
}
