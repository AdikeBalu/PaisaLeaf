export interface IosInstallContext {
  userAgent: string
  platform: string
  maxTouchPoints: number
  /** Legacy `navigator.standalone` flag, present on iOS Safari. */
  standalone?: boolean
  /** `matchMedia('(display-mode: standalone)')`. */
  displayModeStandalone: boolean
  /** Whether the user already dismissed the hint. */
  dismissed: boolean
}

/** iPadOS 13+ reports a desktop Mac user agent, so touch points matter too. */
export function isIosDevice(
  context: Pick<IosInstallContext, 'userAgent' | 'platform' | 'maxTouchPoints'>,
): boolean {
  if (/iPad|iPhone|iPod/i.test(context.userAgent)) return true
  return context.platform === 'MacIntel' && context.maxTouchPoints > 1
}

/**
 * iOS browsers never fire `beforeinstallprompt`, so the only honest install
 * guidance is the Share sheet. Hide it when the app is already standalone.
 */
export function shouldShowIosInstallHint(context: IosInstallContext): boolean {
  if (context.dismissed) return false
  if (!isIosDevice(context)) return false
  return !(context.standalone === true || context.displayModeStandalone)
}
