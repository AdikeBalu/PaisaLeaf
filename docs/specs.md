# Product Specification

**Product:** PaisaLeaf — a calm, local-first personal expense tracker for India
**Version in UI:** 2.0
**Specification status:** Current implemented behavior (MVP + PLAN-2)
**Last updated:** 2026-12-04

Related: [agents.md](../agents.md) · [design.md](design.md) ·
[implementation-progress.md](implementation-progress.md) ·
[lessons.md](lessons.md)

## Status conventions used in this document

- **Implemented** — present in the current source and wired into the UI.
- **Partial** — some related behavior exists, but the stated requirement is not
  fully met.
- **Not implemented** — described in PLAN-2 or this document as future work; not
  built.
- **Abandoned** — intentionally removed. None are documented.

The app brand is **PaisaLeaf** (formerly Artha). The project folder and PLAN-1 use the name
"FinTrack"; the implemented UI consistently uses PaisaLeaf.

---

## 1. Product overview and objectives

PaisaLeaf is a single-user personal finance application for tracking everyday income
and expenses in Indian Rupees. It is designed to answer one question well:
*where does my money go?*

Objectives:

- Make daily transaction entry fast and low-friction.
- Give a clear monthly view of income, expenses, savings, and budget usage.
- Help users organise spending with categories, payment methods, and monthly
  budgets.
- Show readable reports, trends, and rule-based insights without financial
  jargon.
- Let users move their data with complete backups, spreadsheet exports, and a
  guided import wizard.
- Keep all financial data on the user's device with no account, backend, or bank
  connection.
- Feel like a polished, installable mobile app while remaining usable on desktop.

The PLAN-2 enhancement scope is implemented, with one deliberate boundary:
the ledger is INR-only. Google Drive backup is **not** part of the current
build; the WhatsApp-style design and one-time setup are planned in
[google-drive-setup.md](google-drive-setup.md).

---

## 2. Target users and use cases

**Primary user:** an individual in India managing personal monthly finances, who
wants a private, fast, no-login tracker.

**Core use cases:**

- Record a daily expense (food, transport, bills) in a few seconds.
- Record salary or freelance income.
- Check how much was spent this month vs last month.
- Set a monthly spending ceiling and category limits.
- See which categories consume the most money.
- Review payment-method mix and monthly savings.
- Review historical months and 6/12-month trends.
- Read plain-language observations about budgets, spending, savings, and repeats.
- Back up the full ledger to a file, export spreadsheets, or import a bank
  statement with a preview before saving.
- Restore or merge a backup without duplicating transactions.
- Personalise name, avatar, date format, default budget, financial month start,
  and appearance.
- Install the app, reopen it offline, and keep data across updates.

**Out of scope:**

- Multi-user accounts, login, cloud sync, bank integrations.
- Investment portfolio, loans, double-entry accounting, reconciliation.
- Tax reporting, invoicing, receipts/attachments.
- Multi-currency accounting or exchange rates.
- External AI or server-side analytics.

---

## 3. Application architecture and technology stack

**Architecture:** client-only single-page application. No server, API, database,
authentication, or runtime network dependency. Google Drive backup is planned
but is not in the current build; see
[google-drive-setup.md](google-drive-setup.md).

```text
src/main.tsx
  └─ App.tsx (hash route)
      └─ StoreProvider (AppData, IndexedDB + localStorage persistence)
          └─ UIProvider (selected month, global editor, confirm, toasts)
              └─ Layout (desktop sidebar / mobile nav)
                  └─ page component
```

**Stack:**

| Layer | Technology |
| --- | --- |
| UI | React 19.2 function components + hooks |
| Language | TypeScript 5.9, strict mode with unused checks |
| Build/dev | Vite 7.x (`^7.1.9`; 7.3.8 installed), `@vitejs/plugin-react` |
| Icons | `@phosphor-icons/react` 2.1 via `src/components/Icon.tsx` |
| Font | `@fontsource-variable/manrope` (bundled) |
| Styling | Single global CSS file with custom properties |
| Routing | Hash routing, custom implementation |
| Charts | Custom responsive SVG |
| Spreadsheets | `xlsx@0.18.5`, dynamically imported for XLSX read/write |
| PWA | `vite-plugin-pwa@2.0.0` (Workbox `generateSW`) |
| Persistence | IndexedDB primary (`paisaleaf` / `kv` / `ledger`); localStorage mirror (`paisaleaf:data:v1`, with `artha` fallback) |
| Tests | None configured |

**Entry points:**

- `index.html` — root element, viewport, theme-color, description, favicon.
- `src/main.tsx` — React root, font import, global CSS, service-worker status.
- `src/App.tsx` — hash route parsing and page switch.
- `src/store/StoreProvider.tsx` — all business mutations and persistence.
- `src/lib/*` — pure helpers for dates, formatting, analytics, insights,
  validation, backup, import/export, avatars, and IndexedDB.

**Build output:** `dist/` contains JS/CSS/font assets, `manifest.webmanifest`,
PNG icons, `sw.js`, and the Workbox runtime. The service worker precaches the app
shell only.

---

## 4. Navigation and screen descriptions

| Route | Screen | Purpose |
| --- | --- | --- |
| `#/dashboard` | Dashboard | Monthly overview, balance, budget, stats, insights, recurring, recent activity |
| `#/transactions` | Transaction history | Search, filter, review, edit, delete |
| `#/budgets` | Budgets | Overall and category limits per month |
| `#/reports` | Reports | Insights, recurring, and 6/12-month charts |
| `#/categories` | Categories | Manage income/expense categories |
| `#/settings` | Settings | Preferences, backup/import, and profile |

Unknown hashes fall back to Dashboard. The document title becomes
`<Page> · PaisaLeaf`.

**Desktop navigation:** floating detached sidebar with Money (Dashboard,
Transactions, Reports) and Manage (Budgets, Categories, Settings) groups.
Collapsible via edge toggle; state persists in `paisaleaf:sidebar:v1`. Footer
shows the profile avatar/name link and theme toggle.

**Mobile navigation:** sticky top bar with logo, Search, theme toggle, and
profile avatar; floating Liquid Glass capsule (`Home`, `History`, `Reports`,
`Manage`) paired with a detached circular `+` button. **Manage** opens a sheet
for Budgets, Categories, and Settings.

**Global overlays:** transaction editor, budget editor, confirm dialog, restore
dialog, global app search modal, and toasts. These are not separate routes.

**Settings tabs:** Preferences (merged with Profile) and Backup & restore. The
active tab is component state, not a route.

---

## 5. Dashboard requirements

**Status: Implemented.**

### 5.1 Balance hero — Implemented

- Shows **Net cash flow** = all-time net of every transaction
  (`sum(income) − sum(expense)`), not a bank-account balance.
- Shows a chip with the number of distinct financial months containing
  transactions, or "Fresh start".
- Shows **Net this month** and **Savings rate** for the selected month.
- Shows a six-month closing-balance sparkline (hidden on phones).
- Handles negative totals and formats them as INR.

### 5.2 Monthly budget card — Implemented

- Uses the selected month's overall budget.
- Displays percentage used, status chip, spent vs limit, progress bar, remaining
  or over amount, and a month-state label ("N days left", "Closed month",
  "Upcoming month").
- Highlights the most strained category budget (over or warning, highest
  percentage) in a short note.
- With no overall budget, shows an empty state and a link to set one.

### 5.3 Stat cards — Implemented

- **Income:** selected-month income with month-over-month comparison.
- **Expenses:** selected-month expenses with comparison; tone flips based on
  whether spending rose or fell.
- **Savings:** selected-month net and savings rate, or "No income recorded this
  month".
- All three stay in a single 3-up row at every width; on phones the cards use
  tighter padding and smaller value/label type instead of wrapping or stacking.

### 5.4 Expense breakdown — Implemented

- Donut of the top five expense categories for the selected month; remaining
  categories aggregate into a "more categories" slice.
- Centre shows total spent or the active slice.
- Empty state when there is no spending.

### 5.5 Recent transactions — Implemented

- Five most recent transactions across all months, sorted by date descending,
  then creation time.
- Row shows category icon, name, category · payment method, notes indicator,
  signed amount, date, and opens the editor.
- Empty state when there are no transactions.

### 5.6 Historical months — Implemented

- Shared `selectedMonth` state across Dashboard, Budgets, and Reports.
- Previous/next arrows and "Back to today".
- The initial month comes from the configured financial month start.

### 5.7 Smart insights — Implemented

- Shows the top three insights for the selected month, sorted by priority.
- Card includes tone label, optional metric, title, detail, suggestion, and an
  action link.
- "All insights" links to Reports.
- Empty state distinguishes "nothing recorded in this month" from "no strong
  pattern for this month".

### 5.8 Upcoming recurring — Implemented

- Lists up to three detected repeat payments whose next likely date is today or
  later.
- Shows next date, name, months seen, confidence, and average amount.
- Empty state explains that repeats appear after three different months.

---

## 6. Income and expense management

**Status: Implemented.**

- A single transaction model covers both income and expenses via `type`.
- Users can add, edit, and delete both types.
- A toggle switches the form between Expense and Income.
- The form defaults to Expense for new transactions and preserves the existing
  type when editing.
- Adding returns the created transaction; the editor closes and a toast is shown.
- Editing updates `updatedAt` and clears `sample` if the record was sample data.
- Deleting requires confirmation and removes the record immediately.
- Transactions can be created from the dashboard, history page, bottom-nav Add
  button, and empty states.
- Amounts are always stored as positive numbers; the sign is derived from `type`.
- The editor remembers the last-used payment method and the last category per
  type (`settings.lastPaymentMethodId`, `settings.lastCategoryByType`).
- The category grid orders options by how often that category has been used for
  the active type (most used first). Ties keep the stored category order, so the
  layout is stable between sessions.

### Export

- **CSV:** UTF-8, comma-separated, one row per transaction. Columns: Date, Type,
  Name, Amount, Category, Payment Method, Notes, Sample, Id, Created At,
  Updated At. Category and method names are resolved from IDs; unknown IDs fall
  back to "Uncategorized"/"Other".
- **XLSX:** `Transactions` sheet with the same columns plus a `Summary` sheet
  containing export metadata, totals, counts, and month coverage.

### Import

- Accepts `.csv`, `.txt`, `.xlsx`, and `.xls` up to 25 MB.
- CSV parsing handles quoted fields, commas, and line breaks inside quotes.
- The wizard auto-detects columns and lets the user map date, name, amount, type,
  category, payment method, and notes.
- Dates accept `YYYY-MM-DD`, `DD/MM/YYYY`, and `D MMM YYYY`; slash dates are read
  day-first by design.
- Amounts strip currency symbols and separators.
- Categories and payment methods match by name case-insensitively; unknown
  categories are created on apply; unknown methods map to the first available
  method.
- Rows are validated before writing; invalid rows are counted and can be reviewed.
- Duplicate rows (same date, amount, name, type, category) are detected against
  the existing ledger and within the file, and are skipped by default.
- Import writes through `applyImport`, creating categories as needed, and reports
  added/skipped counts.

---

## 7. Transaction fields and validation rules

**Status: Implemented.**

| Field | Type | Rules |
| --- | --- | --- |
| `id` | string | Generated on create (`tx-<uuid>`); immutable |
| `type` | `'income' \| 'expense'` | Required; defaults to expense |
| `name` | string | Required; trimmed; max 80 characters in the editor |
| `date` | `YYYY-MM-DD` | Required; local calendar date; defaults to today; date input |
| `amount` | number | Required; must be > 0; parsed leniently; rounded to 2 decimals |
| `categoryId` | string | Required; must belong to the category list for the selected type |
| `paymentMethodId` | string | Required; must reference an existing payment method |
| `notes` | string | Optional; trimmed; max 240 characters; blank allowed |
| `createdAt` | ISO timestamp | Set on create; preserved on edit |
| `updatedAt` | ISO timestamp | Set on create and on every edit |
| `sample` | boolean? | Marks demo records; cleared when a sample record is edited |

**Validation behavior:**

- The form shows inline errors and does not submit until name, amount, category,
  and date are valid.
- A missing payment method produces an error toast ("Add a payment method before
  saving.").
- `parseAmount` removes currency symbols, commas, whitespace, and other
  non-numeric characters, then parses a float and rounds to two decimals.
- Dates are not restricted to the past or future.
- Duplicate transactions are allowed in normal entry. Editing an existing
  transaction also offers a **Duplicate** action that validates the form and
  adds a new copy. Duplicate detection applies to imports and backup merges only.
- Deleting the last transaction is allowed.

**Default categories and methods:** see sections 8 and 9.

---

## 8. Income and expense categories

**Status: Implemented.**

Categories are separate for income and expenses. Each has `id`, `name`, `icon`,
and `color`.

### Default expense categories

| Name | Icon | Colour |
| --- | --- | --- |
| Food | food | `#2F7D5B` |
| Transport | car | `#7C9CB0` |
| Housing | home | `#B58B5A` |
| Shopping | bag | `#C56B5A` |
| Bills | receipt | `#8A7BB8` |
| Health | heart | `#5FA8A0` |
| Lifestyle | film | `#D29A5B` |
| Financial | bank | `#6E8B6B` |
| Personal | user | `#C98D9B` |

### Default income categories

Salary, Freelance, Business, Interest, Investments, Gifts, Other income, with
icons and colours from the same ten-colour palette.

### Rules

- Names are required, trimmed, max 30 characters in the editor.
- Names must be unique within the same type, case-insensitively. Income and
  expense categories may share a name.
- At least one category per type must remain; deleting the last is blocked.
- Deleting a category moves all of its transactions to a fallback: an expense
  category named `Personal` or `Miscellaneous` (first match in the remaining
  list), otherwise the first remaining expense category; for income, `Other
  income` or `Other`, otherwise the first remaining category. Fallback matching
  uses stored order, not the alphabetical display order.
- Deleting a category also removes its category budget from every month. That
  edit marks those months' budgets non-sample, because the budget was changed.
- Categories support a Phosphor icon and one of ten palette colours.
- The management screen shows transaction count and total per category, lists
  each type alphabetically by name (case-insensitive), and offers a grid/list
  view toggle. The view choice is session-local and is not persisted.
- Imports may create new categories; they follow the same validation and receive
  generated `exp-`/`inc-` IDs.

---

## 9. Payment methods

**Status: Implemented.**

Default methods: **Cash**, **UPI**, **Credit Card**, **Debit Card**, **Bank
Transfer**.

- Each method has `id`, `name`, and `icon`.
- Users can add, edit, and delete methods.
- Names are required, trimmed, max 30 characters, and unique case-insensitively.
- At least one method must remain; deleting the last is blocked.
- Deleting a method in use moves its transactions to `Cash`, otherwise the first
  remaining method.
- Icons come from the payment icon set (Cash, UPI, Card, Bank, Wallet), with a
  name-based default suggestion.
- The Settings list shows how many transactions use each method.
- The last-used method is remembered and preselected in the transaction editor.

PLAN-1 required Cash and Credit Card; the implementation additionally ships UPI,
Debit Card, and Bank Transfer.

---

## 10. Transaction history, search, and filters

**Status: Implemented.**

### History

- All transactions are shown in descending date order, then by creation time
  descending.
- Records are grouped by date with a friendly header: "Today", "Yesterday", or
  weekday + day + month.
- Each group header shows the friendly date, a `· N` transaction-count badge
  for that date, and the day's net total with a +/− sign.
- A sort dropdown next to the month dropdown orders results by Newest first
  (default), Oldest first, Highest amount, Lowest amount, or Name (A–Z). Date
  sorts keep date grouping; amount and name sorts render a flat sorted list with
  per-row dates.
- Each row shows category icon, name, category · payment method, optional notes
  indicator and preview, signed amount, and delete action. Clicking the row opens
  the editor.
- A select toggle in the filter row enters multi-select mode: rows show
  checkboxes and clicking a row toggles selection. Each date header gains a
  checkbox that selects or deselects every transaction in that group.
  "Select all" / "Clear" acts on the filtered list, the delete icon bulk-deletes
  after a single confirmation naming the count, and the page description switches
  to "N of M selected". Leaving selection mode or deleting clears the selection;
  filters prune hidden selections automatically.
- A list/grid toggle switches the per-date rendering: list rows (default) or a
  responsive card grid of the same grouped transactions.

### Search

- Case-insensitive substring match on **transaction name only**.
- Notes, category names, and payment-method names are not searched.
- A clear button resets the query.

### Filters

- Month dropdown: All months, Last 3 months, Last 6 months, and every month
  present in the data. Ranges count back from the current financial month,
  inclusive, using the profile's month start day.
- Type tabs (All, Income, Expense).
- Category (options depend on the selected type).
- Payment method.
- From and To dates (inclusive string comparison on `YYYY-MM-DD`).
- Advanced filters collapse behind a filter icon with an active-count badge.
- The month and sort dropdowns share one row with the filter, select,
  bulk-delete, and list/grid icons; the row wraps on phones.
- "Clear all" resets every filter and the search.
- Filtered income, expense, and net summary cards update live.
- Empty states distinguish "no transactions at all" from "no matching
  transactions".

There is no pagination or virtualisation. The full filtered list renders.

---

## 11. Monthly and category budgets

**Status: Implemented.**

### Data model

Budgets are keyed by a financial month key (`YYYY-MM`) and stored as:

```ts
interface MonthlyBudget {
  overall: number
  categories: Record<string, number> // expense category id -> limit
  sample?: boolean
}
```

### Behavior

- Each month has an independent overall budget and category limits.
- `overall = 0` means no overall budget.
- Category limits are per expense category; income categories are not budgeted.
- Setting a limit to 0 through the store removes it effectively; the editor only
  accepts values > 0.
- Users can copy all budgets from the previous month. If the target month already
  has budgets, the app asks for confirmation before replacing them.
- The category allocation card compares allocated category limits with the
  overall budget and warns if category limits exceed the overall limit.
- The UI distinguishes budgeted and unbudgeted categories; budgeted categories
  support a sort dropdown (Highest % used, Most spent, Highest limit, Name A–Z)
  and a grid/list layout toggle (defaulting to grid). Unbudgeted rows can be
  tapped to set a limit, and show a history-based suggested amount when one is
  available.
- The category budget editor shows a "Suggested from your history" panel with the
  three-month average and a **Use ₹X** button that fills the limit field. The user
  still presses Save; nothing is written by the suggestion itself.
- Deleting a category removes its budgets from all months and marks affected
  months non-sample.
- Erasing all data removes all budgets.
- Sample budgets are flagged and can be cleared by "Clear sample".
- Budget keys follow the financial month start. With day 1 (default), keys are
  calendar months and existing data keeps its meaning.

### Progress rules

- Percent used = `spent / budget × 100` when budget > 0.
- `spent ≥ 100%` → **over** (red).
- `spent ≥ 80%` → **warning** (amber).
- Otherwise → **good** (green).
- A zero budget → **unset** (neutral).

### Dashboard and Reports

- Dashboard uses the selected month's overall budget and the most strained
  category budget.
- Budgets page shows the full overall card, allocation aside, category cards, and
  unbudgeted list.
- Reports do not include budget charts; budget insights appear in the Smart
  Insights card.

### Not implemented

- Budget rollover, income budgets, or shared budgets.

---

## 12. Reports and charts

**Status: Implemented.**

- Month selection is shared with Dashboard.
- Summary cards: four separate cards for income, expenses, savings, and savings
  rate, each with a delta or explanation.
- **Smart insights:** collapsible card showing the full sorted list for the
  selected month.
- **Recurring payments:** collapsible card with table of detected repeats
  (average, months seen, last date, and next likely date).
- **Category breakdown:** donut for the selected month's expenses.
- **Payment mix:** list with icon, total, percentage bar, transaction count, and
  percentage.
- Range toggle (positioned above the multi-month charts): 6 months (default) or
  12 months, ending at the selected month, with first/last month label.
- **Income vs expenses:** grouped bar chart with income (green) and expenses
  (red), grid lines, INR axis labels, and selected-month highlight.
- **Monthly trends:** merged card with a `Spending` / `Savings` toggle switching
  between the smooth red spending area/line chart (`Avg`) and the
  positive/negative savings bar chart (`Saved`).
- Every chart card has a compact empty state when no relevant data exists.

Charts are custom SVG with `ResizeObserver`; no chart library. They expose
`role="img"` labels, and donut slices are focusable with slice-specific labels.

---

## 13. Settings and user profile

**Status: Implemented.**

### Settings tabs

| Tab | Capability |
| --- | --- |
| Preferences | Five themes; current overall budget; fixed INR currency; category links and counts; payment-method CRUD; about card |
| Backup & import | JSON backup/restore, CSV/XLSX export, CSV/XLSX import, sample clearing, erase-all |
| Profile | Name, avatar, date format, default monthly budget, financial month start, currency note, appearance shortcut |

Additional facts:

- The theme toggle in the sidebar/mobile top bar switches between a dark theme
  and Sand (or Dark), independent of the Settings page.
- Currency is fixed to INR. The profile explains that no exchange-rate data is
  available rather than offering a misleading converter.
- Date format options: `1 Dec 2026`, `01-12-2026`, `12/01/2026`, `2026-12-01`.
  The choice flows through transaction rows, recurring dates, budget period
  labels, and report dates.
- Default monthly budget pre-fills the budget editor for a month without a budget.
- Financial month start accepts days 1–28. It changes month bucketing, budget
  keys, insights, and the profile period summary. Day 1 preserves calendar-month
  behavior.
- Profile name and avatar are local only. No registration, login, or cloud
  account exists.
- Erase-all preserves theme and profile identity; it clears records, budgets, and
  custom categories/methods.

### Backup & restore

- **Download full backup:** JSON envelope with app id, format version, schema
  version, export timestamp, counts, and the complete `AppData`.
- **Last local backup:** timestamp and byte size shown in the backup card.
- **Validation:** file size cap (25 MB), JSON parse, envelope/app check, structure
  checks, per-transaction validation warnings, and budget key checks.
- **Restore preview:** shows transaction, category, method, and budget-month
  counts plus warnings before any write.
- **Merge:** keeps the current ledger as the base, adds missing categories/methods
  by ID or case-insensitive name, skips duplicate transactions by fingerprint,
  remaps IDs, and fills budgets only where the current month lacks a value.
- **Replace:** replaces the ledger with the validated backup after a second,
  explicit confirmation.
- **Drive:** not in the current build. The Drive card, `src/lib/drive.ts`, and
  the build-time client-ID plumbing were removed on 2026-12-02. The planned
  WhatsApp-style replacement is documented in
  [google-drive-setup.md](google-drive-setup.md).

### Planned / partial

- Google Drive backup is planned, not built: one baked-in PaisaLeaf client ID,
  Connect with a Google account, manual/daily/weekly backup, and restore through
  the existing preview dialog. See
  [google-drive-setup.md](google-drive-setup.md).
- No multi-currency selector.

---

## 14. Backup, import, and export formats

**Status: Implemented.**

### 14.1 JSON backup envelope

```ts
interface BackupPayload {
  app: 'paisaleaf'
  formatVersion: 1
  schemaVersion: 2
  exportedAt: string
  counts: {
    transactions: number
    expenseCategories: number
    incomeCategories: number
    paymentMethods: number
    budgets: number
  }
  data: AppData
}
```

A bare `AppData` object is also accepted for files produced by earlier builds.

### 14.2 Restore rules

- Never write before validation and an explicit user action.
- Merge is the default and is safe to repeat.
- Replace requires a second confirmation dialog.
- Per-row problems are warnings; structural problems are errors and block the
  restore.
- Sample flags travel with transactions and budgets through backup and merge.

### 14.3 CSV/XLSX

- CSV export is spreadsheet-friendly and includes resolved names.
- XLSX export includes a Summary sheet.
- Import supports column mapping, preview, duplicate warnings, invalid-row
  counts, and success/error summaries.
- Slash dates are interpreted day-first; ISO dates are unambiguous.
- XLSX parsing is dynamically imported so it is not part of the initial chunk.

---

## 15. Smart spending insights

**Status: Implemented.** Rule-based, local, deterministic.

### 15.1 Categories

**Budget**

- Overall budget over / near / comfortably inside.
- No budget set but spending exists.
- Up to two category budgets over or warning.
- Projected month-end spend when the current pace exceeds the limit.
- Daily allowance for the remaining days of the current month.
- A suggested limit for a high-spend, unbudgeted category based on the last three
  months (average rounded to ₹100, minimum ₹500). The same helper
  (`categoryLimitSuggestions`) powers the budget editor button, so the insight
  amount and the appliable amount never diverge.

**Spending**

- Overall spending higher or lower than the same point last month.
- Largest category with a ≥35% share.
- One largest category increase and one largest decrease (≥20% change, meaningful
  amounts).
- Week-by-week rhythm: full weeks of the financial month only, at least two
  complete weeks. The latest complete week is compared with the one before; a
  change of ≥20% produces a lighter/heavier card. Otherwise, if one week carries
  ≥30% of full-week spend, a peak-week card is shown.

**Savings**

- Healthy savings rate (≥20%).
- Expenses ahead of income.
- No income recorded.
- Month-over-month savings improvement/decline (complete months only, ≥₹1,000 and
  ≥10% difference).

**Unusual spending**

- A payment at least 2.5× the month's average and at least ₹1,000.
- Small purchases (≤₹300) when there are at least eight.
- Weekday or weekend rhythm when there are at least eight expenses.
- Recurring expenses inferred from history.

**Recurring**

- Normalises names (lowercase, digits and punctuation removed).
- Considers the last six financial months.
- Requires at least three distinct months, an average of at least ₹100, and a
  max/min amount ratio no greater than 1.6.
- Confidence is high at four or more months, otherwise medium.
- Next date uses the last payment day in the following month, clamped to the
  month length.
- Returns at most six items, sorted by average amount.

### 15.2 Presentation

Cards include title, short detail, optional metric, optional comparison, a
suggestion, and an action link. Dashboard shows the top three; Reports shows all.
Tone labels are "Working well", "Worth a look", "Needs attention", and "Pattern".
Category context (`budget`, `spending`, `savings`, `pattern`, `recurring`) is kept
as a data attribute for styling and future filtering.

### 15.3 Data sufficiency rules

- Partial months compare against the same elapsed point in the previous month.
- Savings comparisons are suppressed for partial months.
- Projection and daily allowance require a current, partially elapsed month.
- Weekday/weekend patterns require at least eight expenses.
- Week-by-week patterns require at least eight expenses, at least fourteen days in
  the month, and at least two complete weeks with spending.
- Recurring detection ignores names shorter than three letters after
  normalisation.
- No insight is generated when the inputs would be misleading (for example a
  percentage change from zero).

### 15.4 Rules

- Rule-based only; no external AI or cloud processing.
- All calculations local and pure.
- Sample transactions participate like any other record; editing one clears its
  sample flag.
- Ties sort by priority, then insertion order.

---

## 16. PWA and offline

**Status: Implemented, with one unverified environment check.**

### 16.1 Manifest and icons

- `manifest.webmanifest` is generated with app name "PaisaLeaf — Personal Finance",
  short name, `start_url: /`, standalone display, theme/background colours, and
  three icons (192, 512, maskable 512) plus an Apple touch icon.
- Icons are generated reproducibly by `scripts/generate-icons.mjs`.
- `index.html` includes viewport-fit, theme-color, description, and favicon.

### 16.2 Service worker and updates

- Workbox precaches the app shell and static assets; navigation falls back to
  `index.html`.
- Registration is enabled in production builds only; dev serves normally.
- `registerType: 'prompt'` shows an in-app "new version ready" banner instead of
  silently reloading.
- The service worker never caches or touches IndexedDB/localStorage financial
  records.
- The cache name is Workbox's precache cache; financial data lives in `paisaleaf` /
  `kv` / `ledger`.

### 16.3 Offline behavior

- After the first successful production load, the app shell is available from the
  precache. All logic, fonts, and data are local.
- The app shows an "Offline" notice while `navigator.onLine` is false.
- Cold-start offline loading is expected from the Workbox precache but was not
  tested with networking physically disabled in this environment.

### 16.4 Install

- `beforeinstallprompt` is captured and surfaced as an Install notice with an
  Install button and dismiss action.
- iOS Safari and other WebKit browsers never fire `beforeinstallprompt`, so they
  get a dismissible "tap Share, then Add to Home Screen" hint instead.
- iPadOS 13+ reports a desktop Mac user agent; the hint uses touch-point detection
  so it still appears on iPad.
- The hint is suppressed when the app already runs standalone (`navigator.standalone`
  or `display-mode: standalone`).
- Dismissal is remembered in `localStorage['paisaleaf:pwa:ios-install-dismissed']`;
  it is not part of `AppData` and is not included in backups.
- Installed windows use standalone display mode where supported.

### 16.5 Responsive

- Breakpoints at 1280, 1150, 1023, 760, and 520px.
- Desktop sidebar, mobile top bar + bottom nav, bottom-sheet modals, safe-area
  insets.
- Real Android/iOS/tablet hardware testing remains undocumented.

### 16.6 Data storage separation

- Financial records: IndexedDB primary + localStorage mirror.
- Application files: Workbox precache.
- Updating cached files cannot clear financial records.
- Financial data is never placed in the service-worker cache.

---

## 17. Data storage and data relationships

### 17.1 Persistence

- IndexedDB database `paisaleaf`, object store `kv`, key `ledger` holds
  `{ schemaVersion, savedAt, data }` (with one-time fallback read from `artha`).
- localStorage key `paisaleaf:data:v1` mirrors the same `AppData` synchronously.
- localStorage key `paisaleaf:data:v1:savedAt` records the mirror write time so boot
  can compare freshness.
- On boot: load localStorage, hydrate from IndexedDB, and use the copy with the
  newer `savedAt`. If IndexedDB is empty, the local copy is written to it.
- Writes: localStorage immediately; IndexedDB after a 350 ms debounce.
- Load normalization repairs malformed records; a parse failure falls back to the
  initial sample data. IndexedDB failures fall back to localStorage.
- Separate UI key: `paisaleaf:sidebar:v1` stores sidebar collapsed state. It is not
  part of `AppData`.
- Write failures (private mode, quota) are caught; the session continues but
  changes may not persist.

### 17.2 AppData schema (version 2)

```ts
interface AppData {
  version: number                 // currently 2
  createdAt: string               // ISO timestamp
  transactions: Transaction[]
  expenseCategories: Category[]
  incomeCategories: Category[]
  paymentMethods: PaymentMethod[]
  budgets: Record<string, MonthlyBudget> // key: financial YYYY-MM
  settings: AppSettings
  profile: UserProfile
  backup: BackupMeta
}

interface Transaction {
  id: string
  type: 'income' | 'expense'
  name: string
  date: string                    // YYYY-MM-DD local
  amount: number                  // positive, 2dp
  categoryId: string
  paymentMethodId: string
  notes: string
  createdAt: string               // ISO
  updatedAt: string               // ISO
  sample?: boolean
}

interface Category {
  id: string
  name: string
  icon: string
  color: string
}

interface PaymentMethod {
  id: string
  name: string
  icon: string
}

interface MonthlyBudget {
  overall: number
  categories: Record<string, number>
  sample?: boolean
}

interface AppSettings {
  theme: 'light' | 'sand' | 'slate' | 'dark' | 'midnight'
  lastPaymentMethodId?: string
  lastCategoryByType?: {
    expense?: string
    income?: string
  }
}

interface UserProfile {
  name: string
  avatar: string                  // data:image/... or ''
  currency: 'INR'
  dateFormat: 'd-mmm-yyyy' | 'dd-mm-yyyy' | 'mm-dd-yyyy' | 'yyyy-mm-dd'
  defaultMonthlyBudget: number
  monthStartDay: number           // 1..28
}

interface BackupMeta {
  lastLocalAt?: string
  lastRestoreAt?: string
  lastLocalBytes?: number
  schedule?: 'manual' | 'daily' | 'weekly'
}
```

### 17.3 Relationships and integrity

- `Transaction.categoryId` must reference the category list matching
  `Transaction.type`.
- `Transaction.paymentMethodId` references `paymentMethods`.
- `MonthlyBudget.categories` keys reference expense category IDs.
- `budgets` keys follow the financial month start and use `YYYY-MM`.
- Category deletion remaps transactions and removes related budget keys.
- Payment-method deletion remaps transactions.
- Orphaned IDs are tolerated at render time: analytics uses an "Uncategorized"
  fallback category and an "Other" fallback payment method.
- `normalizeAppData()` validates nested records, repairs what it can, dedupes
  transaction IDs, and reports warnings.
- Backup validation is stricter and blocks structural errors before writing.

### 17.4 ID conventions

- User transactions: `tx-<uuid>` (or timestamp-random fallback).
- Expense categories: `exp-<uuid>`.
- Income categories: `inc-<uuid>`.
- Payment methods: `pm-<uuid>`.
- Default categories/methods use fixed IDs (`exp-food`, `inc-salary`,
  `pm-cash`, etc.).
- Sample transactions use `sample-<month>-<counter>` and `sample: true`.

IDs are opaque strings. Do not infer meaning from prefixes other than for
debugging; use the `sample` flag for sample status.

---

## 18. Business rules and financial calculations

### Totals

```
income  = sum(amount where type = 'income')
expense = sum(amount where type = 'expense')
net     = income − expense
```

Dashboard "Net cash flow" uses all transactions. Monthly cards use only the
selected financial month.

### Savings rate

```
savingsRate = income > 0 ? ((income − expense) / income) × 100 : 0
```

The helper clamps the lower bound at −999 to avoid absurd display values. A
negative rate means spending exceeded income.

### Months

- A financial month key is `YYYY-MM` of the month in which the period starts.
- With `monthStartDay = 1`, keys equal calendar months.
- With a later start day, dates before that day belong to the previous key.
- `financialMonthStart` / `financialMonthEnd` compute the actual date range.
- `monthsBack(end, count)` returns the count months ending at `end`, inclusive.

### Budget status

```
percent = budget > 0 ? (spent / budget) × 100 : 0
over    if percent ≥ 100
warning if percent ≥ 80 and < 100
good    if budget > 0 and percent < 80
unset   if budget ≤ 0
```

### Percent change

```
if previous === 0: 0 when current === 0, otherwise null (interpreted as "new")
else: ((current − previous) / previous) × 100
```

Display helpers treat |change| < 0.5% as "Same as previous month".

### Days left and elapsed

- `daysElapsedInFinancialMonth` counts completed days including today, 0 before
  the period, and the full month after it.
- `daysLeftInFinancialMonth` is non-zero only for the current financial month.

### Balance series

For each month in the range, closing balance = sum of all transactions up to and
including that month (`income − expense`). Used for the dashboard sparkline.

### Rounding and formatting

- Amounts are rounded to two decimals on write.
- `formatINR` uses `Intl.NumberFormat('en-IN', 'INR')`; integers show no paise,
  values with paise show two decimals.
- `formatCompactINR` uses Indian compact units: `k`, `L` (lakh), `Cr` (crore).
- `formatSignedINR` uses `+` for income and `−` for expense.
- Negative net values render with `data-negative` styling (red).

### Ordering

Transactions sort by date descending, then `createdAt` descending. History groups
follow that order.

### Budget copy

Copying from month A to month B overwrites B's overall and category maps with
A's values and marks the result non-sample. It does not preserve B's existing
limits.

### Sample clearing

`clearSampleData` removes transactions with `sample === true` and budgets with
`sample === true`. It never removes user-created records. Editing a sample
transaction sets `sample: false`, so it survives clearing. Editing a sample
budget (including deleting a category that had a limit in it) marks that month's
budget non-sample.

### Reset

"Erase all data" creates a fresh empty data set: no transactions, no budgets,
default categories and payment methods, new `createdAt`, and the previous theme
and profile preserved. It does not re-create sample data.

### Merge

- Fingerprint = `type | date | amount.toFixed(2) | name.trim().toLowerCase() |
  categoryId`.
- Existing fingerprints and IDs are skipped or regenerated.
- Categories/methods match by ID first, then case-insensitive name.
- Budgets are filled only where the current month has no value.
- A missing profile name is adopted from the incoming backup; an existing name is
  never overwritten.

---

## 19. Functional requirements

### Implemented

1. Add income and expense transactions with name, date, amount, category,
   payment method, and notes.
2. Edit and delete transactions with confirmation.
3. Persist all data locally (IndexedDB + localStorage) and reload it after a
   refresh.
4. Separate income and expense categories with icons and colours.
5. Add, edit, and delete categories with safe reassignment.
6. Add, edit, and delete payment methods with safe reassignment.
7. Search transactions by name.
8. Filter by month, type, category, payment method, and date range.
9. View date-grouped history with daily net totals.
10. Set a per-month overall budget and per-category budgets.
11. Copy the previous month's budgets.
12. See progress, remaining amounts, and warning/over states.
13. View dashboard balance, monthly stats, budget status, category donut, smart
    insights, recurring payments, and recent transactions.
14. View reports for 6 or 12 months: insights, recurring, income vs expenses,
    category breakdown, payment mix, spending trend, and savings trend.
15. Switch months across Dashboard, Budgets, and Reports.
16. Switch among five themes; persist the choice.
17. See local storage usage and sample-record counts.
18. Clear sample data without deleting user records.
19. Erase all data with confirmation.
20. Use the app on desktop and mobile layouts.
21. Use the app without a backend or login.
22. Download and restore a complete JSON backup with validation, merge, and
    replace.
23. Export CSV and XLSX; import CSV/XLSX with mapping, preview, and duplicate
    detection.
24. Edit profile name, avatar, date format, default budget, financial month
    start, and appearance.
25. See local, rule-based spending, budget, savings, unusual-spending, and
    recurring insights.
26. Install the app, open the cached shell offline, and receive an update prompt.
27. Keep financial records in IndexedDB separate from the application cache.

### Partial

1. Cold-start offline loading relies on the verified Workbox precache but was not
   tested with networking disabled.

### Not implemented

1. Google Drive backup; planned in
   [google-drive-setup.md](google-drive-setup.md).
2. Multi-currency and exchange rates.
3. Accounts, transfers, opening balances, or reconciliation.
4. Attachments, receipts, or notes search.
5. Pagination/virtualisation for very large histories.
6. Automated tests, linting, CI, or a Git history in this folder.
7. Budget rollover or income budgets.

### Abandoned

None documented. Earlier copy stating that backup/restore was intentionally
outside the MVP has been replaced by the implemented feature; it was a scope
decision, not an abandoned build.

---

## 20. Non-functional requirements

### Privacy and locality

- No account, login, telemetry, analytics, ads, or bank connection.
- No runtime network requests in normal operation.
- Financial data stays in the browser.
- No cloud sync or Drive calls are present in the current build. The planned
  Google Drive backup is user-initiated and documented in
  [google-drive-setup.md](google-drive-setup.md).
- No external AI is used; insights are pure local rules.

### Reliability and data safety

- Mutations update the store and persist immediately to localStorage, then to
  IndexedDB.
- Destructive actions require confirmation.
- Sample data is never confused with user data; the `sample` flag is authoritative.
- Imports and restores validate and deduplicate before writing.
- Backup replace requires a second explicit confirmation.
- The service worker cannot clear financial data.
- Storage failures do not crash the app.

### Performance

- Analytics are computed with memoized helpers on each relevant screen.
- Charts resize with `ResizeObserver` and render inline SVG.
- The full transaction list renders without pagination; acceptable for typical
  personal volumes.
- XLSX is split into a dynamically imported chunk. The main bundle is ~773 KB
  uncompressed (208 KB gzip) and triggers Vite's chunk-size warning; no further
  code-splitting was added because the app shell is used on every route.
- Insights are pure and computed per render via `useMemo`; the ledger sizes this
  app targets are small.

### Accessibility

- Visible focus states, skip link, semantic landmarks.
- Focus-trapped modals with Escape/backdrop close and focus restore.
- ARIA labels/roles for navigation, toggles, tabs, dialogs, charts, and errors.
- Settings tabs use `role="tablist"`, `aria-selected`, and labelled panels.
- Import/restore alerts use `role="alert"`/status semantics.
- Reduced-motion support.
- Known gaps: 32px icon buttons, small uppercase labels, no formal contrast
  audit, limited screen-reader chart exploration.

### Responsive design

- Breakpoints at 1280, 1150, 1023, 760, and 520px.
- Desktop sidebar → mobile top bar + bottom nav at 1023px.
- Settings tabs collapse their descriptions and icons on narrow phones.
- Safe-area insets for notched phones.
- Minimum supported width 320px.
- Real-device testing is undocumented.

### Browser compatibility

- Requires a modern evergreen browser with ES2022, `ResizeObserver`,
  `color-mix()`, `100dvh`, IndexedDB, and CSS custom properties.
- Service workers require a secure context (localhost or HTTPS).
- No legacy browser support is configured.

### Maintainability

- TypeScript strict mode with unused checks.
- Shared design tokens in one stylesheet.
- Pure helpers isolated in `src/lib`.
- No automated tests, linting, CI, or Git history in this folder.

---

## 21. Current limitations and future enhancements

### Current limitations

1. **No cloud or Drive backup in the current build.** The Drive card and client
   code were removed on 2026-12-02; the replacement plan is in
   [google-drive-setup.md](google-drive-setup.md).
2. **Currency is INR-only.** No exchange-rate data is bundled.
3. **No accounts, transfers, reconciliation, or opening balances.** "Total
   balance" is net cash flow, not a bank balance.
4. **No attachments or receipts.**
5. **History search covers transaction names only.** (Global in-app Search
   covers transaction names, notes, categories, and pages.)
6. **No pagination/virtualisation** for very large histories.
7. **No automated tests, linting, or CI.**
8. **Silent persistence failures** on quota/private-mode errors; no user-facing
   quota warning yet.
9. **No formal accessibility/contrast audit or device test matrix.**
10. **No budget rollover or income budgets.**
11. **No undo.** Deletions rely on confirmation and are permanent.

### Longer-term candidates

- Automated tests and CI.
- Google Drive backup following
  [google-drive-setup.md](google-drive-setup.md).
- Cold-start offline testing across mobile browsers.
- Multi-currency with explicit rates.
- Account/opening-balance modelling and transfers.
- Pagination/virtualisation for large histories.
- Accessibility audit and larger touch targets.
- Budget rollover and forecasting beyond the current projection insight.
