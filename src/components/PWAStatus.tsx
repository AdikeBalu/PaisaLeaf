import { useEffect, useState } from 'react'
import {
  ArrowsClockwise,
  DownloadSimple,
  ShareNetwork,
  WifiSlash,
  X,
} from '@phosphor-icons/react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { shouldShowIosInstallHint } from '../lib/pwa'

const IOS_HINT_KEY = 'paisaleaf:pwa:ios-install-dismissed'
const LEGACY_IOS_HINT_KEY = 'artha:pwa:ios-install-dismissed'

function readIosHintDismissed(): boolean {
  try {
    return (
      (localStorage.getItem(IOS_HINT_KEY) ?? localStorage.getItem(LEGACY_IOS_HINT_KEY)) === '1'
    )
  } catch {
    return false
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const isDesktopApp =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)))

/**
 * Install, offline and update surfaces. The service worker only precaches the
 * app shell; it never touches localStorage or IndexedDB, so an update can never
 * remove financial records.
 */
export function PWAStatus() {
  const [offline, setOffline] = useState(() =>
    typeof navigator === 'undefined' ? false : !navigator.onLine,
  )
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installDismissed, setInstallDismissed] = useState(false)
  const [readyDismissed, setReadyDismissed] = useState(false)
  const [iosHintDismissed, setIosHintDismissed] = useState(readIosHintDismissed)
  const [iosHintEligible] = useState(() =>
    shouldShowIosInstallHint({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      standalone: (navigator as Navigator & { standalone?: boolean }).standalone,
      displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
      dismissed: false,
    }),
  )

  const dismissIosHint = () => {
    setIosHintDismissed(true)
    try {
      localStorage.setItem(IOS_HINT_KEY, '1')
    } catch {
      /* Storage can be unavailable in private mode; the hint stays dismissed for this session. */
    }
  }

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: !isDesktopApp })

  useEffect(() => {
    const goOnline = () => setOffline(false)
    const goOffline = () => setOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') setInstallEvent(null)
    setInstallDismissed(true)
  }

  if (isDesktopApp) return null

  const showInstall = Boolean(installEvent) && !installDismissed
  const showReady = offlineReady && !readyDismissed
  const showIosHint = iosHintEligible && !iosHintDismissed

  if (!needRefresh && !showReady && !showInstall && !offline && !showIosHint) return null

  return (
    <div className="pwa-notices" role="status" aria-live="polite">
      {offline && (
        <div className="pwa-notice" data-tone="muted">
          <WifiSlash size={16} weight="bold" />
          <span>Offline. PaisaLeaf still works; your data stays on this device.</span>
        </div>
      )}

      {showIosHint && (
        <div className="pwa-notice" data-tone="install">
          <ShareNetwork size={16} weight="bold" />
          <span>Install on iPhone or iPad: tap Share, then “Add to Home Screen”.</span>
          <button
            type="button"
            className="pwa-close"
            onClick={dismissIosHint}
            aria-label="Dismiss iPhone install tip"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      )}

      {needRefresh && (
        <div className="pwa-notice" data-tone="update">
          <ArrowsClockwise size={16} weight="bold" />
          <span>A new version of PaisaLeaf is ready. Reloading will not touch your data.</span>
          <button
            type="button"
            className="btn btn-primary btn-xs"
            onClick={() => {
              void updateServiceWorker(true)
            }}
          >
            Reload
          </button>
          <button
            type="button"
            className="pwa-close"
            onClick={() => setNeedRefresh(false)}
            aria-label="Dismiss update notice"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      )}

      {showReady && (
        <div className="pwa-notice" data-tone="ready">
          <DownloadSimple size={16} weight="bold" />
          <span>PaisaLeaf is ready to open offline.</span>
          <button
            type="button"
            className="pwa-close"
            onClick={() => {
              setOfflineReady(false)
              setReadyDismissed(true)
            }}
            aria-label="Dismiss offline notice"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      )}

      {showInstall && (
        <div className="pwa-notice" data-tone="install">
          <DownloadSimple size={16} weight="bold" />
          <span>Install PaisaLeaf for a full-screen, app-like window.</span>
          <button type="button" className="btn btn-primary btn-xs" onClick={install}>
            Install
          </button>
          <button
            type="button"
            className="pwa-close"
            onClick={() => setInstallDismissed(true)}
            aria-label="Dismiss install notice"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      )}
    </div>
  )
}
