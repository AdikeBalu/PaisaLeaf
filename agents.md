# PaisaLeaf — AI Agent Guide

PaisaLeaf (formerly Artha) is a single-user, local-first personal finance tracker for India. It is a
client-only React + TypeScript SPA with no backend, no authentication, and no
network calls. All financial records live in the browser.

This file is the entry point for any AI agent working on the project. Read it
before changing code, then read the documentation files that are relevant to
your task.

**Last updated:** 2026-12-04

## Current status

- The MVP described in [PLAN-1](<PLAN-1 Artha App MVP.txt>) is implemented and
  working: dashboard, transactions, categories, payment methods, budgets,
  reports, settings, sample data, and local persistence.
- The enhancements in [PLAN-2](<PLAN-2 Artha App Enhancements.txt>) are
  implemented as schema v2: backup/restore, CSV/Excel import-export, smart
  insights, user profile, PWA manifest/service worker, and IndexedDB storage
  (with a localStorage mirror).
- Google Drive backup is **not** in the current build. The Drive card and client
  code were removed on 2026-12-02 because asking users for an OAuth client ID is
  not viable. The WhatsApp-style replacement (baked-in client ID, daily/weekly/
  manual backup, account email) is planned in
  [docs/google-drive-setup.md](docs/google-drive-setup.md).
- There is no automated test suite. Verification is by TypeScript checking,
  production build, and manual browser testing.
- The project has no Git history in this folder, so exact historical dates and
  past bug reports are unavailable. Do not invent them.

Authoritative status: [docs/implementation-progress.md](docs/implementation-progress.md).

## Documentation map

| Document | Use it for |
| --- | --- |
| [agents.md](agents.md) | Workflow, architecture, coding rules, file map |
| [docs/specs.md](docs/specs.md) | Product behavior, data model, calculations, implemented vs planned |
| [docs/design.md](docs/design.md) | Visual system, components, layout, responsive behavior |
| [docs/implementation-progress.md](docs/implementation-progress.md) | Feature-by-feature status and chronological log |
| [docs/lessons.md](docs/lessons.md) | Verified pitfalls, architectural discoveries, past fixes |
| [docs/google-drive-setup.md](docs/google-drive-setup.md) | Planned Google Drive backup: one-time Google Cloud setup, WhatsApp-style UX, implementation phases, mobile/PWA risks |

Read `docs/lessons.md` and `docs/implementation-progress.md` before starting any
task. Read `docs/design.md` before UI work and `docs/specs.md` before changing
behavior or data.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | React 19.2 (function components, hooks) |
| Language | TypeScript 5.9, `strict`, `noUnusedLocals`, `noUnusedParameters` |
| Build | Vite 7.x (`^7.1.9`; 7.3.8 installed) + `@vitejs/plugin-react` |
| Icons | `@phosphor-icons/react` 2.1, wrapped by `src/components/Icon.tsx` |
| Font | `@fontsource-variable/manrope`, bundled locally |
| Styling | One global stylesheet: `src/styles.css` (CSS custom properties) |
| Routing | Hash routing, no router dependency |
| Persistence | IndexedDB (`paisaleaf`/`kv`/`ledger`) primary; `window.localStorage` (`paisaleaf:data:v1`) synchronous mirror (with `artha` fallback) |
| Charts | Hand-written responsive SVG in `src/components/charts.tsx` |
| Spreadsheets | `xlsx@0.18.5`, dynamically imported only for XLSX read/write |
| PWA | `vite-plugin-pwa@2.0.0` (Workbox `generateSW`, dev dependency) |
| Tests | None configured |

## Commands

```bash
npm install          # first run
npm run dev          # Vite dev server, port 5173
npm run build        # tsc --noEmit && vite build -> dist/
npm run preview      # preview the production build
npx tsc --noEmit     # fast type check without writing output
```

On Windows, `start-paisaleaf.bat` installs dependencies if needed and starts the dev
server on port **5178** with `--host --open`.

## Architecture in one screen

```text
src/main.tsx
  └─ App.tsx                    hash router + PWA notices
      └─ StoreProvider        AppData state + persistence (IndexedDB + localStorage)
          └─ UIProvider       selected month, global editor, confirm, toasts
              └─ AppShell     hash route -> page
                  └─ Layout   sidebar / mobile topbar / bottom nav
                      └─ page component
```

Key points:

- `StoreProvider` owns the entire `AppData` object (schema version 2). Every
  mutation uses `setData`; a `useEffect` writes the mirror to `localStorage`
  under `paisaleaf:data:v1` (plus `paisaleaf:data:v1:savedAt`) and a debounced write
  updates IndexedDB (`paisaleaf` / `kv` / `ledger`). At boot the newer `savedAt`
  wins; IndexedDB failures fall back to the localStorage copy.
- `normalizeAppData()` in `src/lib/validation.ts` repairs records on load
  (lenient by design). Backup/restore validation in `src/lib/backup.ts` is
  strict and reports row-level warnings before any write.
- `UIProvider` owns `selectedMonth`, the global `TransactionEditor` modal,
  promise-based `confirm()`, and the toast queue.
- `useTheme()` applies `data-theme` on `<html>` and updates the
  `meta[name="theme-color"]` tag.
- Pages communicate through the store/UI context. There is no server state, no
  data fetching, and no cloud sync in the current build. Google Drive backup is
  planned in `docs/google-drive-setup.md`; it is not wired into the app.
- `src/lib/*` contains pure helpers: dates, INR formatting, analytics,
  insights, validation, backup, CSV/XLSX import-export, avatar, IndexedDB,
  persistence, routes, themes.
- `src/components/*` contains shared UI. `src/pages/*` contains route screens.
- The service worker is generated by `vite-plugin-pwa` and precaches the app
  shell only; it never touches IndexedDB or localStorage.

## Folder map

```text
FinTrack 2 - OpenCode/
├─ agents.md                     ← you are here
├─ docs/
│  ├─ lessons.md
│  ├─ implementation-progress.md
│  ├─ design.md
│  ├─ specs.md
│  └─ google-drive-setup.md        planned Drive backup (not in the build)
├─ index.html                    app shell, meta tags, favicon
├─ package.json                  scripts and dependencies
├─ vite.config.ts                Vite config (port 5173) + VitePWA manifest/SW
├─ tsconfig.json                 strict TS config
├─ start-paisaleaf.bat           Windows launcher (port 5178)
├─ scripts/
│  └─ generate-icons.mjs         regenerates public/icons/*.png
├─ public/
│  ├─ favicon.svg
│  └─ icons/                     192, 512, maskable, apple-touch icons
├─ dist/                         production build (includes sw.js, manifest)
└─ src/
   ├─ App.tsx                    hash router + page switch + PWAStatus
   ├─ main.tsx                   React root + global CSS/font
   ├─ styles.css                 all design tokens and component styles
   ├─ types.ts                   AppData (v2) and domain types
   ├─ components/
   │  ├─ Layout.tsx              sidebar, mobile nav, More sheet
   │  ├─ Icon.tsx                Phosphor icon registry
   │  ├─ Modal.tsx               portal, focus trap, scroll lock
   │  ├─ TransactionEditor.tsx   add/edit/delete transaction modal
   │  ├─ BudgetEditor.tsx        monthly limit modal
   │  ├─ ConfirmDialog.tsx       alert dialog
   │  ├─ EmptyState.tsx          reusable empty state
   │  ├─ TransactionRow.tsx      transaction list row
   │  ├─ charts.tsx              donut, grouped bars, area, savings, sparkline
   │  ├─ PageHeader.tsx          page + section headers
   │  ├─ MonthSwitcher.tsx       previous/next month control
   │  ├─ ProgressBar.tsx         budget progress
   │  ├─ Toasts.tsx              toast renderer
   │  ├─ Logo.tsx                wordmark + leaf/rupee mark
   │  ├─ InsightCard.tsx         insight card + empty state
   │  ├─ BackupPanel.tsx         backup/restore & auto-backup UI (Settings tab)
   │  ├─ RestoreDialog.tsx       restore preview: merge / replace
   │  ├─ FileDrop.tsx            shared file picker drop zone
   │  ├─ ImportWizard.tsx        CSV/XLSX column mapping & import modal
   │  ├─ ProfilePanel.tsx        profile form (Settings Preferences tab)
   │  └─ PWAStatus.tsx           install/update/offline notices
   ├─ pages/
   │  ├─ Dashboard.tsx
   │  ├─ Transactions.tsx
   │  ├─ Budgets.tsx
   │  ├─ Reports.tsx
   │  ├─ Categories.tsx
   │  └─ Settings.tsx            two tabs: preferences / backup & restore
   ├─ store/
   │  ├─ StoreProvider.tsx       AppData state, mutations, IDB+localStorage
   │  ├─ UIProvider.tsx          global UI state
   │  └─ UIContext.ts            UI context types and hook
   └─ lib/
      ├─ data.ts                 defaults, sample data, clear-sample helpers
      ├─ validation.ts           lenient normalizeAppData (schema v2)
      ├─ storage.ts              localStorage mirror + savedAt helpers
      ├─ db.ts                   IndexedDB wrapper (paisaleaf/kv/ledger, artha fallback)
      ├─ backup.ts               backup envelope, strict validation, merge
      ├─ csv.ts                  CSV parse/serialize
      ├─ xlsx.ts                 XLSX read/write (dynamic import)
      ├─ import.ts               column guess, preview, dedupe, applyImport
      ├─ download.ts             file download helper
      ├─ avatar.ts               avatar file -> cropped data URL
      ├─ insights.ts             rule-based insights + recurring detection
      ├─ analytics.ts            totals, breakdowns, series, budget states
      ├─ date.ts                 local ISO dates and month helpers
      ├─ format.ts               INR formatting, parseAmount, capitalize
      ├─ pwa.ts                  iOS install detection and standalone checks
      ├─ routes.ts               route keys and hash helpers
      ├─ themes.ts               theme metadata
      └─ useTheme.ts             applies theme to the document
```

## Non-negotiable product rules

1. **Local-first.** Normal app usage must not require a network request. Do not
   add analytics, telemetry, cloud sync, external AI, or remote fonts without an
   explicit product decision.
2. **Preserve user data.** Never clear or overwrite transactions, categories,
   payment methods, or budgets without an explicit confirmation. "Erase all
   data" is the only destructive action and it already has a confirm dialog.
3. **Preserve sample-data semantics.** Sample records are marked with
   `sample?: true`. `clearSampleData()` removes only those records and sample
   budgets. Editing a sample transaction clears its `sample` flag. Never delete
   by ID prefix (`sample-*`) alone; respect the flag.
4. **Currency is INR.** All money display goes through `formatINR` or
   `formatCompactINR`. Do not hard-code `₹` in new components except where the
   existing amount field/symbol pattern is reused.
5. **Dates are local calendar dates.** Transactions store `YYYY-MM-DD` with no
   timezone. Use `parseISO` / `todayISO` / `monthKeyOf`; do not use
   `new Date('YYYY-MM-DD')`, which parses as UTC.
6. **Backward compatibility.** `AppData.version` is currently `2` (profile,
   remembered preferences, backup metadata added over v1). If the shape changes,
   bump the version and extend `normalizeAppData()` in `src/lib/validation.ts`
   so existing localStorage/IndexedDB data still loads. Never silently drop
   unknown user records.
7. **No duplicate business logic.** Use `src/lib/analytics.ts` for totals,
   breakdowns, budget states, and series. Use `src/lib/format.ts` for amounts.
   Use `src/lib/insights.ts` for insight/recurring rules.
8. **Destructive paths stay explicit.** Backup replace, import, merge, and
   erase-all all require an explicit user action and (for replace/erase) a
   confirmation. Never write imported or restored data before validation.

## Coding guidelines

- Follow the surrounding style: function components, typed props, local
  `useState`, `useMemo` for derived data, `useCallback` for store actions.
- Keep TypeScript clean. `npm run build` fails on unused locals/parameters.
- Use CSS custom properties and existing class patterns. Do not introduce
  Tailwind, CSS-in-JS, CSS modules, or a second global stylesheet.
- State styling uses `data-*` attributes (`data-active`, `data-state`,
  `data-selected`, `data-tone`), not ad-hoc conditional class strings where an
  existing pattern fits.
- Use the `Icon` wrapper and add new Phosphor icons to the `ICONS` registry in
  `src/components/Icon.tsx`. Category/payment choices come from
  `CATEGORY_ICON_OPTIONS` / `PAYMENT_ICON_OPTIONS`.
- Reuse `Modal`, `ConfirmDialog`, `EmptyState`, `PageHeader`, `SectionHeader`,
  `MonthSwitcher`, and `ProgressBar` rather than re-implementing them.
- Forms must show inline validation errors with `aria-invalid` and
  `aria-describedby`, matching `TransactionEditor`/`BudgetEditor`.
- Buttons must keep visible focus styles and accessible labels. Icon-only
  buttons need `aria-label`.
- Keep the visual language calm and minimal. New UI should look like it belongs
  in `docs/design.md`, not like a separate design system.
- Prefer small, focused changes. Do not refactor unrelated files or reformat
  large sections while implementing a feature.

## Workflow for a new task

1. Read [docs/implementation-progress.md](docs/implementation-progress.md) and
   [docs/lessons.md](docs/lessons.md).
2. Read the relevant parts of [docs/specs.md](docs/specs.md) and, for UI work,
   [docs/design.md](docs/design.md).
3. Inspect the actual files involved before planning. The docs describe the
   code, but the code is the source of truth.
4. Decide whether the change touches persisted data. If yes, plan migration and
   validation first.
5. Implement the smallest coherent change. Preserve existing behavior and data.
6. Verify:
   - `npx tsc --noEmit`
   - `npm run build` (when the change is complete)
   - Manual flows for add/edit/delete, month switching, budget updates, theme
     switching, and reload persistence.
   - Mobile width check (≤1023 px) and desktop width check.
7. Update documentation (see below).

## Debugging checklist

- **Data missing after reload:** inspect `localStorage['paisaleaf:data:v1']` and the
  `normalizeAppData()` fallback in `src/lib/validation.ts` (wired through
  `src/lib/storage.ts`). A parse error silently falls back to sample data.
- **Saved but not visible:** check the selected month (`UIProvider`) and
  `financialMonthKey(tx.date, profile.monthStartDay)`. Dashboard/Reports/Budgets
  are month-scoped, and a non-default financial start day shifts bucketing.
- **Theme not applied:** check `data-theme` on `<html>`, the theme key in
  `AppData.settings.theme`, and `THEMES` in `src/lib/themes.ts`.
- **Route blank/wrong:** hash routes are declared in `src/lib/routes.ts` and
  switched in `src/App.tsx`; unknown hashes fall back to dashboard.
- **Chart not resizing:** charts depend on `ResizeObserver` in
  `src/components/charts.tsx`; a zero-width parent yields the fallback width.
- **Amount wrong:** `parseAmount()` strips non-numeric characters and rounds to
  two decimals. Dates are not parsed by the amount helper.
- **Modal focus/escape issues:** `src/components/Modal.tsx` owns focus trapping,
  Escape handling, and body scroll locking. Do not add a second global keydown
  handler for the same modal.
- **Restore/import did nothing:** `src/lib/backup.ts` validation is strict;
  structural errors block the write and the dialog shows the reason. Row-level
  problems are warnings only. Check that the file is a JSON backup envelope
  (`app: 'paisaleaf'` or `'artha'`) or a CSV/XLSX with a header row.
- **Duplicate rows on re-import:** duplicates are fingerprinted by
  `type|date|amount|name|categoryId`. They are skipped by design; the summary
  shows the duplicate count, not an error.
- **Insight missing:** insights are pure rules in `src/lib/insights.ts` with
  data-sufficiency gates (e.g. ≥8 expenses for weekday patterns, ≥3 months for
  recurring, current month for projection/daily allowance). Sparse months
  legitimately produce fewer cards.
- **IndexedDB vs localStorage mismatch:** boot compares `paisaleaf:data:v1:savedAt`
  with the IndexedDB `savedAt` and uses the newer copy. A stale IndexedDB write
  can look like a lost edit until the next write lands.
- **PWA update not appearing:** service-worker registration is production-only.
  Run `npm run build && npm run preview`; dev will never register a worker.
- **iOS install hint missing or stuck:** it depends on user agent, touch points,
  and standalone mode, and dismissal is stored under
  `localStorage['paisaleaf:pwa:ios-install-dismissed']` (outside `AppData`). Clear
  that key to see it again; Chromium browsers get the install prompt instead.
- **React StrictMode:** development mounts effects twice. Persistence writes are
  idempotent; do not treat duplicate effect runs as data duplication.

## Testing and verification notes

There is no test runner, no lint script, and no CI. Use:

```bash
npx tsc --noEmit
npm run build
```

Then manually verify in a browser:

- Add, edit, and delete an income and an expense.
- Reload and confirm persistence.
- Switch months and confirm dashboard/report totals change.
- Set an overall budget and a category budget; check warning/over states.
- Delete a category/payment method in use and confirm reassignment.
- Clear sample data; confirm user records survive.
- Switch all five themes and reload.
- Resize to mobile and confirm bottom navigation, sheet modals, and safe-area
  padding.
- Backup: download JSON, restore with merge (duplicates skipped), restore with
  replace (second confirmation), and open an invalid file (error, data intact).
- Export CSV and XLSX; import a CSV with an invalid row and re-import it to
  confirm duplicate detection.
- Check insight cards on a month with data, a partial month, and an empty month.
- Profile: change name/date format/default budget and confirm they persist.

Do not claim a feature is complete based only on the presence of UI. Verify the
underlying behavior and persistence.

## When to update each document

| Change | Update |
| --- | --- |
| Feature built, partially built, or abandoned | `docs/implementation-progress.md` (status + log + counts) |
| Bug fixed or reusable pitfall discovered | `docs/lessons.md` (Problem / Root cause / Solution / Lesson) |
| Visual system, layout, component, or responsive behavior changes | `docs/design.md` |
| Product behavior, data model, validation, or calculations change | `docs/specs.md` |
| Workflow, commands, architecture, or folder structure changes | `agents.md` |

Append to chronological logs; do not rewrite history. Keep entries short,
specific, and verifiable. Update "Last updated" dates.

## Known constraints and unknowns

- No Git repository, issue tracker, or historical changelog is available in this
  folder. Historical dates and incidents are unknown and must not be invented.
- No automated tests exist; regression risk is managed manually.
- Persistence is IndexedDB-first with a localStorage mirror, both under keys that
  still say `v1`. The schema is v2. A future migration must keep both copies
  readable and preserve existing records.
- The PWA service worker precaches the shell, and offline cold-start loading
  was verified in the browser on 2026-12-03.
- Google Drive backup is not in the current build. The previous
  client-ID-gated card and `src/lib/drive.ts` were removed on 2026-12-02. The
  planned replacement requires one PaisaLeaf-owned client ID baked into the release;
  see [docs/google-drive-setup.md](docs/google-drive-setup.md).
- There is no multi-currency support. The ledger is INR-only because no
  exchange-rate data is bundled.
- There is no "accounts" model: the dashboard's "Net cash flow" is all-time
  income minus expenses, not a bank balance, and backups carry transactions,
  categories, payment methods, budgets, settings, and profile — not accounts.
- Device testing across real Android/iOS/tablet hardware is undocumented.
- The main JS chunk is ~773 KB uncompressed (208 KB gzip), which triggers Vite's
  chunk-size warning; XLSX is split out, but the app shell is loaded on every
  route.
