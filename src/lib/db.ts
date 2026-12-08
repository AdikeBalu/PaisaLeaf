import type { AppData } from '../types'

/**
 * IndexedDB is the primary store; localStorage remains a synchronous mirror so
 * the app can paint before the database opens and still works if IDB is blocked
 * (private browsing, hardened browsers). Nothing here ever deletes the
 * localStorage copy of financial data.
 */

const DB_NAME = 'paisaleaf'
const LEGACY_DB_NAME = 'artha'
const DB_VERSION = 1
const STORE = 'kv'
const DATA_KEY = 'ledger'
const BACKUPS_KEY = 'auto-backups'
export const MAX_AUTO_BACKUPS = 3

export interface AutoBackupEntry {
  id: string
  createdAt: string
  bytes: number
  txCount: number
  payload: string
}

export interface StoredLedger {
  savedAt: number
  schemaVersion: number
  data: AppData
}

function canUseIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null
  } catch {
    return false
  }
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (!canUseIndexedDb()) return Promise.resolve(null)
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve) => {
    let settled = false
    const finish = (db: IDBDatabase | null) => {
      if (settled) return
      settled = true
      resolve(db)
    }

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      }
      request.onsuccess = () => finish(request.result)
      request.onerror = () => finish(null)
      request.onblocked = () => finish(null)
      // A stuck open request must not block startup forever.
      window.setTimeout(() => finish(null), 2500)
    } catch {
      finish(null)
    }
  })

  return dbPromise
}

async function readFromDbKey<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, 'readonly')
      const request = transaction.objectStore(STORE).get(key)
      request.onsuccess = () => resolve((request.result as T | undefined) ?? null)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function openLegacyDbIfExists(): Promise<IDBDatabase | null> {
  if (!canUseIndexedDb()) return null
  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases()
      if (!dbs.some((entry) => entry.name === LEGACY_DB_NAME)) return null
    } else if (!window.localStorage.getItem('artha:data:v1')) {
      return null
    }
  } catch {
    return null
  }

  return new Promise((resolve) => {
    let settled = false
    const finish = (db: IDBDatabase | null) => {
      if (settled) return
      settled = true
      resolve(db)
    }
    try {
      const request = indexedDB.open(LEGACY_DB_NAME, DB_VERSION)
      request.onsuccess = () => finish(request.result)
      request.onerror = () => finish(null)
      request.onblocked = () => finish(null)
      window.setTimeout(() => finish(null), 1500)
    } catch {
      finish(null)
    }
  })
}

export async function readStoredLedger(): Promise<StoredLedger | null> {
  const db = await openDb()
  if (db) {
    const value = await readFromDbKey<StoredLedger>(db, DATA_KEY)
    if (value && typeof value === 'object' && value.data) return value
  }
  const legacyDb = await openLegacyDbIfExists()
  if (!legacyDb) return null
  try {
    const legacyValue = await readFromDbKey<StoredLedger>(legacyDb, DATA_KEY)
    return legacyValue && typeof legacyValue === 'object' && legacyValue.data ? legacyValue : null
  } finally {
    legacyDb.close()
  }
}

export async function writeStoredLedger(data: AppData): Promise<boolean> {
  const db = await openDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, 'readwrite')
      const record: StoredLedger = {
        savedAt: Date.now(),
        schemaVersion: data.version,
        data,
      }
      transaction.objectStore(STORE).put(record, DATA_KEY)
      transaction.oncomplete = () => resolve(true)
      transaction.onerror = () => resolve(false)
      transaction.onabort = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function readAutoBackups(): Promise<AutoBackupEntry[]> {
  const db = await openDb()
  if (db) {
    const value = await readFromDbKey<AutoBackupEntry[]>(db, BACKUPS_KEY)
    if (Array.isArray(value) && value.length > 0) return value.slice(0, MAX_AUTO_BACKUPS)
  }
  const legacyDb = await openLegacyDbIfExists()
  if (!legacyDb) return []
  try {
    const legacyValue = await readFromDbKey<AutoBackupEntry[]>(legacyDb, BACKUPS_KEY)
    return Array.isArray(legacyValue) ? legacyValue.slice(0, MAX_AUTO_BACKUPS) : []
  } finally {
    legacyDb.close()
  }
}

export async function saveAutoBackupSnapshot(entry: AutoBackupEntry): Promise<AutoBackupEntry[]> {
  const existing = await readAutoBackups()
  const next = [entry, ...existing.filter((item) => item.id !== entry.id)].slice(0, MAX_AUTO_BACKUPS)
  const db = await openDb()
  if (!db) return next
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, 'readwrite')
      transaction.objectStore(STORE).put(next, BACKUPS_KEY)
      transaction.oncomplete = () => resolve(next)
      transaction.onerror = () => resolve(next)
      transaction.onabort = () => resolve(next)
    } catch {
      resolve(next)
    }
  })
}

export const LEDGER_DB = { name: DB_NAME, store: STORE, key: DATA_KEY }
