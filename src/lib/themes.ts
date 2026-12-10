import type { ThemeMode } from '../types'

export interface ThemeMeta {
  key: ThemeMode
  label: string
  description: string
  dark: boolean
  themeColor: string
}

export const THEMES: ThemeMeta[] = [
  {
    key: 'light',
    label: 'Light',
    description: 'Soft beige and sage teal',
    dark: false,
    themeColor: '#F4EEE1',
  },
  {
    key: 'dark',
    label: 'Dark',
    description: 'Obsidian dark and emerald',
    dark: true,
    themeColor: '#0B0B0D',
  },
]

export function themeMeta(theme: ThemeMode): ThemeMeta {
  return THEMES.find((item) => item.key === theme) ?? THEMES[0]
}
