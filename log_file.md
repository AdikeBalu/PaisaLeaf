# PaisaLeaf — Change & Deployment Log

**Git repository:** https://github.com/AdikeBalu/PaisaLeaf.git (`main`)  
**Live Vercel app:** https://paisa-leaf.vercel.app/

Log every code, asset, or configuration change here so it is easy to track what changed since the last Git push / Vercel deployment.

---

## Pending Git Push / Vercel Deployment

*(None — all current changes committed, pushed to `origin/main`, and deployed to Vercel on 2026-12-13.)*

---

## Deployed / Pushed History

### 2026-12-13 — Electron Windows installer, legal/verification pages, and docs sync

- **Pushed to:** `origin/main`
- **Deployed to:** https://paisa-leaf.vercel.app/
- **Files added/changed:**
  - `electron/main.cjs`, `electron/preload.cjs` (Electron main/preload with single-instance lock, `BrowserWindow`, and Google Drive loopback + PKCE OAuth with `safeStorage` refresh token persistence)
  - `src/lib/drive.ts` (uses `window.paisaleafDesktop` in Electron, GIS on web)
  - `package.json`, `package-lock.json` (`electron` & `electron-builder` devDependencies, `main`, `build:electron`, `dist:win`, and Windows NSIS configuration)
  - `src/components/PWAStatus.tsx` (skip service worker registration and PWA install/offline banners inside Electron)
  - `public/privacy.html`, `public/terms.html`, `public/google36f0c3b9b25b253c.html` (static Privacy Policy, Terms of Service, and Google site verification pages)
  - `public/landing.html`, `src/components/Layout.tsx`, `src/styles.css`, `index.html` (Privacy Policy & Terms of Service footer links and `<noscript>` summary)
  - `vite.config.ts` (exclude `/privacy.html`, `/terms.html`, `/landing.html` from Workbox `navigateFallback`)
  - `.gitignore`, `.vercelignore` (ignore `release/`, `electron/oauth.config.json`, `Notes.txt`, `*.zip`, and local-only docs/scripts)
  - `README.md`, `log_file.md`, `AGENTS.md`, `docs/implementation-progress.md`, `docs/lessons.md` (updated documentation)

### 2026-12-10 (`b82edf9`) — WhatsApp-style Google Drive backup, 5D logo, Apple-minimal design & landing page

- **Pushed to:** `origin/main` (`0ac9017..b82edf9`)
- **Deployed to:** https://paisa-leaf.vercel.app/
- **Summary:**
  - Added `src/components/DriveCard.tsx`, `src/lib/drive.ts`, `.env.example`, and `lastDriveAt`/`lastDriveBytes`/`driveAutoBackup` store fields.
  - Added `5D · Monoline Ribbon` logo, `Plus Jakarta Sans` typography, Apple-minimal transitions, `public/landing.html`, and `README.md`.

### 2026-12-08 (`0ac9017`) — Dashboard quick-add, Net this month hero, duplicate draft, search/settings/date-picker updates

- **Pushed to:** `origin/main` (`7f25b96..0ac9017`)
- **Deployed to:** https://paisa-leaf.vercel.app/
- **Summary:**
  - Refocused Dashboard hero card to **Net this month** (with **All-time net** and **Savings rate** in footer) and renamed `"Where it came from"` to `"Where it came"`.
  - Added desktop-only (`>= 1024px`) `src/components/QuickAddTransaction.tsx` beside **Recent transactions**, ordered desktop sections below `.stat-grid`, and kept tablet/mobile (`<= 1023px`) unchanged.
  - Updated **Duplicate** in `src/components/TransactionEditor.tsx` to open an unsaved **New transaction** draft.
  - Removed **Pages** from AppSearch (`src/components/Layout.tsx`).
  - Updated Settings → Backup & Restore (`src/components/BackupPanel.tsx`, `src/store/StoreProvider.tsx`, `src/components/ProfilePanel.tsx`): centered **Daily | Weekly**, added **Backup Now** (matched size with **Download**), removed the visible last-3 snapshot list, and removed icons from **Download** and Profile **Save**.
  - Styled `<input type="date">` `::-webkit-calendar-picker-indicator` per theme (`src/styles.css`) and widened `#qa-date`.
