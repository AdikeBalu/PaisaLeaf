import { MAX_BACKUP_BYTES } from './backup'

export type DriveAutoBackupMode = 'off' | 'daily' | 'weekly'

export interface DriveBackupFile {
  id: string
  name: string
  modifiedTime: string
  size: number
}

export type DriveErrorCode =
  | 'not_configured'
  | 'offline'
  | 'popup_blocked'
  | 'access_denied'
  | 'session_expired'
  | 'revoked'
  | 'quota'
  | 'origin_mismatch'
  | 'file_too_large'
  | 'network'
  | 'unknown'

export class DriveError extends Error {
  readonly code: DriveErrorCode

  constructor(code: DriveErrorCode, message: string) {
    super(message)
    this.name = 'DriveError'
    this.code = code
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'

const DRIVE_SCOPES = 'openid email https://www.googleapis.com/auth/drive.file'
const BACKUP_FOLDER_NAME = 'PaisaLeaf backups'
const REMEMBERED_EMAIL_KEY = 'paisaleaf:drive:account'
const MAX_LIST_RESULTS = 25

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

// In-memory only session state. Intentionally cleared on page reload.
let accessToken: string | null = null
let tokenExpiresAt = 0
let sessionEmail: string | null = null
let cachedFolderId: string | null = null
let gisLoadPromise: Promise<void> | null = null
let uploadInFlight = false

interface GisTokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

interface GisErrorResponse {
  type?: string
  message?: string
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: '' | 'none' | 'consent' | 'select_account'
    hint?: string
  }) => void
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string
    scope: string
    prompt?: '' | 'none' | 'consent' | 'select_account'
    callback: (response: GisTokenResponse) => void
    error_callback?: (error: GisErrorResponse) => void
  }) => GisTokenClient
}

interface DesktopDriveTokenResult {
  accessToken: string
  expiresIn: number
  email?: string | null
}

interface PaisaLeafDesktopBridge {
  isDriveConfigured: () => boolean
  requestDriveToken: (options?: {
    silent?: boolean
    forceConsent?: boolean
    selectAccount?: boolean
  }) => Promise<DesktopDriveTokenResult>
  disconnectDrive: () => Promise<void>
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2
      }
    }
    paisaleafDesktop?: PaisaLeafDesktopBridge
  }
}

function getDesktopBridge(): PaisaLeafDesktopBridge | null {
  if (typeof window === 'undefined') return null
  return window.paisaleafDesktop ?? null
}

function mapDesktopError(err: unknown): DriveError {
  const raw = err instanceof Error ? err.message : ''
  const marker = 'PAISALEAF_DRIVE:'
  const idx = raw.indexOf(marker)
  if (idx !== -1) {
    const rest = raw.slice(idx + marker.length)
    const sep = rest.indexOf(':')
    const code = (sep === -1 ? rest : rest.slice(0, sep)) as DriveErrorCode
    const msg = sep === -1 ? 'Google sign-in could not be completed.' : rest.slice(sep + 1)
    return new DriveError(code || 'unknown', msg)
  }
  return new DriveError('unknown', 'Google sign-in could not be completed. Please try again.')
}

function getClientId(): string {
  const raw = import.meta.env.VITE_GOOGLE_CLIENT_ID
  return typeof raw === 'string' ? raw.trim() : ''
}

export function isDriveConfigured(): boolean {
  const desktop = getDesktopBridge()
  if (desktop) return desktop.isDriveConfigured()
  return getClientId().length > 0
}

export function getRememberedDriveEmail(): string | null {
  try {
    const value = window.localStorage.getItem(REMEMBERED_EMAIL_KEY)
    return value && value.trim() ? value.trim() : null
  } catch {
    return null
  }
}

function setRememberedDriveEmail(email: string | null): void {
  try {
    if (email) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email)
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function hasDriveToken(): boolean {
  return Boolean(accessToken && Date.now() < tokenExpiresAt)
}

export function getDriveSessionEmail(): string | null {
  return sessionEmail ?? getRememberedDriveEmail()
}

export function isDriveUploadInFlight(): boolean {
  return uploadInFlight
}

function clearMemorySession(): void {
  accessToken = null
  tokenExpiresAt = 0
  sessionEmail = null
  cachedFolderId = null
}

function ensureOnline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new DriveError(
      'offline',
      'You are offline. Drive backup needs a connection; local backup still works.',
    )
  }
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve()
  }
  if (gisLoadPromise) return gisLoadPromise

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null
          reject(
            new DriveError(
              'network',
              'Could not load Google sign-in. Check your connection and try again.',
            ),
          )
        },
        { once: true },
      )
      return
    }

    const script = document.createElement('script')
    script.src = GIS_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve()
      } else {
        gisLoadPromise = null
        reject(
          new DriveError(
            'network',
            'Google sign-in did not initialise. Try again in a moment.',
          ),
        )
      }
    }
    script.onerror = () => {
      gisLoadPromise = null
      reject(
        new DriveError(
          'network',
          'Could not load Google sign-in. Check your connection and try again.',
        ),
      )
    }
    document.head.appendChild(script)
  })

  return gisLoadPromise
}

function mapGisError(error: string, description?: string): DriveError {
  const normalized = `${error} ${description ?? ''}`.toLowerCase()
  if (normalized.includes('origin_mismatch')) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin'
    return new DriveError(
      'origin_mismatch',
      `Google sign-in is not authorised for ${origin}. Add it to the authorised JavaScript origins in Google Cloud.`,
    )
  }
  if (normalized.includes('popup_failed_to_open') || normalized.includes('popup_blocked')) {
    return new DriveError(
      'popup_blocked',
      'Google sign-in was blocked. Allow pop-ups for this site, then try again.',
    )
  }
  if (
    normalized.includes('access_denied') ||
    normalized.includes('popup_closed') ||
    normalized.includes('user_cancel')
  ) {
    return new DriveError('access_denied', 'Google access was cancelled. Nothing was uploaded.')
  }
  if (
    normalized.includes('interaction_required') ||
    normalized.includes('login_required') ||
    normalized.includes('consent_required')
  ) {
    return new DriveError('session_expired', 'Google session expired. Reconnect to continue.')
  }
  return new DriveError('unknown', 'Google sign-in could not be completed. Please try again.')
}

async function fetchUserEmail(token: string): Promise<string | null> {
  try {
    const response = await fetch(USERINFO_URL, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) return null
    const data = (await response.json()) as { email?: unknown }
    return typeof data.email === 'string' && data.email.trim() ? data.email.trim() : null
  } catch {
    return null
  }
}

export async function requestDriveToken(options?: {
  silent?: boolean
  forceConsent?: boolean
  selectAccount?: boolean
}): Promise<string> {
  const desktop = getDesktopBridge()
  if (desktop) {
    ensureOnline()
    if (!options?.forceConsent && !options?.selectAccount && hasDriveToken() && accessToken) {
      return accessToken
    }
    let result: DesktopDriveTokenResult
    try {
      result = await desktop.requestDriveToken(options)
    } catch (err) {
      throw mapDesktopError(err)
    }
    const expiresIn =
      typeof result.expiresIn === 'number' && result.expiresIn > 0 ? result.expiresIn : 3600
    accessToken = result.accessToken
    tokenExpiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000
    if (result.email) {
      sessionEmail = result.email
      setRememberedDriveEmail(result.email)
    } else if (!sessionEmail || options?.selectAccount) {
      const email = await fetchUserEmail(result.accessToken)
      if (email) {
        sessionEmail = email
        setRememberedDriveEmail(email)
      }
    }
    return result.accessToken
  }

  const clientId = getClientId()
  if (!clientId) {
    throw new DriveError('not_configured', 'Google Drive backup is not configured in this build.')
  }
  ensureOnline()

  if (!options?.forceConsent && !options?.selectAccount && hasDriveToken() && accessToken) {
    return accessToken
  }

  await loadGisScript()
  const oauth2 = window.google?.accounts?.oauth2
  if (!oauth2?.initTokenClient) {
    throw new DriveError('network', 'Google sign-in is unavailable right now.')
  }

  const prompt: '' | 'none' | 'consent' | 'select_account' = options?.silent
    ? 'none'
    : options?.selectAccount
      ? 'select_account'
      : options?.forceConsent
        ? 'consent'
        : ''

  const token = await new Promise<string>((resolve, reject) => {
    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      fn()
    }

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPES,
      prompt,
      callback: (response) => {
        if (response.error || !response.access_token) {
          finish(() =>
            reject(mapGisError(response.error ?? 'unknown', response.error_description)),
          )
          return
        }
        const expiresIn =
          typeof response.expires_in === 'number' && response.expires_in > 0
            ? response.expires_in
            : 3600
        accessToken = response.access_token
        tokenExpiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000
        finish(() => resolve(response.access_token!))
      },
      error_callback: (err) => {
        const type = err?.type ?? 'unknown'
        finish(() => reject(mapGisError(type, err?.message)))
      },
    })

    const remembered = getRememberedDriveEmail()
    client.requestAccessToken({
      prompt,
      ...(remembered && prompt === 'none' ? { hint: remembered } : {}),
    })
  })

  if (!sessionEmail || options?.selectAccount) {
    const email = await fetchUserEmail(token)
    if (email) {
      sessionEmail = email
      setRememberedDriveEmail(email)
    }
  }

  return token
}

export async function connectDrive(options?: {
  selectAccount?: boolean
}): Promise<{ email: string | null }> {
  const token = await requestDriveToken({
    silent: false,
    selectAccount: options?.selectAccount,
  })
  if (!sessionEmail || options?.selectAccount) {
    const email = await fetchUserEmail(token)
    if (email) {
      sessionEmail = email
      setRememberedDriveEmail(email)
    }
  }
  return { email: getDriveSessionEmail() }
}

export async function disconnectDrive(): Promise<void> {
  const tokenToRevoke = accessToken
  clearMemorySession()
  setRememberedDriveEmail(null)

  const desktop = getDesktopBridge()
  if (desktop) {
    await desktop.disconnectDrive().catch(() => {})
  }

  if (!tokenToRevoke) return
  try {
    await fetch(REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: tokenToRevoke }).toString(),
    })
  } catch {
    // Best-effort revoke: local session is already cleared.
  }
}

async function parseGoogleErrorReason(response: Response): Promise<{ reason: string; message: string }> {
  try {
    const body = (await response.json()) as {
      error?: {
        message?: string
        errors?: Array<{ reason?: string }>
      }
    }
    const reason = body.error?.errors?.[0]?.reason ?? ''
    const message = body.error?.message ?? ''
    return { reason, message }
  } catch {
    return { reason: '', message: '' }
  }
}

async function mapHttpError(response: Response): Promise<DriveError> {
  const { reason, message } = await parseGoogleErrorReason(response)
  const combined = `${reason} ${message}`.toLowerCase()

  if (response.status === 401) {
    return new DriveError('session_expired', 'Google session expired. Reconnect to continue.')
  }
  if (
    response.status === 507 ||
    combined.includes('storagequotaexceeded') ||
    combined.includes('quotaexceeded')
  ) {
    return new DriveError(
      'quota',
      'Google Drive is out of space. Free some space, then try again.',
    )
  }
  if (response.status === 403) {
    return new DriveError(
      'revoked',
      'Google no longer allows access to this file. Reconnect, or restore a local backup.',
    )
  }
  return new DriveError('unknown', 'Could not reach Google Drive. Please try again.')
}

async function driveFetch(
  url: string,
  init: RequestInit = {},
  options?: { allowInteractiveRefresh?: boolean },
): Promise<Response> {
  ensureOnline()
  const interactive = options?.allowInteractiveRefresh ?? true

  let token = accessToken
  if (!token || !hasDriveToken()) {
    token = await requestDriveToken({ silent: !interactive })
  }

  const doRequest = (bearer: string) => {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${bearer}`)
    return fetch(url, { ...init, headers })
  }

  let response: Response
  try {
    response = await doRequest(token)
  } catch {
    ensureOnline()
    throw new DriveError('network', 'Could not reach Google Drive. Check your connection.')
  }

  if (response.status !== 401) {
    if (!response.ok) {
      throw await mapHttpError(response)
    }
    return response
  }

  // 401: clear cached token, try silent refresh, then forced consent if interactive.
  accessToken = null
  tokenExpiresAt = 0

  let refreshedToken: string | null = null
  try {
    refreshedToken = await requestDriveToken({ silent: true })
  } catch {
    if (interactive) {
      refreshedToken = await requestDriveToken({ forceConsent: true })
    }
  }

  if (!refreshedToken) {
    throw new DriveError('session_expired', 'Google session expired. Reconnect to continue.')
  }

  let retryResponse: Response
  try {
    retryResponse = await doRequest(refreshedToken)
  } catch {
    ensureOnline()
    throw new DriveError('network', 'Could not reach Google Drive. Check your connection.')
  }

  if (!retryResponse.ok) {
    throw await mapHttpError(retryResponse)
  }

  return retryResponse
}

async function findBackupFolder(allowInteractiveRefresh = true): Promise<string | null> {
  if (cachedFolderId) return cachedFolderId

  const q = `name = '${BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name)',
    pageSize: '1',
    spaces: 'drive',
  })

  const response = await driveFetch(`${DRIVE_FILES_URL}?${params.toString()}`, {}, { allowInteractiveRefresh })
  const data = (await response.json()) as { files?: Array<{ id?: string }> }
  const id = data.files?.[0]?.id
  if (id) {
    cachedFolderId = id
    return id
  }
  return null
}

export async function ensureBackupFolder(allowInteractiveRefresh = true): Promise<string> {
  const existing = await findBackupFolder(allowInteractiveRefresh)
  if (existing) return existing

  const response = await driveFetch(
    `${DRIVE_FILES_URL}?fields=id`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: BACKUP_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
    { allowInteractiveRefresh },
  )

  const created = (await response.json()) as { id?: string }
  if (!created.id) {
    throw new DriveError('unknown', 'Could not create the PaisaLeaf backups folder in Drive.')
  }
  cachedFolderId = created.id
  return created.id
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  jsonContent: string,
  boundary: string,
): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonContent,
    `--${boundary}--`,
  ].join('\r\n')
}

export async function listBackups(allowInteractiveRefresh = true): Promise<DriveBackupFile[]> {
  const folderId = await findBackupFolder(allowInteractiveRefresh)
  if (!folderId) return []

  const q = `'${folderId}' in parents and trashed = false and mimeType = 'application/json'`
  const params = new URLSearchParams({
    q,
    orderBy: 'modifiedTime desc',
    pageSize: String(MAX_LIST_RESULTS),
    fields: 'files(id,name,modifiedTime,size)',
    spaces: 'drive',
  })

  const response = await driveFetch(`${DRIVE_FILES_URL}?${params.toString()}`, {}, { allowInteractiveRefresh })
  const data = (await response.json()) as {
    files?: Array<{ id?: string; name?: string; modifiedTime?: string; size?: string | number }>
  }

  return (data.files ?? [])
    .filter((file): file is { id: string; name: string; modifiedTime?: string; size?: string | number } =>
      Boolean(file.id && file.name),
    )
    .map((file) => ({
      id: file.id,
      name: file.name,
      modifiedTime: file.modifiedTime ?? '',
      size: typeof file.size === 'number' ? file.size : Number(file.size ?? 0) || 0,
    }))
}

async function pruneOldBackups(justUploadedId: string): Promise<void> {
  try {
    const files = await listBackups(false)
    const toDelete = files.filter((file) => file.id !== justUploadedId)
    for (const file of toDelete) {
      await driveFetch(
        `${DRIVE_FILES_URL}/${encodeURIComponent(file.id)}`,
        { method: 'DELETE' },
        { allowInteractiveRefresh: false },
      )
    }
  } catch {
    // Retention cleanup is best-effort and must never fail an upload.
  }
}

export async function uploadBackup(
  json: string,
  filename: string,
  options?: { allowInteractiveRefresh?: boolean },
): Promise<DriveBackupFile> {
  if (uploadInFlight) {
    throw new DriveError('unknown', 'A Drive backup is already in progress.')
  }
  uploadInFlight = true
  try {
    const interactive = options?.allowInteractiveRefresh ?? true
    const folderId = await ensureBackupFolder(interactive)
    const boundary = `paisaleaf_${Date.now().toString(36)}`
    const body = buildMultipartBody(
      {
        name: filename,
        parents: [folderId],
        mimeType: 'application/json',
      },
      json,
      boundary,
    )

    const response = await driveFetch(
      `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name,modifiedTime,size`,
      {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
      { allowInteractiveRefresh: interactive },
    )

    const created = (await response.json()) as {
      id?: string
      name?: string
      modifiedTime?: string
      size?: string | number
    }
    if (!created.id) {
      throw new DriveError('unknown', 'Google Drive did not confirm the uploaded backup.')
    }

    const uploaded: DriveBackupFile = {
      id: created.id,
      name: created.name ?? filename,
      modifiedTime: created.modifiedTime ?? new Date().toISOString(),
      size:
        typeof created.size === 'number'
          ? created.size
          : Number(created.size ?? 0) || new Blob([json]).size,
    }

    await pruneOldBackups(uploaded.id)
    return uploaded
  } finally {
    uploadInFlight = false
  }
}

export async function downloadBackup(fileId: string): Promise<string> {
  const response = await driveFetch(
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
    {},
    { allowInteractiveRefresh: true },
  )

  const contentLength = response.headers.get('content-length')
  if (contentLength && Number(contentLength) > MAX_BACKUP_BYTES) {
    throw new DriveError(
      'file_too_large',
      'That file is larger than 25 MB. It does not look like a PaisaLeaf backup.',
    )
  }

  const text = await response.text()
  if (new Blob([text]).size > MAX_BACKUP_BYTES) {
    throw new DriveError(
      'file_too_large',
      'That file is larger than 25 MB. It does not look like a PaisaLeaf backup.',
    )
  }
  return text
}

export function isBackupDue(
  lastAt: string | undefined,
  mode: DriveAutoBackupMode | undefined,
): boolean {
  if (!mode || mode === 'off') return false
  if (!lastAt) return true
  const lastMs = Date.parse(lastAt)
  if (!Number.isFinite(lastMs)) return true
  const intervalMs = mode === 'daily' ? DAY_MS : WEEK_MS
  return Date.now() - lastMs >= intervalMs
}
