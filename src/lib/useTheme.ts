import { useEffect } from 'react'
import type { ThemeMode } from '../types'
import { useStore } from '../store/StoreProvider'
import { themeMeta } from './themes'

export function useTheme() {
  const { data, setTheme } = useStore()
  const theme = data.settings.theme
  const meta = themeMeta(theme)
  const resolved: 'light' | 'dark' = meta.dark ? 'dark' : 'light'

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = resolved
    const metaTag = document.querySelector('meta[name="theme-color"]')
    metaTag?.setAttribute('content', meta.themeColor)
  }, [theme, resolved, meta.themeColor])

  return { theme, resolved, isDark: meta.dark, setTheme }
}

export function themeLabel(theme: ThemeMode): string {
  return themeMeta(theme).label
}
