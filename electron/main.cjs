const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron')
const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const path = require('path')

const APP_ID = 'com.paisaleaf.app'
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const DRIVE_SCOPES = 'openid email https://www.googleapis.com/auth/drive.file'
const OAUTH_TIMEOUT_MS = 5 * 60 * 1000

let mainWindow = null

function getOAuthConfig() {
  const configPath = path.join(__dirname, 'oauth.config.json')
  let fileConfig = {}
  if (fs.existsSync(configPath)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    } catch {
      fileConfig = {}
    }
  }
  const clientId = String(
    fileConfig.clientId ?? process.env.GOOGLE_DESKTOP_CLIENT_ID ?? '',
  ).trim()
  const clientSecret = String(
    fileConfig.clientSecret ?? process.env.GOOGLE_DESKTOP_CLIENT_SECRET ?? '',
  ).trim()
  return { clientId, clientSecret }
}

function getSessionFilePath() {
  return path.join(app.getPath('userData'), 'drive-session.bin')
}

function readStoredRefreshToken() {
  try {
    const filePath = getSessionFilePath()
    if (!fs.existsSync(filePath)) return null
    const raw = fs.readFileSync(filePath)
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(raw).trim() || null
    }
    return raw.toString('utf8').trim() || null
  } catch {
    return null
  }
}

function writeStoredRefreshToken(refreshToken) {
  try {
    const filePath = getSessionFilePath()
    if (!refreshToken) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      return
    }
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(refreshToken)
      : Buffer.from(refreshToken, 'utf8')
    fs.writeFileSync(filePath, data)
  } catch {
    // Ignore persistence errors; memory token still works for this session.
  }
}

function base64Url(buffer) {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function makeDesktopError(code, message) {
  return new Error(`PAISALEAF_DRIVE:${code}:${message}`)
}

function decodeIdTokenEmail(idToken) {
  if (typeof idToken !== 'string') return null
  const parts = idToken.split('.')
  if (parts.length < 2) return null
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return typeof payload.email === 'string' && payload.email.trim()
      ? payload.email.trim()
      : null
  } catch {
    return null
  }
}

async function exchangeToken(params) {
  let response
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params).toString(),
    })
  } catch {
    throw makeDesktopError('network', 'Could not reach Google. Check your connection and try again.')
  }

  let data = {}
  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok || !data.access_token) {
    const errCode = String(data.error ?? '').toLowerCase()
    if (errCode === 'invalid_grant' || errCode === 'invalid_token') {
      writeStoredRefreshToken(null)
      throw makeDesktopError('session_expired', 'Google session expired. Reconnect to continue.')
    }
    if (errCode === 'access_denied') {
      throw makeDesktopError('access_denied', 'Google access was cancelled. Nothing was uploaded.')
    }
    throw makeDesktopError(
      'unknown',
      data.error_description || 'Google sign-in could not be completed. Please try again.',
    )
  }

  if (typeof data.refresh_token === 'string' && data.refresh_token.trim()) {
    writeStoredRefreshToken(data.refresh_token.trim())
  }

  return {
    accessToken: data.access_token,
    expiresIn: typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600,
    email: decodeIdTokenEmail(data.id_token),
  }
}

function renderCallbackHtml(ok, message) {
  const title = ok ? 'Connected to PaisaLeaf' : 'Sign-in not completed'
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f5f6f1; color: #16241c; display: grid; place-items: center; min-height: 100vh; margin: 0; }
    .card { background: #fff; border: 1px solid #d9dfd7; border-radius: 16px; padding: 28px 32px; max-width: 420px; text-align: center; box-shadow: 0 10px 30px rgba(18,59,43,0.08); }
    h1 { font-size: 20px; margin: 0 0 8px; color: ${ok ? '#123b2b' : '#9b2c2c'}; }
    p { font-size: 14px; line-height: 1.5; margin: 0; color: #4c5b52; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
</body>
</html>`
}

async function runLoopbackOAuth(config, options) {
  const codeVerifier = base64Url(crypto.randomBytes(32))
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier).digest())
  const expectedState = base64Url(crypto.randomBytes(16))

  const authCode = await new Promise((resolve, reject) => {
    let settled = false
    let timeoutId = null

    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
        if (reqUrl.pathname !== '/oauth2callback') {
          res.writeHead(404)
          res.end('Not found')
          return
        }

        const error = reqUrl.searchParams.get('error')
        const state = reqUrl.searchParams.get('state')
        const code = reqUrl.searchParams.get('code')

        if (state !== expectedState) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(renderCallbackHtml(false, 'Security state mismatch. Please try again from PaisaLeaf.'))
          finish(() => reject(makeDesktopError('unknown', 'Google sign-in state mismatch. Please try again.')))
          return
        }

        if (error || !code) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(renderCallbackHtml(false, 'Google access was cancelled. You can close this tab and return to PaisaLeaf.'))
          finish(() => reject(makeDesktopError('access_denied', 'Google access was cancelled. Nothing was uploaded.')))
          return
        }

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(renderCallbackHtml(true, 'You can close this tab and return to PaisaLeaf.'))
        finish(() => resolve({ code, redirectUri }))
      } catch {
        res.writeHead(500)
        res.end('Error')
        finish(() => reject(makeDesktopError('unknown', 'Google sign-in could not be completed.')))
      }
    })

    let redirectUri = ''
    const finish = (fn) => {
      if (settled) return
      settled = true
      if (timeoutId) clearTimeout(timeoutId)
      server.close()
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore()
        mainWindow.focus()
      }
      fn()
    }

    server.on('error', () => {
      finish(() => reject(makeDesktopError('network', 'Could not start local sign-in listener.')))
    })

    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      redirectUri = `http://127.0.0.1:${port}/oauth2callback`

      const authUrl = new URL(GOOGLE_AUTH_URL)
      authUrl.searchParams.set('client_id', config.clientId)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('scope', DRIVE_SCOPES)
      authUrl.searchParams.set('code_challenge', codeChallenge)
      authUrl.searchParams.set('code_challenge_method', 'S256')
      authUrl.searchParams.set('state', expectedState)
      authUrl.searchParams.set('access_type', 'offline')
      if (options?.selectAccount) {
        authUrl.searchParams.set('prompt', 'select_account')
      } else if (options?.forceConsent) {
        authUrl.searchParams.set('prompt', 'consent')
      }

      timeoutId = setTimeout(() => {
        finish(() => reject(makeDesktopError('access_denied', 'Google sign-in timed out. Please try again.')))
      }, OAUTH_TIMEOUT_MS)

      shell.openExternal(authUrl.toString()).catch(() => {
        finish(() => reject(makeDesktopError('unknown', 'Could not open your browser for Google sign-in.')))
      })
    })
  })

  const tokenParams = {
    client_id: config.clientId,
    code: authCode.code,
    code_verifier: codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: authCode.redirectUri,
  }
  if (config.clientSecret) {
    tokenParams.client_secret = config.clientSecret
  }
  return exchangeToken(tokenParams)
}

function registerDriveIpcHandlers() {
  ipcMain.on('drive:is-configured', (event) => {
    const { clientId } = getOAuthConfig()
    event.returnValue = clientId.length > 0
  })

  ipcMain.handle('drive:request-token', async (_event, options = {}) => {
    const config = getOAuthConfig()
    if (!config.clientId) {
      throw makeDesktopError('not_configured', 'Google Drive backup is not configured in this build.')
    }

    if (!options.selectAccount && !options.forceConsent) {
      const refreshToken = readStoredRefreshToken()
      if (refreshToken) {
        try {
          const params = {
            client_id: config.clientId,
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
          }
          if (config.clientSecret) {
            params.client_secret = config.clientSecret
          }
          return await exchangeToken(params)
        } catch (err) {
          if (options.silent) throw err
        }
      } else if (options.silent) {
        throw makeDesktopError('session_expired', 'Google session expired. Reconnect to continue.')
      }
    }

    return runLoopbackOAuth(config, options)
  })

  ipcMain.handle('drive:disconnect', async () => {
    const refreshToken = readStoredRefreshToken()
    writeStoredRefreshToken(null)
    if (refreshToken) {
      try {
        await fetch(`${GOOGLE_REVOKE_URL}?token=${encodeURIComponent(refreshToken)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        })
      } catch {
        // Best-effort revocation; local session is already cleared.
      }
    }
  })
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 380,
    minHeight: 620,
    title: 'PaisaLeaf',
    backgroundColor: '#F5F6F1',
    icon: path.join(__dirname, '..', 'public', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:')) {
      event.preventDefault()
      if (url.startsWith('https:') || url.startsWith('http:')) {
        shell.openExternal(url)
      }
    }
  })

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId(APP_ID)
    }
    registerDriveIpcHandlers()
    createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
