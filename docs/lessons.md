# Lessons and Technical Discoveries

**Last updated:** 2026-12-04

Related: [agents.md](../agents.md) · [specs.md](specs.md) ·
[design.md](design.md) · [implementation-progress.md](implementation-progress.md)

This file is the project's persistent problem-solving log. Append new entries
when a real issue is resolved. Keep each entry concise and searchable.

> **Historical note:** This project folder contains no Git repository, issue
> tracker, or prior changelog. No verified bug history was available when this
> documentation baseline was created on 2026-12-01. The entries below are
> therefore **verified behaviors and pitfalls found by reading the source**, not
> invented incident reports. When a real bug is fixed, add an entry using the
> same format and include the date.

## Entry format

**Problem:** What happened, or what risk was verified?

**Root cause:** Why does it happen?

**Solution:** How it was fixed or how the current code handles it.

**Lesson:** What should future agents remember?

---

## 1. Persistence moved from localStorage-only to IndexedDB + mirror

**Problem:** PLAN-2 says financial records should live in IndexedDB, so an agent
could assume the app already uses IndexedDB and build backup/PWA work on that
assumption.

**Root cause:** The MVP was implemented with `window.localStorage`. The only
financial store was `artha:data:v1` in `src/lib/storage.ts`.

**Solution:** **Superseded on 2026-12-02.** IndexedDB (`artha` / `kv` /
`ledger`) is now the primary copy and localStorage remains a synchronous mirror
with `artha:data:v1:savedAt` for freshness comparison. The storage keys keep the
`v1` suffix even though the schema is v2.

**Lesson:** When touching persistence, update both copies and keep the `savedAt`
comparison in `src/store/StoreProvider.tsx` intact. Never delete the localStorage
fallback: it is the only path when IndexedDB is unavailable.

## 2. "Erase all data" deliberately preserves the theme

**Problem:** A reset that creates a fresh `AppData` object would normally reset
the user's appearance preference, which feels broken.

**Root cause:** `resetAll()` in `src/store/StoreProvider.tsx` creates
`createEmptyData()` and then copies `prev.settings.theme` back into it.

**Solution:** Theme is preserved on erase; transactions, budgets, and custom
categories/payment methods are discarded, and categories/payment methods return
to defaults. Sample data is not regenerated. Schema v2 also preserves the
profile identity (name, avatar, preferences) while clearing records.

**Lesson:** If `AppSettings` or `UserProfile` gains fields, decide explicitly
which ones survive "Erase all data". Preserve appearance/preferences unless the
user asks for a full factory reset.

## 3. Load normalization is lenient by design; imports are strict

**Problem:** A corrupt or hand-edited localStorage payload can load with invalid
transactions, categories, or budgets without an error.

**Root cause:** The MVP `normalize()` checked only top-level collections. It was
extended in schema v2 to `normalizeAppData()` in `src/lib/validation.ts`, which
repairs nested records field by field, but it still repairs rather than rejects.

**Solution:** Loading is intentionally lenient so existing data keeps working.
Backup restore and spreadsheet import use separate strict validation in
`src/lib/backup.ts` / `src/lib/import.ts`, which report structural errors and
row-level warnings before writing.

**Lesson:** Do not reuse `normalizeAppData()` as an import validator. Keep the
lenient repair path for boot and the strict path for user-supplied files.

## 4. Sample data is protected by a flag, not an ID pattern

**Problem:** Sample transactions use IDs like `sample-2026-06-3`, which invites
`id.startsWith('sample-')` filtering. That is fragile and can delete user data
if an ID ever collides.

**Root cause:** The domain model uses an optional `sample?: boolean` on
transactions and budgets. `clearSampleData()` filters by that flag.

**Solution:** Keep the `sample` flag authoritative. Editing a sample transaction
sets `sample: false`; clearing sample removes only flagged transactions and
flagged budgets.

**Lesson:** Never infer sample status from names or IDs. Preserve the flag in
imports, backups, and migrations.

## 5. Category and payment-method deletion has guards and cascades

**Problem:** Deleting a category or payment method that is in use could orphan
transactions or leave invalid budget keys.

**Root cause:** The store enforces business rules in `deleteCategory()` and
`deletePaymentMethod()`.

**Solution:**
- At least one category per type and one payment method must remain.
- Category deletion moves transactions to a fallback (`Personal`/`Miscellaneous`
  for expenses, `Other income`/`Other` for income, otherwise the first
  remaining category) and removes that category's budgets from every month.
- Payment-method deletion moves transactions to `Cash`, otherwise the first
  remaining method.

**Lesson:** Preserve these guards when adding bulk delete, import, or restore.
A restore that removes referenced categories/payment methods must remap records,
not leave dangling IDs.

## 6. Dates are local calendar strings

**Problem:** Using `new Date('2026-06-01')` treats the value as UTC midnight and
can shift the day in some timezones, causing transactions to land in the wrong
month or day group.

**Root cause:** Transactions store `YYYY-MM-DD` local dates. `src/lib/date.ts`
provides `parseISO()` which constructs a local `Date` from the parts.

**Solution:** All date display and month math should use `parseISO`, `toISO`,
`todayISO`, `monthKeyOf`, and the helpers in `src/lib/date.ts`.

**Lesson:** Never pass a transaction date string directly to the `Date`
constructor. Use the existing helpers, especially in imports and reports.

## 7. Adding a route requires several touchpoints

**Problem:** A new screen can be added to `App.tsx` but remain unreachable from
navigation, or appear in the desktop sidebar but not the mobile "More" sheet.

**Root cause:** Navigation is assembled from three places:
1. `src/lib/routes.ts` (`RouteKey`, `ROUTES`, `isRouteKey`).
2. `src/App.tsx` (page switch).
3. `src/components/Layout.tsx` (sidebar groups, bottom nav, and a hard-coded
   `['budgets', 'categories', 'settings']` list in the mobile More sheet).

**Solution:** Register the route in all relevant places and choose its group
(`money` or `manage`). The mobile More sheet currently does not derive from the
route group automatically.

**Lesson:** Search for the route key after adding it. Verify desktop sidebar,
mobile More sheet, and direct hash navigation.

## 8. Sidebar state is stored outside AppData

**Problem:** Backup/restore or profile work might assume all preferences live in
`AppData.settings`.

**Root cause:** Sidebar collapsed state uses a separate localStorage key,
`artha:sidebar:v1`, read/written directly in `src/components/Layout.tsx`. Only
`settings.theme` is inside `AppData`.

**Solution:** Keep UI-only preferences out of financial backups unless a product
decision says otherwise. The profile and `settings` are now included in backups
by design; sidebar state is still UI-only.

**Lesson:** Audit all `localStorage` keys before defining a backup schema. There
are now three: `artha:data:v1`, `artha:data:v1:savedAt` (freshness marker), and
`artha:sidebar:v1`. IndexedDB uses `artha` / `kv` / `ledger`.

## 9. The PWA caches the shell, not the ledger

**Problem:** The Settings UI says "Offline-ready", which can be read as full PWA
offline support.

**Root cause:** The MVP had no manifest and no service worker. A `VitePWA`
setup now generates both, but the Workbox precache contains build assets only.

**Solution:** The worker is registered in production builds only and uses
`registerType: 'prompt'`, so an update waits for an in-app Reload action.
Financial data stays in IndexedDB/localStorage and is never placed in the cache.

**Lesson:** Keep application caching separate from financial data. A cold-start
load with networking physically disabled was still not tested in this
environment, so do not claim it without repeating that test on real hardware.

## 10. Storage write failures are silent

**Problem:** When localStorage is unavailable or over quota, the app continues
for the session but the user is not told that changes will not persist.

**Root cause:** `saveData()` catches and ignores exceptions in
`src/lib/storage.ts`. This is deliberate so private mode or quota errors do not
crash the UI.

**Solution:** Current behavior fails silently.

**Lesson:** If reliable persistence becomes a requirement, add a non-blocking
warning path (for example, a toast or status indicator) without making the app
unusable. Do not remove the try/catch.

## 11. React StrictMode runs effects twice in development

**Problem:** Duplicate-looking writes or notifications can appear during
development.

**Root cause:** `src/main.tsx` wraps the app in `<StrictMode>`. Effects run
twice on mount in development.

**Solution:** Persistence writes are idempotent (`saveData(data)` with the same
data). Do not move one-time side effects into render.

**Lesson:** Do not "fix" duplicate development effects by removing StrictMode.
Guard genuinely non-idempotent operations (network calls, file downloads,
analytics) explicitly.

## 12. Amounts are parsed leniently and rounded to paise

**Problem:** Amount input accepts pasted text such as `₹1,25,000.50` and must
produce a clean number.

**Root cause:** `parseAmount()` in `src/lib/format.ts` removes currency symbols,
commas, and whitespace, strips remaining non-numeric characters, parses a float,
and rounds to two decimals. Store mutations round again.

**Solution:** Keep using `parseAmount` for user-entered money. Use
`amountInputValue` when populating an input from a number.

**Lesson:** Do not introduce a second amount parser. Be careful with locales
that use a comma as a decimal separator; the current parser treats commas as
thousands separators.

## 13. TypeScript is the only automated gate

**Problem:** Regressions can ship because there are no unit, integration, or
end-to-end tests.

**Root cause:** `package.json` defines only `dev`, `build`, and `preview`. There
is no test runner or lint script.

**Solution:** `npm run build` runs `tsc --noEmit` before Vite. Manual browser
verification is required.

**Lesson:** For any data or calculation change, test the affected flows
manually and document the verification in the implementation log. Consider
adding tests before large refactors or storage migrations.

## 14. Resolved: transaction search input id/name

**Problem:** A browser smoke test on 2026-12-01 produced one non-fatal console
issue: "A form field element should have an id or name attribute" on the
Transactions page.

**Root cause:** The search `<input>` in `src/pages/Transactions.tsx` used a
class, `type="search"`, a placeholder, and `aria-label`, but had no `id` or
`name`.

**Solution:** Fixed on 2026-12-02 by adding
`id="transaction-search"` / `name="transaction-search"`. The `aria-label` and
visible behavior are unchanged.

**Lesson:** Add `id`/`name` to new form controls from the start. Browser form
audits flag label-only search fields even when they are accessible.

## 15. Sample budget flags are cleared by budget edits

**Problem:** After deleting a category or editing a budget, "Clear sample" left
some sample-looking budgets behind.

**Root cause:** `deleteCategory()` rewrites every month's category map, and
budget edits create a new budget object. Both intentionally drop `sample: true`
because the month's budget is no longer untouched sample data.

**Solution:** Accepted semantics: sample status follows the record, not its
origin. `clearSampleData()` only removes budgets that still carry the flag.

**Lesson:** Do not "fix" this by restoring the flag on edit. If sample clearing
must catch edited budgets, that needs an explicit product decision.

## 16. Restore errors can outlive their dialog

**Problem:** Opening an invalid backup showed an error alert, and the alert
stayed visible after starting a CSV import, which made the import look broken.

**Root cause:** `BackupPanel` kept the restore error in state, and the import
flow did not reset it.

**Solution:** Starting an import clears the restore error/selection first. The
import wizard then owns its own inline alert.

**Lesson:** When two file flows share a panel, reset the other flow's error
state when one begins. Prefer scoping errors to the dialog that produced them.

## 17. Recurring detection must not use UTC date parsing

**Problem:** Recurring next dates could be off by a day, especially near month
boundaries.

**Root cause:** An early version used `new Date('YYYY-MM-DD')`, which parses as
UTC midnight, then read local date parts.

**Solution:** Use `parseISO()` from `src/lib/date.ts` for all date arithmetic.
The same rule already applied to transactions and now applies to recurring
detection.

**Lesson:** Audit any new date code for the `new Date(string)` pattern. This is
the same class of bug as lesson 6.

## 18. Import fallback must stay within the matching ledger

**Problem:** An imported expense with an unknown category could be assigned an
income category (or vice versa), producing a transaction that the editor could
not display correctly.

**Root cause:** The fallback picked the first category from a combined list.

**Solution:** `applyImport` now chooses a fallback from the category list that
matches the transaction type, and creates missing categories in that list.

**Lesson:** Category IDs are type-scoped. Any remap (import, merge, restore,
delete) must resolve against `expenseCategories` or `incomeCategories`
according to `tx.type`.

## 19. Service-worker testing requires the production build

**Problem:** The PWA install/update notices never appeared during normal
development, which looked like a missing feature.

**Root cause:** `VitePWA` registration is disabled in dev by design; the worker
and manifest are emitted by `vite build`.

**Solution:** Verify PWA behavior with `npm run build && npm run preview`.
Registration, controller, manifest, and precache were confirmed there. On
2026-12-02 the full update path was also verified: after a rebuild, the waiting
worker produced the in-app "new version is ready" banner, Reload activated the
new bundle, and the ledger stayed at 148 transactions in both IndexedDB and
localStorage.

**Lesson:** Do not debug service workers against the Vite dev server. Build
first, then check the preview origin.

## 20. A cloud backup feature needs a shipped OAuth client, not a setup form

**Problem:** The Drive card asked each user to create a Google Cloud project and
paste an OAuth client ID. A normal user cannot do that. The card was honest but
unusable, and it kept unverified network code in the build.

**Root cause:** Browser-only OAuth needs a client ID that belongs to the app.
Without a shipped ID there is no WhatsApp-style "Connect Google Drive" flow, and
a per-user setup form cannot substitute for one.

**Solution:** On 2026-12-02 the Drive card, `src/lib/drive.ts`, the `.drive-*`
styles, and the client-ID field were removed; local backup is unchanged. The
rebuild plan in [google-drive-setup.md](google-drive-setup.md) bakes one Artha
client ID into the build, adds Connect / Back up / Restore, and uses only the
non-sensitive `drive.file` scope plus basic profile scopes.

**Lesson:** A consumer cloud feature must be one tap for the user. If setup
requires a developer console, either bake the credential into the release or
leave the feature out. Keep the plan, not half-built UI, in the build.

## 21. iOS never fires `beforeinstallprompt`

**Problem:** The install notice never appeared on iPhone/iPad, because Chromium's
install event does not exist in Safari or other iOS browsers.

**Root cause:** `beforeinstallprompt` is a Chromium-only API. WebKit offers
installation only through the Share sheet, and iPadOS 13+ reports a desktop
`MacIntel` user agent.

**Solution:** `src/lib/pwa.ts` detects iOS by user agent or `MacIntel` plus
`maxTouchPoints > 1`, and `PWAStatus` shows a dismissible Share → "Add to Home
Screen" hint. It is hidden when `navigator.standalone` or
`display-mode: standalone` is true. Dismissal lives in
`localStorage['artha:pwa:ios-install-dismissed']`, outside `AppData`.

**Lesson:** Never assume an install prompt exists. Detect the platform, give
manual instructions where the API is missing, and keep the flag out of the
backup so one device's dismissal does not silence another.

## 22. Suggestion logic must be shared, not copied

**Problem:** The budget insight computed its own three-month average. Adding a
"Use suggested limit" button would have created a second calculation that could
drift from the insight amount.

**Root cause:** Duplicated lookback and rounding logic in the insight rule.

**Solution:** `categoryLimitSuggestions()` in `src/lib/insights.ts` owns the
lookback, the two-month minimum, the ₹100 rounding, and the ₹500 floor. The
insight card, the budget editor, and the unbudgeted rows all read from it.

**Lesson:** When a suggestion becomes actionable, extract it first. A number the
user can apply must be the same number the app recommends.

## 23. Weekly buckets must use the financial month, not calendar weeks

**Problem:** A naive "last 7 days" comparison mixes two months and ignores the
user's financial month start.

**Root cause:** Spending rhythm is a property of the selected month, but calendar
weeks straddle month boundaries.

**Solution:** The weekly insight buckets by `daysBetween(financialMonthStart,
tx.date)` divided by 7, counts only complete weeks (and only elapsed weeks in a
partial month), requires at least two complete weeks with spending, and compares
the latest complete week with the one before.

**Lesson:** Any month-scoped comparison must use the same financial-month helpers
as budgets and totals; otherwise the card contradicts the rest of the screen.

## 22. Windows `.bat` `for /f` fails on unescaped pipes/parentheses

**Problem:** Adding a `for /f` PowerShell command with `|` and `)` inside
`start-artha.bat` caused `cmd.exe` to fail with `| was unexpected at this time`
before launching Vite.

**Root cause:** `cmd.exe` parses unescaped `|` and `)` inside `for /f (...)`
as batch command delimiters rather than passing them to the inner command.

**Solution:** Keep `start-artha.bat` simple without nested PowerShell pipelines;
Vite's `--host` flag already prints the live `Network:` IP on startup.

**Lesson:** Avoid complex inline PowerShell pipelines inside `.bat` `for /f`
blocks; let `vite --host` report the active interface IP.

## 23. Modal `[data-autofocus]` auto-opens the keyboard on mobile/tablet

**Problem:** Focusing `[data-autofocus]` inputs inside `Modal.tsx` on open
automatically popped up the virtual keyboard on phones and tablets for every
Edit action.

**Root cause:** Calling `.focus()` on an `<input>` or `<textarea>` after opening
a modal triggers the OS soft keyboard on touch devices.

**Solution:** Check `(pointer: coarse)` or `(max-width: 1023px)` in `Modal.tsx`
and focus the dialog container (`panel.focus({ preventScroll: true })`) instead
of an input field on touch/compact viewports.

**Lesson:** Keep input autofocus desktop-only (`pointer: fine` and `> 1023px`);
focus the modal container on touch devices so accessibility focus trapping
works without popping up the keyboard.

## 24. iOS Safari and `WKWebView` auto-zoom on inputs smaller than `16px`

**Problem:** Tapping `<input>`, `<select>`, or `<textarea>` fields on iPhone
(iOS Safari) automatically zoomed the viewport when `.input` used `14px`.

**Root cause:** WebKit on iOS (`Safari` and `WKWebView`) zooms in whenever a
focused form control has a computed `font-size` below `16px`.

**Solution:** Added `@media (pointer: coarse)` at the end of `src/styles.css`
setting `font-size: 16px` on `input`, `select`, `textarea`, `.input`, and
`.amount-input`, while keeping desktop inputs at `14px`.

**Lesson:** Always enforce `font-size >= 16px` on touch devices (`pointer: coarse`)
for any web or `WKWebView`-wrapped iOS app.
