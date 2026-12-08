# Google Drive Backup — Setup Guide and Implementation Plan

**Status:** Planned, not implemented. The Google Drive code was removed from the
build on 2026-12-02 so the shipped app is local-backup only. This document is the
complete plan for adding a WhatsApp-style Drive backup later.

**Last updated:** 2026-12-02

Related: [specs.md](specs.md) · [design.md](design.md) ·
[implementation-progress.md](implementation-progress.md) · [lessons.md](lessons.md)

---

## 1. Why this design

WhatsApp's Android backup works because WhatsApp ships its own Google OAuth
client ID. The user never opens Google Cloud Console; they tap **Back up to
Google Drive**, choose an account, and the app writes a file to a private app
folder. PaisaLeaf should work the same way.

The first Drive attempt asked each user to paste an OAuth client ID. That is a
developer task, not a user task, and it was removed. The rule for the rebuild:

> A common user must never see the words "OAuth client ID" or "Google Cloud
> project". One PaisaLeaf client ID is baked into the build by the app owner. Every
> other user only sees Connect, Back up, Restore, and Disconnect.

## 2. Locked product decisions

| Decision | Choice |
| --- | --- |
| Client ID model | One PaisaLeaf-owned client ID baked in at build time. No per-user setup, no advanced client-ID field, no "bring your own project" path. |
| Primary device | Mobile first: iPhone, Android phone, and tablet, used as an installed PWA. Desktop is secondary. |
| Backup cadence | Manual, daily, or weekly. The user chooses. Default is manual. |
| Google account identity | Show the connected Google email so the account row feels like WhatsApp. Requires the non-sensitive `email` scope. |
| Existing Google Cloud project | None yet. The app owner creates one once using §5. |
| Accounts model | None. This is a backup destination, not a login or a second ledger. No schema version bump is required. |
| Scope | `https://www.googleapis.com/auth/drive.file` plus `openid email` only. Never request full Drive access. |
| Network behaviour | Zero Drive requests until the user connects, backs up, restores, or has explicitly enabled automatic backups. |

Google classifies `drive.file` as a **non-sensitive** scope, so a published app
using only it plus basic profile scopes goes through streamlined verification,
not restricted-scope security assessment. For personal use the project can stay
in Testing with the owner's account as a test user.

## 3. What the user sees

The Drive card lives in **Settings → Backup & import**, below local backup and
above Data & privacy. It is a card, not a separate screen.

### 3.1 Not connected

```text
Google Drive                              [ Not connected ]
Optional, user-initiated off-device copy

Google Account
Not connected

[ Connect Google Drive ]

Last backup   Never

Automatic backup                    Manual  ›
Restore from Drive                              ›

PaisaLeaf can only see files it creates. Nothing is uploaded until you
tap Back up, and your Google password is never shared with PaisaLeaf.
```

### 3.2 Connected

```text
Google Drive                                 [ Connected ]
Google Account
name@gmail.com

Last backup   2 Dec 2026, 3:36 pm · 4.1 KB

[ Back up now ]   [ Restore from Drive ]
Disconnect

Automatic backup                    Weekly  ›

PaisaLeaf can only see files it creates. Disconnecting revokes the
session on this device.
```

### 3.3 After a reload (token is memory-only)

```text
Google Account
name@gmail.com · Reconnect to back up

[ Connect Google Drive ]
```

The remembered email makes the card feel connected without pretending the
session is still valid. A reconnect is one tap and usually shows no account
chooser because Google still has an active session.

### 3.4 Automatic backup sheet

A small sheet or inline radio group, not a new page:

```text
Automatic backup
( ) Manual only
( ) Daily
(•) Weekly

Automatic backups run when you open PaisaLeaf and a backup is due.
Google may ask you to reconnect if the session has expired.
```

Rules:

- **Manual:** never uploads on its own. Only the button uploads.
- **Daily / Weekly:** on app open (and when the app becomes visible again), if
  the last successful Drive backup is older than the interval, try a silent
  token request (`prompt: 'none'`). If Google returns a token, upload once and
  show a quiet success toast. If not, show an inline "Backup due — tap to
  connect" row. Never open a consent popup automatically.
- The automatic attempt is skipped when offline, when the tab is hidden, or when
  another Drive operation is already running.
- A failed automatic attempt must not nag. Record the attempt time in memory and
  retry at most once per app session.

### 3.5 Restore from Drive

Tapping **Restore from Drive** lists the app's backups newest first:

```text
Restore from Drive
paisaleaf-backup-2026-12-02.json
2 Dec 2026, 3:36 pm · 4.1 KB                  [ Restore ]
paisaleaf-backup-2026-11-25.json
25 Nov 2026, 9:12 am · 4.0 KB                 [ Restore ]
```

Selecting one downloads it and opens the existing `RestoreDialog` with the
existing merge/replace workflow. No new restore logic. Invalid files show the
same inline error and leave data untouched.

### 3.6 Empty and error states

| State | Copy |
| --- | --- |
| No backups yet | "No Drive backups yet. Your first backup will appear here." |
| Offline | "You are offline. Drive backup needs a connection; local backup still works." |
| Popup blocked | "Google sign-in was blocked. Allow pop-ups for this site, then try again." |
| Access denied | "Google access was cancelled. Nothing was uploaded." |
| Expired session | "Google session expired. Reconnect to continue." |
| Revoked/forbidden | "Google no longer allows access to this file. Reconnect, or restore a local backup." |
| Quota | "Google Drive is out of space. Free some space, then try again." |
| Not configured in build | The card is hidden entirely. No dead button. |

## 4. Architecture

```text
BackupPanel (Settings)
  ├─ DriveCard
  │    ├─ connect / disconnect
  │    ├─ back up now
  │    ├─ automatic cadence
  │    └─ restore list -> RestoreDialog
  └─ local backup / import (unchanged)

src/lib/drive.ts
  ├─ configuration (baked-in client ID)
  ├─ Google Identity Services token client
  ├─ account email
  ├─ folder lookup / creation
  ├─ upload / list / download
  ├─ error mapping
  └─ schedule helpers (due? next attempt?)

src/store/StoreProvider.tsx
  └─ markBackup('drive'), auto-backup preference

src/lib/backup.ts
  └─ buildBackup / parseBackupText (reused, unchanged)
```

There is still no server, no database, and no account model.

## 5. One-time setup by the app owner

This is done once, by whoever publishes PaisaLeaf. It is not shown to users.

### 5.1 Create the Google Cloud project

1. Open <https://console.cloud.google.com/>.
2. Create a project named **PaisaLeaf** (any project name works).
3. Select the project.

### 5.2 Enable the Google Drive API

1. Go to **APIs & Services → Library**.
2. Search for **Google Drive API**.
3. Open it and click **Enable**.

### 5.3 Configure the OAuth consent screen

The console now groups this under **Google Auth Platform**.

1. Open **Google Auth Platform → Get started**.
2. App name: **PaisaLeaf**. User support email: your email.
3. Audience: **External** (choose Internal only if every user is in one Google
   Workspace organisation).
4. Contact email: your email. Accept the policy.
5. Open **Audience** and add your own Google account under **Test users** while
   the app is in Testing.

For personal use, Testing is enough: only added test users can connect, and
Google may show an "unverified app" warning that the test user can dismiss.
For distribution to other people, publish the app (see §5.6).

### 5.4 Create the web client

1. Open **Google Auth Platform → Clients → Create client**.
2. Application type: **Web application**.
3. Name: **PaisaLeaf Web**.
4. Under **Authorised JavaScript origins**, add every origin that will run the
   app. Scheme, host, and port must match exactly:
   - Production: `https://paisaleaf.example.com` (your real HTTPS domain)
   - Local development: `http://localhost:5173`
   - Local preview: `http://localhost:4173`
   - Windows launcher: `http://localhost:5178`
5. If a redirect-based fallback is implemented (§8.5), also add the redirect
   URI, for example `https://paisaleaf.example.com/`.
6. Click **Create** and copy the **client ID**. It ends with
   `.apps.googleusercontent.com`.

There is no client secret. A browser-only app must not ship one.

### 5.5 Bake the client ID into the build

Create `.env.local` (never committed):

```bash
VITE_GOOGLE_CLIENT_ID=123456789012-abc123def.apps.googleusercontent.com
```

Or set the same variable in the hosting provider's build environment. Rebuild
and deploy. `VITE_*` values are embedded in the client bundle, which is safe
here because a client ID is public; a client secret would not be.

The card is rendered only when this value is present. Without it, no Drive UI
and no network code path exists.

### 5.6 Publishing and verification

- **Personal use:** keep the consent screen in Testing and add each device's
  Google account as a test user. No verification needed. Test-user access is
  limited to 100 accounts.
- **Public use:** click **Publish app**. Because the requested scopes are
  non-sensitive, Google's review is streamlined. Complete the branding fields
  (app name, logo, homepage, privacy policy, terms) before publishing. A public
  app needs a real privacy policy that names Google Drive and the `drive.file`
  scope.
- If the console labels any requested scope as sensitive in the future, either
  keep the app private or submit the verification Google asks for.

### 5.7 Origins and mobile testing limits

- Google accepts `http://localhost` and HTTPS origins. It rejects raw LAN IPs
  such as `http://192.168.1.20:5178`.
- To test on a phone against a dev machine, use an HTTPS tunnel (Cloudflare
  Tunnel, ngrok, or similar) and add that HTTPS origin to the client. A LAN IP
  will fail with `origin_mismatch`.
- For real mobile use, deploy the PWA to HTTPS, install it to the home screen,
  and add that exact HTTPS origin to the client.
- Changing the domain means editing the authorised origins in Google Cloud.
  The baked-in client ID itself does not change.

## 6. Implementation plan

### Phase 1 — Configuration and connection (`src/lib/drive.ts`)

- Read `VITE_GOOGLE_CLIENT_ID`, trim it, and treat an empty value as
  "Drive not built". Export `isDriveConfigured()`.
- Do **not** keep a runtime client-ID setter, localStorage client-ID key, or
  advanced setup form. That was the removed design.
- Load `https://accounts.google.com/gsi/client` lazily, only on the first user
  action. Cache the script promise and reset it on load failure.
- Create a token client with:
  - scope: `openid email https://www.googleapis.com/auth/drive.file`
  - `prompt: ''` for a normal connect
  - `prompt: 'none'` for silent automatic attempts
  - `prompt: 'consent'` only when a forced re-consent is genuinely required
- Keep the access token in memory only. Never write it to localStorage,
  IndexedDB, or a backup.
- After a token is obtained, fetch the account identity from
  `https://openidconnect.googleapis.com/v1/userinfo` and keep the email in
  memory. Store the remembered email in
  `localStorage['paisaleaf:drive:account']` so the disconnected state can show
  "name@gmail.com · Reconnect".
- `disconnectDrive()` clears the memory token and remembered email, then
  best-effort revokes the token at `https://oauth2.googleapis.com/revoke`.
  A failed revoke must not block the UI.

### Phase 2 — Drive data operations (`src/lib/drive.ts`)

Reuse the previously verified shape, but simplify it for a baked-in client:

- `ensureBackupFolder()`: find or create a folder named **PaisaLeaf backups**.
- `uploadBackup(json, filename)`: multipart upload with metadata
  `{ name, parents: [folderId], mimeType: 'application/json' }`.
- `listBackups()`: list JSON files in that folder, newest first, up to 25.
- `downloadBackup(fileId)`: `alt=media`, reject files over 25 MB before parsing.
- `driveFetch()`: attach the bearer token; on `401`, clear the cache, try a
  silent token, then a forced consent, and retry once. A second `401` raises a
  typed auth error.
- Map Google's error payloads to the copy in §3.6. Do not leak raw JSON to the
  user.

Retention: keep the newest 10 backups by default. Deleting older app-created
files is allowed by `drive.file`; make it best-effort and never delete the file
that was just uploaded. If retention is not wanted, skip deletion entirely.

### Phase 3 — Data model and store (`src/types.ts`, `src/lib/validation.ts`, `src/store/StoreProvider.tsx`)

Additive only. No version bump.

```ts
interface BackupMeta {
  lastLocalAt?: string
  lastRestoreAt?: string
  lastLocalBytes?: number
  lastDriveAt?: string          // restored for Drive
  lastDriveBytes?: number
}

interface AppSettings {
  // existing fields...
  driveAutoBackup?: 'off' | 'daily' | 'weekly'   // default 'off'
}
```

- `normalizeAppData()` must default missing values to `'off'` / `undefined`.
- Old backups without these fields keep loading.
- `markBackup('drive', bytes)` records `lastDriveAt` and `lastDriveBytes`.
- The Google email and token stay outside `AppData` and outside backups.
- Add a `setDriveAutoBackup(mode)` store mutation.

### Phase 4 — WhatsApp-style card (`src/components/BackupPanel.tsx`, `src/styles.css`)

Replace the old client-ID card with the states in §3:

- Header badge: **Not connected** / **Connected**.
- Account row with email or "Not connected".
- Primary **Connect Google Drive** or **Back up now**.
- Secondary **Restore from Drive**; ghost **Disconnect**.
- Last backup line with timestamp and size.
- Automatic backup row that opens a small radio sheet.
- Inline errors using the existing `field-error` / `import-alert` patterns.
- Restore list rows reuse the existing card/row styling.
- Mobile: full-width primary action, stacked rows, 44 px touch targets,
  safe-area padding. Desktop: the same card, actions inline.

Reuse `Modal`, `ConfirmDialog`, `EmptyState`, and `RestoreDialog`; do not build a
parallel modal or restore flow.

### Phase 5 — Automatic backups (`src/lib/drive.ts` + store + card)

- `isBackupDue(lastAt, mode)` returns false for `'off'`, compares against 24 h or
  7 days, and tolerates a missing/invalid timestamp.
- Run the check once after hydration, and on `visibilitychange` when the app
  becomes visible. Do not poll or run a timer.
- If due and online, call `requestDriveToken({ silent: true })`. On success,
  upload and update `lastDriveAt`. On failure, show the reconnect row; do not
  retry until the next open.
- If the user has never connected, automatic backup stays dormant. Never show a
  Google popup on first load.
- Add a guard so two uploads cannot run at once.

### Phase 6 — Documentation and verification

- Add this plan's implemented details to `specs.md`, `design.md`,
  `implementation-progress.md`, `lessons.md`, and `agents.md`.
- Add `.env.example` with `VITE_GOOGLE_CLIENT_ID=` and a comment that the value
  is public.
- Run `npx tsc --noEmit` and `npm run build`.
- Browser-test with a stubbed `window.google.accounts.oauth2` and a mocked
  `fetch`, then repeat on a real phone with a real client ID.

## 7. Privacy and security rules

1. **Least privilege.** Only `drive.file` and `openid email`. The app must never
   request `drive`, `drive.readonly`, or `drive.metadata`.
2. **No secret in the bundle.** Client ID only. A client secret would be public
   in a client-only app and must not be used.
3. **Token in memory.** The access token lives in a module variable and is lost
   on reload. That is deliberate.
4. **Email is not financial data.** The remembered email lives in localStorage
   for the account row and is not included in backups.
5. **No silent first run.** A Google popup only appears after a user action.
   Automatic backups use silent tokens and degrade to a reminder.
6. **Validate before writing.** Drive files go through `parseBackupText()` and
   the existing merge/replace confirmation. A malformed file never touches the
   ledger.
7. **Size cap.** Refuse files over 25 MB, matching local restore.
8. **Honest states.** If the build has no client ID, the card is absent. Never
   show a fake "Connected" state or seed sample Drive files.
9. **Offline first.** Local backup, export, import, and restore must keep working
   with no network and no Drive configuration.
10. **Revoke on disconnect.** Best-effort token revocation; the local session is
    cleared even if the network call fails.

## 8. Technical notes and risks

### 8.1 Token lifetime

Google Identity Services returns short-lived access tokens (about one hour) and
does not give the app a refresh token. That is why automatic backup runs when
the app is opened, not in the background, and why the card shows "Reconnect"
after a reload.

### 8.2 `prompt: 'none'`

A silent request succeeds only when the user already granted access and Google
still has an active session. It can fail for a signed-out user, a revoked grant,
or a browser that blocks the request. Treat failure as normal: show the
reconnect row, do not throw a scary error.

### 8.3 Folder and scope behaviour

With `drive.file`, the app can see only files it created (or files the user
explicitly opened with it). The "PaisaLeaf backups" folder is therefore app-owned
and invisible to the rest of Drive. A user cannot drop an arbitrary file into
that folder and expect PaisaLeaf to list it.

### 8.4 iOS and installed PWA

This is the main mobile risk. On iOS, an installed home-screen web app may open
the Google consent flow in a separate browser context, and the popup callback
may not return to the app. Before shipping:

- Test Connect, Back up, and Restore on iOS Safari and on an installed PWA.
- Test Android Chrome and an installed Android PWA.
- If the popup callback fails in standalone mode, add the authorization-code +
  PKCE redirect fallback (§8.5) or instruct the user to connect in Safari before
  installing. Do not ship a Connect button that dead-ends on the primary device.

### 8.5 Redirect fallback (only if needed)

If popups are unreliable in standalone mode, implement the OAuth authorization
code flow with PKCE:

- Generate a code verifier/challenge per attempt, store the verifier in
  `sessionStorage`, redirect to Google, and handle the callback on the app
  origin.
- Exchange the code for an access token at
  `https://oauth2.googleapis.com/token` with `client_id` and `code_verifier`
  (no secret).
- Keep the token in memory, then return to the same card state.
- Add the exact redirect URI to the Google client.

This is a fallback, not the default. It adds a full-page navigation and more
state handling, so only build it if real-device testing proves it is necessary.

### 8.6 PWA caching

The GIS script is external and must not be precached. Offline, a Drive action
fails with the offline message; the app shell and local backup still work.

### 8.7 Verification of the client ID

- The client ID is public and safe to commit to a hosting config, but keep it in
  environment variables so dev and production can use different clients.
- Authorised origins are exact. `http://localhost:5178` and
  `https://paisaleaf.example.com` are different entries.
- A wrong origin produces `origin_mismatch`; map it to a clear message that
  names the current origin.

## 9. Verification checklist

Run these before calling the feature complete.

### Build gates

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `npm run build` exits 0 and the service worker still precaches the shell.
- [ ] No Drive request occurs on first load with no user action.

### Stubbed browser tests

- [ ] Inject `window.google.accounts.oauth2.initTokenClient`; Connect stores the
  email and shows Connected.
- [ ] Back up uploads a valid PaisaLeaf envelope and records `lastDriveAt`.
- [ ] The uploaded file restores through `RestoreDialog`; merge skips
  duplicates; replace requires confirmation.
- [ ] List shows newest first with date and size; empty list shows the empty
  copy.
- [ ] Invalid Drive JSON shows an inline error and leaves the ledger unchanged.
- [ ] `401` triggers one silent refresh and one retry; a second `401` shows the
  reconnect message.
- [ ] `403` shows the revoked-access message.
- [ ] Popup blocked, access denied, offline, and quota errors show the mapped
  copy.
- [ ] Disconnect revokes and clears the session; the remembered email remains.
- [ ] Manual mode never uploads on its own.
- [ ] Daily/weekly mode uploads only when due, only after a silent token, and
  never opens a popup automatically.

### Real-device tests

- [ ] iPhone Safari: connect, back up, restore, disconnect.
- [ ] iPhone installed PWA: same flow; record whether the popup returns.
- [ ] Android Chrome and installed PWA: same flow.
- [ ] Tablet: card layout and touch targets.
- [ ] Signed-out Google session: reconnect copy, no crash.
- [ ] Revoked access from the Google account page: clear error, local data
  intact.
- [ ] Large backup near the 25 MB cap: refused cleanly.

## 10. Definition of done

- A new user with no Google Cloud knowledge sees only Connect, Back up, Restore,
  and Disconnect.
- The app owner follows §5 once and ships a build with a working client ID.
- No client-ID field, no Google Cloud instructions, and no "advanced" path is
  visible in the app.
- Manual, daily, and weekly backup modes work, with manual as the default.
- The connected Google email is shown, and the token is memory-only.
- Restore reuses the existing preview and merge/replace safeguards.
- All local backup, export, import, and offline behaviour is unchanged.
- Documentation and the tracker are updated; any unverified area is named
  honestly.

## 11. Current state and next action

- 2026-12-02: Drive card, `src/lib/drive.ts`, Drive CSS, `.env.example`, and the
  `lastDriveAt` writer were removed. The app is local-backup only.
- Next action: create the Google Cloud project and client ID (§5), then implement
  Phases 1–6. Do not reintroduce a per-user client-ID field.
