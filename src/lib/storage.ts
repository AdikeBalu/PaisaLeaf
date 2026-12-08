import type { AppData } from '../types'
import { createInitialData } from './data'
import { normalizeAppData } from './validation'

export const STORAGE_KEY = 'paisaleaf:data:v1'
export const STORAGE_SAVED_AT_KEY = 'paisaleaf:data:v1:savedAt'
const LEGACY_STORAGE_KEY = 'artha:data:v1'
const LEGACY_STORAGE_SAVED_AT_KEY = 'artha:data:v1:savedAt'

/**
 * Loads and deep-normalises the persisted ledger. `paisaleaf:data:v1` is kept
 * as the key even though the schema version is 2: the key is a storage
 * location, not the data version, and falls back to `artha:data:v1` once for
 * pre-rename data.
 */
export function loadData(): AppData {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return createInitialData()
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createInitialData()
    return normalizeAppData(parsed).data
  } catch {
    return createInitialData()
  }
}

export function saveData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    window.localStorage.setItem(STORAGE_SAVED_AT_KEY, String(Date.now()))
  } catch {
    // Storage can be unavailable (private mode, quota). The app still works for this session.
  }
}

export function loadLocalSavedAt(): number | null {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_SAVED_AT_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_SAVED_AT_KEY)
    if (!raw) return null
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

export function storedBytes(data: AppData): number {
  try {
    return new Blob([JSON.stringify(data)]).size
  } catch {
    return 0
  }
}

export function estimateLocalUsage(): { bytes: number; ratio: number } {
  try {
    const bytes = new Blob([window.localStorage.getItem(STORAGE_KEY) ?? '']).size
    // localStorage quota is typically 5 MB per origin.
    return { bytes, ratio: Math.min(bytes / (5 * 1024 * 1024), 1) }
  } catch {
    return { bytes: 0, ratio: 0 }
  }
}
