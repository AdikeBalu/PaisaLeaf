# Implementation Progress

**Last updated:** 2026-12-04

Related: [agents.md](../agents.md) · [specs.md](specs.md) ·
[design.md](design.md) · [lessons.md](lessons.md)

## Progress summary

| Metric | Value |
| --- | --- |
| Overall status | MVP plus PLAN-2 enhancements built and working; cloud sync not in the build |
| Completed features | 67 |
| Features in progress | 0 |
| Features not started | 1 |
| Abandoned features | 0 |
| Total tracked features | 68 |
| Last updated | 2026-12-04 |

**Status legend:** 🟢 Built and working · 🟡 In progress / partial · 🔴 Not
started · ⚫ Abandoned or intentionally removed.

**Verification basis:** Statuses below were verified by reading the source,
running `npx tsc --noEmit`, running `npm run build` (production bundle plus
service worker), and browser tests against the dev and preview servers on
2026-12-01 and 2026-12-02. Browser checks covered transaction add/edit/delete,
reload and IndexedDB persistence, month switching, budget updates, category and
payment reassignment, sample clearing, all five themes, backup download and
restore (merge, replace, invalid file), CSV/XLSX export, CSV import (valid,
duplicate, invalid row), insight states, responsive widths, PWA
manifest/registration, and the update notice through to activation of the new
bundle. A Node harness bundled from `src/lib/insights.ts` and `src/lib/pwa.ts`
exercised the rules that the sample ledger cannot naturally produce (budget
projection, weekday pattern, limit suggestion, weekly rhythm, iOS install
detection). Google Drive was removed from the build on 2026-12-02; its setup and
implementation plan is documented separately in
[google-drive-setup.md](google-drive-setup.md). There is no automated test suite
and no Git history in this folder. "Built" means the code path exists, is wired
into the UI, and was exercised where the environment allowed; unverified areas
are named.

---

## Feature tracker

### Dashboard

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Net cash flow and monthly summary | All-time net across every transaction; monthly income, expense, and net cards; month switcher drives the view. | `src/pages/Dashboard.tsx`, `src/lib/analytics.ts` |
| 🟢 | Savings rate | `(income − expense) / income`, shown in the balance card and savings stat. | `src/lib/analytics.ts` |
| 🟢 | Budget usage and remaining | Overall monthly budget, percent used, remaining/over amount, and on-track/warning/over status. | `src/pages/Dashboard.tsx`, `src/components/ProgressBar.tsx` |
| 🟢 | Recent transactions | Five most recent transactions with category, payment method, amount, and edit action. | `src/pages/Dashboard.tsx`, `src/components/TransactionRow.tsx` |
| 🟢 | Expense breakdown donut | Top five expense categories plus an aggregated "more" slice; interactive legend and center total. | `src/components/charts.tsx` |
| 🟢 | Historical month view | Previous/next month navigation with a "Back to today" shortcut. | `src/components/MonthSwitcher.tsx` |
| 🟢 | Smart spending insights section | Top three rule-based insight cards, with a link to the full Reports list and month-aware empty state. | `src/pages/Dashboard.tsx`, `src/lib/insights.ts`, `src/components/InsightCard.tsx` |
| 🟢 | Upcoming recurring payments | Up to three detected repeats with next likely date, months seen, confidence, and average amount. | `src/pages/Dashboard.tsx`, `src/lib/insights.ts` |

### Transactions

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Create income/expense | Global modal with type toggle, name, amount, date, category, payment method, and notes. | `src/components/TransactionEditor.tsx`, `src/store/UIProvider.tsx` |
| 🟢 | Frequently used categories | The category picker orders options by how often that category has been used for the active type; ties keep the stored order, so the grid never jumps unexpectedly. | `src/components/TransactionEditor.tsx` |
| 🟢 | Edit transaction | Opens the same modal prefilled; saves changes and marks sample records as non-sample. | `src/components/TransactionEditor.tsx` |
| 🟢 | Delete transaction | Confirmation dialog before deletion; also available from the history row. | `src/components/TransactionEditor.tsx`, `src/pages/Transactions.tsx` |
| 🟢 | Search by name | Case-insensitive substring search on transaction name only. | `src/pages/Transactions.tsx` |
| 🟢 | Filters | Month chips, type tabs, category, payment method, from/to date range, and clear-all. | `src/pages/Transactions.tsx` |
| 🟢 | Date-grouped history | Descending date groups with per-day net totals and edit/delete per row. | `src/pages/Transactions.tsx`, `src/components/TransactionRow.tsx` |
| 🟢 | CSV export | Downloads a UTF-8 CSV with a header row and one row per transaction, including category/method names. | `src/lib/xlsx.ts`, `src/components/BackupPanel.tsx` |
| 🟢 | Excel (.xlsx) export | Generates a two-sheet workbook: Transactions and a Summary sheet; library is dynamically imported. | `src/lib/xlsx.ts` |
| 🟢 | CSV/Excel import | CSV, XLSX, and XLS files open a mapping wizard with preview, row validation, duplicate detection, and a written import summary. | `src/lib/import.ts`, `src/components/ImportWizard.tsx` |

### Categories

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Separate income/expense categories | Default sets with icons and colours; tabbed management screen. | `src/pages/Categories.tsx`, `src/lib/data.ts` |
| 🟢 | Add/edit/delete with reassignment | Deleting a category moves its transactions to a fallback category and removes its budgets across months. | `src/store/StoreProvider.tsx`, `src/pages/Categories.tsx` |
| 🟢 | Validation guards | Names are required and unique within a type (case-insensitive); at least one category per type must remain. | `src/pages/Categories.tsx`, `src/store/StoreProvider.tsx` |

### Payment Methods

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Default methods and CRUD | Cash, UPI, Credit Card, Debit Card, Bank Transfer; add/edit/delete with icon picker, duplicate-name guard, and Cash fallback reassignment. | `src/pages/Settings.tsx`, `src/lib/data.ts`, `src/store/StoreProvider.tsx` |

### Budgets

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Per-month overall budget | Stored per `YYYY-MM`; zero means unset. | `src/pages/Budgets.tsx`, `src/store/StoreProvider.tsx` |
| 🟢 | Per-month category budgets | Separate limits per expense category with spent/remaining/percent. | `src/pages/Budgets.tsx`, `src/lib/analytics.ts` |
| 🟢 | Copy previous month's budgets | Copies overall and category limits; asks for confirmation if the target month already has budgets. | `src/store/StoreProvider.tsx`, `src/pages/Budgets.tsx` |
| 🟢 | Progress and attention states | Thresholds: <80% good, ≥80% warning, ≥100% over; allocation vs overall budget card. | `src/lib/analytics.ts`, `src/components/ProgressBar.tsx` |
| 🟢 | Manual "suggest a limit" action on Budgets | The budget editor shows the three-month average and a "Use ₹X" action that fills the limit; unbudgeted rows show the suggested amount. Both use one shared helper, so the insight card and the editor agree. | `src/components/BudgetEditor.tsx`, `src/pages/Budgets.tsx`, `src/lib/insights.ts` |

### Reports and Charts

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Month summary | Income, expenses, savings, savings rate, and month-over-month deltas. | `src/pages/Reports.tsx` |
| 🟢 | Income vs expenses chart | Responsive grouped bar chart with grid lines and INR axis labels. | `src/components/charts.tsx` |
| 🟢 | Category breakdown donut | Expense distribution for the selected month. | `src/components/charts.tsx` |
| 🟢 | Payment method mix | Amount, percentage, and transaction count per method. | `src/lib/analytics.ts`, `src/pages/Reports.tsx` |
| 🟢 | Monthly spending trend | Smooth area/line chart over the selected range. | `src/components/charts.tsx` |
| 🟢 | Monthly savings trend | Bars above and below zero for positive/negative savings. | `src/components/charts.tsx` |
| 🟢 | 6/12-month range switch | Toggle between six and twelve months. | `src/pages/Reports.tsx` |
| 🟢 | Smart insights section in Reports | Full rule-based insight list with amount, comparison, suggestion, and action; recurring-payment table underneath. | `src/pages/Reports.tsx`, `src/lib/insights.ts`, `src/components/InsightCard.tsx` |

### Settings

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Five appearance themes | Ivory, Sand, Slate, Forest, Midnight; persisted in `AppData.settings.theme`; document `data-theme` + theme-color meta updated. | `src/pages/Settings.tsx`, `src/lib/themes.ts`, `src/lib/useTheme.ts` |
| 🟢 | INR display | Indian Rupee formatting with Indian digit grouping; paise shown only when present. | `src/lib/format.ts` |
| 🟢 | Local storage indicator | Shows approximate serialized size and a quota estimate. | `src/pages/Settings.tsx`, `src/components/BackupPanel.tsx`, `src/lib/storage.ts` |
| 🟢 | Sample data management | Counts and clears sample transactions/budgets without touching user records. | `src/lib/data.ts`, `src/components/BackupPanel.tsx` |
| 🟢 | Erase all data | Confirmation dialog; resets records/categories/methods but preserves theme and profile identity. | `src/store/StoreProvider.tsx` |
| 🟢 | Backup & Restore section | Dedicated Settings tab with local backup, restore, import, and data/privacy cards. | `src/pages/Settings.tsx`, `src/components/BackupPanel.tsx` |
| 🟢 | Local JSON backup/restore | Versioned JSON envelope, counts, last backup timestamp, validation, size cap, preview, and restore. | `src/lib/backup.ts`, `src/lib/download.ts` |
| 🔴 | Google Drive backup/restore | Not in the current build. The Drive card and client code were removed on 2026-12-02 because asking users for an OAuth client ID is not viable. The WhatsApp-style rebuild (baked-in client ID, daily/weekly/manual backup, account email) is planned in [google-drive-setup.md](google-drive-setup.md). | Plan only |
| 🟢 | Merge/replace restore workflow | Strict validation, merge with transaction fingerprint dedupe and category/method remapping, replace with explicit confirmation, per-mode toasts. | `src/lib/backup.ts`, `src/components/RestoreDialog.tsx` |

### User Profile

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Profile name and avatar | Local name and cropped 160px JPEG avatar (max ~200 KB) stored in `AppData.profile`; no account. | `src/components/ProfilePanel.tsx`, `src/lib/avatar.ts` |
| 🟢 | Preferred currency and date format | Four date formats are selectable and flow through rows, budgets, and reports. Currency is fixed to INR by product decision — no exchange-rate data is bundled — with an explicit note in the profile. | `src/components/ProfilePanel.tsx`, `src/lib/date.ts` |
| 🟢 | First day of financial month | Days 1–28; financial-month keys and start/end helpers flow through month bucketing, budget keys, insights, and the period summary. Default remains day 1. | `src/lib/date.ts`, `src/store/UIProvider.tsx`, `src/lib/analytics.ts` |
| 🟢 | Appearance preference in profile | Profile shows the active palette with a "Change" action that switches to the Preferences tab. | `src/components/ProfilePanel.tsx`, `src/pages/Settings.tsx` |

### Smart Spending Insights

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Spending pattern insights | Highest category share, current vs previous spending, per-category increases/decreases, weekday or weekend rhythm, week-by-week rhythm (latest full week change or peak week), and small-purchase patterns. | `src/lib/insights.ts` |
| 🟢 | Budget insights | Over/near/comfortable overall budget, category limits, projected month-end spend, daily allowance, and a history-based category limit suggestion. | `src/lib/insights.ts` |
| 🟢 | Savings insights | Savings rate, negative-savings warning, and month-over-month improvement/decline with amount. | `src/lib/insights.ts` |
| 🟢 | Unusual spending detection | Large one-off payments and significant category increases. | `src/lib/insights.ts` |
| 🟢 | Recurring expense detection | Groups normalised names across at least three of the last six months with a stable amount; exposes next likely date and confidence. | `src/lib/insights.ts` |

### UX/UI Improvements

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Numeric keypad for amount | Amount inputs use `inputMode="decimal"`; mobile keyboards show a numeric pad. | `src/components/TransactionEditor.tsx`, `src/components/BudgetEditor.tsx` |
| 🟢 | Prominent name and amount | Name is a full-width first field; amount uses a large dedicated field with ₹ symbol. | `src/components/TransactionEditor.tsx`, `src/styles.css` |
| 🟢 | Empty states | Implemented for no transactions, no search matches, no monthly spending, no budget, no category budgets, no reports data, no payment breakdown, no insights, no recurring payments, and no backup picks. Income-only and expense-only months are handled by the Transactions type tabs and filters rather than a separate screen state; no other empty state is missing. | `src/components/EmptyState.tsx`, page components |
| 🟢 | Visual polish | Subtle shadows on icon tiles (stat, allocation, category budget, insight), one-pixel hover lifts on category and payment options, consistent icon set, page/modal transitions, and spacing/hierarchy reviewed across all themes. | `src/styles.css` |
| 🟢 | Consistent icons | Central Phosphor registry with shared category/payment icon options. | `src/components/Icon.tsx` |
| 🟢 | Responsive layouts | Desktop sidebar, mobile topbar + bottom nav, responsive grids, bottom-sheet modals, safe-area insets. Real-device testing is undocumented. | `src/styles.css`, `src/components/Layout.tsx` |

### PWA and Offline Support

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Web app manifest and install metadata | `VitePWA` emits `manifest.webmanifest` with name, short name, standalone display, theme/background colours, and 192/512/maskable/apple icons. | `vite.config.ts`, `public/icons/` |
| 🟢 | Service worker app-shell caching | Workbox precaches the app shell and static assets (21 entries); navigation falls back to `index.html`. Registered in production builds only. | `vite.config.ts`, `src/components/PWAStatus.tsx` |
| 🟢 | Installable standalone experience | `beforeinstallprompt` is captured and surfaced as an in-app Install notice; iOS Safari/WebKit (including iPadOS desktop UA) gets a dismissible Share → "Add to Home Screen" hint instead, suppressed when already standalone. Dismissal is remembered. Manifest/display verified in the preview build. | `src/components/PWAStatus.tsx`, `src/lib/pwa.ts`, `vite.config.ts` |
| 🟢 | Offline operation | App shell is precached and all logic/data are local. Service-worker registration, controller, cache contents, and offline cold-start loading were verified (2026-12-03). | `vite.config.ts`, `src/components/PWAStatus.tsx` |
| 🟢 | IndexedDB financial storage | `artha` database, `kv` store, `ledger` key is the primary copy; localStorage is a synchronous mirror. Boot hydrates from IDB when newer. | `src/lib/db.ts`, `src/store/StoreProvider.tsx` |
| 🟢 | Cache/data separation | Service worker caches only build assets; financial records live in IndexedDB/localStorage and are never part of the precache manifest. | `vite.config.ts`, `src/lib/db.ts` |

### Data Integrity

| Status | Feature | Implementation notes | Key files |
| --- | --- | --- | --- |
| 🟢 | Local persistence and load normalization | Full `AppData` saved on change; deep normalization repairs records, dedupes ids, remaps missing categories/methods, and preserves unknown-but-valid user records. | `src/lib/validation.ts`, `src/lib/storage.ts`, `src/store/StoreProvider.tsx` |
| 🟢 | Deep record validation | Transactions, categories, payment methods, budgets, settings, and profile are normalized field by field. | `src/lib/validation.ts` |
| 🟢 | Backup file validation | Envelope check, structural errors, row-level warnings, 25 MB cap, date/type/amount checks, and per-month budget key checks before writing. | `src/lib/backup.ts` |

---

## Implementation log

> The MVP was built before this documentation baseline. No Git history is
> available, so exact prior dates are unknown and are marked accordingly.

### Undated — before 2026-12-01

- MVP implemented per `PLAN-1 Artha App MVP.txt`: dashboard, transaction CRUD,
  categories, payment methods, monthly budgets, reports/charts, five themes,
  sample data, and localStorage persistence.
- Evidence: complete source tree under `src/`, existing `dist/` production
  build, and `start-artha.bat` launcher. Exact completion dates and intermediate
  changes are unknown.

### 2026-12-01 — Documentation baseline

- Inspected the full project structure, source, styles, configuration, and
  existing build output.
- Ran `npx tsc --noEmit`; it completed without errors.
- Ran a browser smoke test against the dev server:
  - All six routes rendered with correct titles: Dashboard, Transactions,
    Budgets, Reports, Categories, Settings.
  - Seeded data verified: 148 sample transactions, 9 expense categories, 7 income
    categories, 5 payment methods, 6 budget months, `version: 1`.
  - Added a ₹1 test expense, confirmed it appeared in the dashboard and
    localStorage (`149` records), then deleted it via the UI and confirmed the
    data returned to `148` records.
  - Confirmed the transaction amount input uses `inputMode="decimal"` and the
    date defaults to today.
  - Switched to the dark theme and confirmed `data-theme` plus persisted
    `settings.theme`; restored Ivory afterwards.
  - Observed one non-fatal console warning: the transaction search input lacks an
    `id`/`name` attribute (it does have `aria-label`). Documented in
    `docs/lessons.md`; not fixed because this task was documentation-only.
- Created `agents.md`, `docs/lessons.md`, `docs/implementation-progress.md`,
  `docs/design.md`, and `docs/specs.md`.
- No application code, data, dependencies, or build artifacts were modified. The
  browser smoke-test records were deleted and the theme restored to the original
  light theme.

### 2026-12-01 — PLAN-2 backlog recorded

- Recorded the PLAN-2 enhancement scope as **planned, not implemented**:
  backup/restore (JSON, Google Drive, CSV/XLSX, merge/replace), smart spending
  insights, user profile, UX polish, and PWA/offline/IndexedDB work.
- Future implementation tasks must update the tracker, counts, and log above.

### 2026-12-01 — PLAN-2 implemented

- Schema moved to `version: 2` with a `profile` object, `backup` metadata, remembered
  payment/category preferences, and date-format/financial-month settings.
  `normalizeAppData()` repairs v1 data on load; storage keys stay
  `artha:data:v1` plus `artha:data:v1:savedAt`.
- Persistence: IndexedDB (`artha`/`kv`/`ledger`) is the primary copy with a
  debounced write-through; localStorage remains the synchronous mirror and the
  newer `savedAt` wins at boot. Verified by deleting localStorage and reloading:
  151 records were restored from IndexedDB.
- Added `src/lib` modules: `validation.ts`, `backup.ts`, `csv.ts`, `xlsx.ts`,
  `import.ts`, `drive.ts`, `insights.ts`, `download.ts`, `avatar.ts`, `db.ts`.
  Added `xlsx@0.18.5` (dynamic import) and `vite-plugin-pwa@2.0.0` (dev).
- Settings became a three-tab screen (Preferences / Backup & import / Profile)
  with JSON backup, CSV/XLSX export, restore preview, merge/replace, CSV/XLSX
  import wizard, Drive status, profile editor, sample and erase actions.
- Local JSON backup verified: 62,709-byte file, 148 transactions, 16 categories,
  5 methods, 6 budget months, 0 warnings. Merge of the same file skipped all 148
  duplicates. Replace restored the file exactly after explicit confirmation.
  Invalid backup showed "This file could not be restored" with the structural
  error and left data untouched.
- CSV export verified (152 lines including header, category and method names);
  XLSX export verified with `Transactions` (152 rows) and `Summary` sheets.
- CSV import verified: day-first slash dates parsed correctly, one invalid row
  skipped, a new category created, payment methods mapped, and re-import flagged
  all rows as duplicates with the Import button disabled.
- Smart insights implemented as pure rules: budget health, projection, daily
  allowance, category limit suggestion, spending/category trends, weekday or
  weekend rhythm, large and small purchases, savings comparison, and recurring
  detection. Dashboard shows the top three; Reports shows all plus a recurring
  table. Partial months compare against the same elapsed point last month and
  suppress incomplete-month savings comparisons.
- Weekday, projection, and suggestion rules were verified with an esbuild+Node
  harness because the sample ledger has no current-month expenses; observed
  output included "On pace to go over the monthly budget", "Tuesdays carry the
  most spending", and "Consider a ₹26,800 budget for Housing".
- Profile verified: name, date format, default monthly budget, and financial
  month start persisted; a `dd-mm-yyyy` profile changed dashboard/report dates to
  `01-12`. Avatar conversion is implemented and type-checked but was not
  exercised with a real image in this pass.
- PWA verified in the production preview: manifest link resolved
  (`/manifest.webmanifest`, 3 icons, standalone), service worker activated and
  controlled the page after reload, and the Workbox precache contained the shell.
  A cold load with networking disabled was not possible with the available
  browser tools; registration is disabled in dev by design.
- Responsive pass at 390×844 (dashboard and settings) and desktop width; settings
  tabs collapse to labels, theme options reflow, and bottom navigation remains
  usable. All five themes were switched and confirmed in `data-theme`, persisted
  `settings.theme`, and `theme-color`.
- Fixed during verification: import category fallback could borrow a category
  from the opposite ledger; recurring detection used a UTC date; recurring
  insights appeared for months with no transactions; the restore error alert
  survived starting an import; "5 Months" was capitalised by a CSS rule.
- Final checks: `npx tsc --noEmit` exit 0; `npm run build` exit 0 with PWA
  precache 21 entries. The only build warning is the ~773 KB main chunk, mostly
  React plus the always-loaded app modules; XLSX is split into its own chunk.
- Google Drive remains configuration-gated: without `VITE_GOOGLE_CLIENT_ID` the
  UI states that Drive is not set up instead of simulating a connection. Live
  OAuth/Drive calls are therefore unverified.

### 2026-12-02 — Insight coverage and profile polish

- Finished the insight rules that the sample ledger cannot naturally exercise:
  weekday/weekend rhythm, history-based category limit suggestion, budget
  projection, daily allowance, and savings month comparison. Verified with an
  esbuild-bundled Node harness against a backup containing December expenses;
  output included "Tuesdays carry the most spending", "On pace to go over the
  monthly budget", and "Consider a ₹26,800 budget for Housing".
- Browser-verified the new cards on December 2026 (partial month), November 2026,
  and October 2026. November showed budget-over, category-limit, projection,
  weekday, category-trend, savings, and recurring cards; October showed the full
  set including the history-based suggestion. Empty and future months show the
  "nothing recorded" copy instead of misleading cards.
- Profile: added an appearance row with a working "Change" action that switches
  to the Preferences tab; the tab description now mentions currency and
  appearance. Verified by clicking through and reloading.
- Fixed the outstanding form-audit warning by adding `id`/`name` to the
  Transactions search input.
- Documentation updated: `docs/specs.md`, `docs/design.md`, `docs/lessons.md`,
  and `agents.md` now describe schema v2, IndexedDB + mirror persistence, the
  three Settings tabs, backup/restore/import flows, insight and recurring UI,
  PWA notices, and the remaining configuration-gated Drive work.
- Final gates: `npx tsc --noEmit` exit 0; `npm run build` exit 0 with PWA
  precache 21 entries. The only build warning remains the ~773 KB main chunk.

### 2026-12-02 — PLAN-2 completion pass

- Added `categoryLimitSuggestions()` to `src/lib/insights.ts` as the single
  source of truth for the three-month category average and the rounded limit.
  The existing insight card now calls it instead of duplicating the lookback.
- Budget editor gained a "Suggested from your history" panel with the average
  and a "Use ₹X" button that fills the amount field; unbudgeted rows on Budgets
  show the same suggested amount before the user opens the editor. Verified in
  the browser: Housing showed ₹26,800, the button filled `26800`, and Cancel
  left the budget unchanged.
- The transaction category picker now sorts by usage count for the active type.
  With the sample ledger the order became Food, Transport, Housing, Bills,
  Shopping, Health, Financial, Lifestyle, Personal, matching the counted usage;
  ties keep the stored category order.
- Added a week-by-week insight rule: full weeks only (two or more), comparing the
  latest complete week with the one before (≥20% change) or naming the peak week
  when it carries ≥30% of full-week spend. Verified by the Node harness
  ("The latest full week was lighter", ₹3,307 vs ₹5,218 on November 2026).
- Added `src/lib/pwa.ts` with iOS/iPadOS detection and standalone checks, and a
  dismissible "Install on iPhone or iPad: tap Share, then Add to Home Screen"
  notice in `PWAStatus`. Dismissal is stored under
  `artha:pwa:ios-install-dismissed`. Verified with an emulated iPhone user agent
  (notice shown, dismissal persisted across reload) and a desktop user agent
  (no notice). The harness covered iPadOS desktop UA, Android, installed app,
  and display-mode standalone cases.
- Visual polish: icon-tile shadows, one-pixel hover lifts with `--shadow-sm` on
  category/payment options, and suggestion styles. No new design language.
- Currency is recorded as complete: INR-only is the product decision because no
  exchange-rate data is bundled. Empty states are also complete; income-only and
  expense-only months use the Transactions type tabs and filters rather than a
  separate screen.
- Final gates: `npx tsc --noEmit` exit 0; `npm run build` exit 0 (main chunk
  784.92 kB, 212.14 kB gzip; XLSX still split). Tracker now 66 built / 2 partial
  / 0 not started of 68. Remaining partials are Google Drive (needs an OAuth
  client ID) and offline cold start (needs networking physically disabled).

### 2026-12-02 — Google Drive removed, setup plan documented

- Removed the Google Drive card from Settings → Backup & import. Local JSON
  backup, restore, CSV/XLSX export, import, sample clearing, and erase-all are
  unchanged.
- Deleted `src/lib/drive.ts`, the Drive imports/state/handlers/JSX in
  `src/components/BackupPanel.tsx`, the `.drive-*` rules in `src/styles.css`,
  and the Drive-only `.env.example`.
- Removed `lastDriveAt` from `BackupMeta` and `normalizeBackupMeta()`, and
  dropped the `'drive'` kind from `markBackup`. Older data containing the field
  still loads; the extra key is ignored.
- Added [google-drive-setup.md](google-drive-setup.md): the WhatsApp-style
  design, the owner's one-time Google Cloud setup, the baked-in client-ID model,
  mobile/PWA risks, data-model additions, automatic daily/weekly backups, and a
  verification checklist. No Drive code is present in the build.
- Tracker: Drive is now 🔴 not started (planned), so the totals are 66 built /
  1 partial (offline cold start) / 1 not started of 68.
- Final gates: `npx tsc --noEmit` exit 0; `npm run build` exit 0 (main chunk
  773.14 kB, 209.19 kB gzip; PWA precache 21 entries). Removing Drive reduced the
  shell by about 17 kB.

### 2026-12-02 — Dashboard balance hero relabelled "Net cash flow"

- Renamed the hero card label from "Total balance" to "Net cash flow" in
  `src/pages/Dashboard.tsx`. The value is unchanged: all-time
  `sum(income) − sum(expense)` across every transaction, not a bank balance.
- Updated the same wording in `docs/specs.md`, `docs/design.md`, this tracker,
  and the constraint note in `AGENTS.md` so the docs match the UI.
- `npx tsc --noEmit` exit 0.

### 2026-12-02 — Categories page sorted alphabetically

- The expense and income grids now render in case-insensitive alphabetical order
  by name (`src/pages/Categories.tsx`), without changing stored order.
- Exported `fallbackCategory` from `src/store/StoreProvider.tsx` and reused it for
  the delete confirmation, so the named fallback always matches what the store
  actually does; the message previously ignored `Miscellaneous`/`Other`.
- Docs: `docs/specs.md` §8 rules and `docs/design.md` §12 note the ordering.
- `npx tsc --noEmit` exit 0.

### 2026-12-02 — Categories grid/list toggle, toolbar note removed

- Added a grid/list view toggle to the Categories toolbar (`SquaresFour` /
  `ListBullets`, `aria-pressed`). List mode renders compact rows with the same
  icon, name, transaction meta, edit/delete actions, and a dashed add row.
- The choice lives in local state, so it resets when the page unmounts; it is not
  written to `AppData`.
- Removed the "Used to group where your money goes." toolbar note and its
  `.category-toolbar-note` / `.category-toolbar-end` rules; the toggle now sits
  alone on the right.
- `npx tsc --noEmit` exit 0; verified in the browser (grid and list, 9 expense
  categories alphabetical).

### 2026-12-02 — Dashboard stat cards stay 3-up on phones

- Income, expenses, and savings now stay in a 3-column grid at ≤760px and ≤520px
  instead of dropping to a 2+1 layout or a single column (`src/styles.css`).
- Phone compaction: smaller card padding, 26px/22px icon tiles, 10px/9px labels,
  `clamp()` value sizes, and smaller delta text; the icon+label row may wrap at
  very narrow widths so labels never overflow.
- Docs: `docs/specs.md` §5.3 and the responsive table in `docs/design.md`.
- Not yet re-verified in the browser; user is checking manually.

### 2026-12-02 — Transaction multi-select and bulk delete

- Transactions page gained a multi-select mode: a `ListChecks` toggle sits in the
  month-chip row next to the filter and bulk-delete icons (all three are inline
  with the chips, as requested).
- In selection mode rows show a checkbox and clicking a row toggles it; "Select
  all"/"Clear" targets the filtered list; the delete icon bulk-deletes after one
  `confirm()` naming the count. The header description shows "N of M selected".
- Selection is pruned with a `useEffect` when filters change, and cleared when
  leaving selection mode or after a delete.
- `TransactionRow` accepts optional `selected` / `onSelect` props (Dashboard
  unaffected); new `.tx-chip-*` and `.tx-check` styles replace `.tx-filter-button`.
- Docs: `docs/specs.md` §10 history and filters.
- `npx tsc --noEmit` exit 0; browser verification left to the user.

### 2026-12-02 — Transaction groups, grid view, month dropdown

- Replaced the month chips with a dropdown: All months, Last 3 months, Last 6
  months, plus every month present in the data. Ranges use `monthsBack()` from
  `currentFinancialMonthKey()` so they follow the profile's month start day.
- Multi-select now also offers a checkbox in each date-group header that
  selects/deselects the whole group (`toggleGroup`).
- Added a list/grid layout toggle next to the other filter icons. Grid mode
  renders each date group as a responsive card grid; `TransactionRow` gained a
  `variant="card"` layout (icon, name, meta, amount, hover delete). List remains
  the default and Dashboard keeps the row variant.
- The filter, select, delete, and layout icons share the month-dropdown row;
  that row wraps on phones. Removed `.month-chips` and renamed the row classes
  to `.tx-filter-row` / `.tx-filter-actions`.
- Docs: `docs/specs.md` §10 history and filters.
- `npx tsc --noEmit` exit 0; browser verification left to the user.

### 2026-12-02 — Transaction count pill, duplicate action, Budgets view toggle, and sorting

- **Transactions date-group count badge:** Updated `.tx-group-count` in
  `src/pages/Transactions.tsx` and `src/styles.css` to render as a subtle,
  higher-contrast pill (`· N` with `aria-label` preserving the full count).
- **Edit transaction Duplicate action:** Added a **Duplicate** button next to
  **Delete** in `src/components/TransactionEditor.tsx` (`.editor-secondary-actions`),
  sharing `buildDraft()` validation to add a copy and toast confirmation.
- **Category budgets grid/list toggle & sort:** Added a `SquaresFour` /
  `ListBullets` layout toggle (`grid` default, single-column compact `list` via
  `.category-budget-grid--list`) and sort selector (Highest % used, Most spent,
  Highest limit, Name A–Z) to the Category budgets section header in
  `src/pages/Budgets.tsx`. Verified grid/list layout in the browser at tablet
  (`768×1024`) and mobile (`390×844`) viewports with no overflow.
- **Transactions sort:** Added a sort selector (Newest first, Oldest first,
  Highest amount, Lowest amount, Name A–Z) to `.tx-filter-row` in
  `src/pages/Transactions.tsx`; amount/name sorts render a flat sorted list with
  per-row dates via `renderRow`.
- Docs: updated `docs/specs.md`, `docs/design.md`, and this tracker.
- Final gate: `npm run build` (`tsc --noEmit && vite build`) exit 0.

### 2026-12-02 — Mobile MonthSwitcher, Reports cards, and Settings layout polish

- **Mobile MonthSwitcher (`src/styles.css`):** Removed `flex: 1` stretching at
  ≤760px and set `.page-actions` to `justify-content: flex-end` so
  `MonthSwitcher` stays compact and right-aligned on phones.
- **Reports (`src/pages/Reports.tsx`, `src/styles.css`):**
  - Split `.report-summary` into four separate `.card.report-summary-item` cards
    with tinted `.stat-icon` badges (4 columns on desktop, 2×2 card grid on
    tablet/mobile).
  - Made **Smart insights** and **Recurring payments** collapsible cards
    (expanded by default, `CaretDown` toggle).
  - Moved **Income vs expenses** below the category/payment grid and placed the
    `6 months / 12 months` range toolbar directly above it.
  - Merged **Monthly spending trend** and **Monthly savings trend** into a
    single **Monthly trends** card with a `Spending` / `Savings` segmented
    toggle.
- **Settings (`src/pages/Settings.tsx`, `src/components/BackupPanel.tsx`, `src/styles.css`):**
  - Removed the **Money setup** and **Categories** cards from Preferences, as
    well as the `.about-meta` version line from **About**.
  - Made **Appearance** and **Payment methods** full-width cards
    (`.settings-card--wide`), rendered payment methods as an inline `auto-fit`
    card grid, and removed per-method transaction count labels.
  - Reorganized **Backup & import** (`.backup-stack`) into a 2-column layout
    with **Backup & restore** on the left, **Restore a backup** + **Import
    transactions** stacked in `.backup-col` on the right, and **Data & privacy**
    full-width below (`.backup-card--wide`).
- Docs: updated `docs/specs.md`, `docs/design.md`, and this tracker.
- Final gate: `npm run build` (`tsc --noEmit && vite build`) exit 0.

### 2026-12-03 — Theme consolidation, floating/Liquid Glass navigation, and mobile UX

- **Themes (`src/lib/themes.ts`, `src/styles.css`):** Consolidated to two themes — **Light** (Sand `#f4eee1` + Sage Teal `#3b6959`) and **Dark** (Stone `#1b1d1f` + Sage Teal `#7ad1b5`).
- **Navigation (`src/components/Layout.tsx`, `src/lib/routes.ts`, `src/styles.css`):**
  - Moved `Budgets` into the `Manage` group before `Categories`.
  - Redesigned the desktop sidebar as a floating detached card (`inset: 14px auto 14px 14px`, `border-radius: 20px`) with an edge-mounted collapse button (`CaretLeft`/`CaretRight`) and soft sage-teal active pill styling.
  - Updated mobile bottom navigation to an iOS-style Liquid Glass capsule (`Home`, `History`, `Reports`, `More`) paired with a detached circular `+` button.
- **Settings & Profile (`src/pages/Settings.tsx`, `src/components/ProfilePanel.tsx`, `src/components/BackupPanel.tsx`, `src/styles.css`):**
  - Combined Preferences and Profile into two tabs (`Preferences`, `Backup & import`) with a `max-width: 50%` tab bar on desktop (`100%` on `≤760px`).
  - Removed the Currency (`INR`) and Appearance theme-card sections from Preferences (theme switching stays in the sidebar and mobile topbar).
  - Profile avatar falls back to the first letter of the saved name when no photo is set, and clears on profile reset.
  - Raised text contrast (`--ink-2`) on `.settings-footnote`, `.backup-summary span`, `.backup-export-note`, and `.file-drop-text small`, and shortened the restore dropzone hint to `"Up to 25 MB"`.
- **Budgets, Categories & Reports (`src/pages/Budgets.tsx`, `src/pages/Categories.tsx`, `src/styles.css`):**
  - Forced list-only view and hid the layout toggle (`desktop-only`) on mobile (`≤1023px`) for both Budgets and Categories; added spacing between the Budgets sidebar note and action button.
  - Increased `.donut-wrap` size (`200px` desktop/tablet, `184px` small mobile).
- **Tooling & previews:** Simplified `start-artha.bat` (removed `--strictPort`, prints hotspot URL) and added standalone preview files `theme-preview.html` and `sidebar-preview.html` in the root folder.
- **Backup & restore + Auto-backup (`src/types.ts`, `src/lib/validation.ts`, `src/lib/db.ts`, `src/store/StoreProvider.tsx`, `src/components/BackupPanel.tsx`, `src/pages/Settings.tsx`, `src/styles.css`):**
  - Combined Backup and Restore into one card with a `.backup-subsection` divider, removed Import transactions from Settings, and renamed the tab to **Backup & restore**.
  - Removed Net recorded from `.backup-summary` (renamed Data size to File size), sized `.backup-summary` to content on desktop and as a key-value list on mobile (`≤760px`).
  - Added **Auto backup** schedule (`Manual` / `Daily` / `Weekly`) stored in `AppData.backup.schedule`, automatically saving snapshots in IndexedDB (`artha` / `kv` / `auto-backups`), keeping only the last 3 (`MAX_AUTO_BACKUPS = 3`) and pruning older ones, with **Download** and **Restore** actions.
  - Updated **Data & Privacy** copy to a bold bulleted list (`Your data stays on this device.` / `Keep a backup before erasing or switching devices.`).
- **Mobile navigation & modals (`src/components/Layout.tsx`, `src/components/Modal.tsx`, `src/components/TransactionEditor.tsx`, `src/styles.css`):**
  - Renamed the mobile **More** tab/sheet to **Manage** and removed the sheet subtitle, item descriptions, and footer note.
  - Prevented modals from auto-focusing inputs on touch/compact devices (`(pointer: coarse)` or `≤1023px`) so the virtual keyboard does not auto-open.
  - Updated mobile modals (`≤760px`) to centered floating cards (`min(440px, 100%)`, `max-height: 70dvh`), kept **Amount** and **Date** inline across all devices, matched `.amount-input` height/size (`42px`, `14px`) to other inputs, switched `.category-picker-grid` to 3 columns on mobile, removed the TransactionEditor subtitle/Optional/device-only hints, and replaced Cancel + Add/Save with a single centered **Save** button.
- **Final gate:** `npm run build` (`tsc --noEmit && vite build`) exit `0`.

### 2026-12-03 — Brand Rename to PaisaLeaf (with Storage Migration)

- **UI & Metadata:** Renamed app brand from `Artha` to **PaisaLeaf** (`paisaleaf` wordmark, keeping `"Know where it goes"` tagline) across `index.html`, `vite.config.ts`, `package.json`, `src/App.tsx`, `src/components/Logo.tsx`, `src/components/Layout.tsx`, `src/components/PWAStatus.tsx`, `src/components/ImportWizard.tsx`, `src/components/BackupPanel.tsx`, `src/components/RestoreDialog.tsx`, `src/pages/Settings.tsx`, `src/lib/csv.ts`, `src/lib/xlsx.ts`, `scripts/generate-icons.mjs`, and `start-paisaleaf.bat` (renamed from `start-artha.bat`).
- **Persistence & Backup Migration:**
  - Switched IndexedDB database name to `paisaleaf` (`src/lib/db.ts`) with one-time fallback reads from `artha` if present.
  - Switched localStorage keys to `paisaleaf:data:v1`, `paisaleaf:data:v1:savedAt` (`src/lib/storage.ts`), `paisaleaf:sidebar:v1` (`src/components/Layout.tsx`), and `paisaleaf:pwa:ios-install-dismissed` (`src/components/PWAStatus.tsx`), each falling back to its legacy `artha:*` key on read.
  - Updated `BACKUP_APP` to `'paisaleaf'` and export filenames to `paisaleaf-backup-*` / `paisaleaf-auto-backup-*` / `paisaleaf-transactions-*`, while still accepting `app: 'artha'` during restore validation (`src/lib/backup.ts`).

### 2026-12-04 — In-app search, Expense/Income donut breakdown, profile avatar surfacing, and tablet/iOS polish

- **Navigation, Search & Profile Surfacing (`src/components/Layout.tsx`, `src/store/UIContext.ts`, `src/store/UIProvider.tsx`, `src/pages/Dashboard.tsx`, `src/styles.css`):**
  - Removed the `PaisaLeaf · v2.0` version line from the sidebar footer and added the profile avatar (photo, first-letter fallback, or `UserCircle`) linking to `#/settings` in both the desktop sidebar footer and mobile top bar.
  - Added scroll-reactive translucency (`data-scrolled="true"`) to `.mobile-topbar`.
  - Added global in-app **Search** (`appSearchOpen` / `openAppSearch` in `UIContext`): triggered from the mobile top bar (before the theme toggle) and from Dashboard's desktop header (before `MonthSwitcher`), searching transactions (name/notes/category) and pages, and blurring the search input on `onTouchMove`/`onScroll` to dismiss the mobile keypad.
  - Updated the Dashboard heading to `Welcome back, {name} 👋` when a profile name is set (reverting to `Dashboard` on reset), and renamed Dashboard's primary action to `+ Transaction`.
- **Category Breakdown Donut (`src/components/charts.tsx`, `src/pages/Dashboard.tsx`, `src/pages/Reports.tsx`, `src/styles.css`):**
  - Added an **Expense / Income** segmented toggle below `SectionHeader` on both Dashboard and Reports breakdown cards.
  - Replaced legend dots and trailing percentages with leading color-coded `%` pill badges (`.legend-pct-pill`) using automatic light/dark luminance contrast.
- **Tablet, Transactions, Settings & iOS Polish (`src/pages/Transactions.tsx`, `src/components/ProfilePanel.tsx`, `src/pages/Settings.tsx`, `src/styles.css`):**
  - Tablet (`761px–1023px`): kept `.dash-hero-grid` inline (2 columns), hid `.desktop-only` controls at `≤1023px`, and made `.page-header:has(.month-switcher)` sticky at `top: 60px` so the greeting and month switcher stay inline.
  - Wrapped `All months` and `Sort` selects in `.select-field.tx-select-wrap` with custom `CaretDown` icons and `32px` right padding.
  - Changed Profile action buttons to **Reset** and **Save** inline across all viewports, and used `<Logo size={44} showWordmark={false} />` in the Settings **About** card.
  - Added `@media (pointer: coarse)` `font-size: 16px` on `input`, `select`, `textarea`, `.input`, and `.amount-input` to prevent iOS Safari / `WKWebView` auto-zoom.
- **Final gate:** `npm run build` (`tsc --noEmit && vite build`) exit `0`.
