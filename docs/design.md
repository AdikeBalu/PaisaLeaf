# Design System and UX Reference

**Last updated:** 2026-12-04

This document describes the **currently implemented** visual design of PaisaLeaf.
It is based on `src/styles.css`, the React components, and the existing UI. It
covers both the original MVP screens and the PLAN-2 additions that are now built.

Related: [agents.md](../agents.md) · [specs.md](specs.md) ·
[implementation-progress.md](implementation-progress.md) ·
[lessons.md](lessons.md)

Sources of truth:

- Design tokens, themes, layout, components: `src/styles.css`
- Shared UI: `src/components/*`
- Screens: `src/pages/*`
- Shell/navigation: `src/components/Layout.tsx`
- Route structure: `src/lib/routes.ts`, `src/App.tsx`
- Theme metadata: `src/lib/themes.ts`, `src/lib/useTheme.ts`
- Insights and recurring UI: `src/lib/insights.ts`, `src/components/InsightCard.tsx`
- Backup/import UI: `src/components/BackupPanel.tsx`, `RestoreDialog.tsx`, `ImportWizard.tsx`
- Profile UI: `src/components/ProfilePanel.tsx`
- PWA notices: `src/components/PWAStatus.tsx`, `vite.config.ts`

## 1. Design direction

PaisaLeaf is a calm, premium, editorial-feeling personal finance app. The interface
is deliberately quiet: warm paper backgrounds, white cards, green ink, restrained
accents, generous spacing, and one bundled humanist sans-serif. Financial numbers
carry the visual weight; chrome stays out of the way.

Key characteristics:

- **Warm minimalism**, not a cold dashboard. Light (soft beige and sage teal) is
  the default, with a Dark (stone gray and sage teal) alternative.
- **Green as the primary money colour**, red for expenses/danger, amber for
  budgets nearing a limit.
- **Soft physicality**: 1px borders, subtle shadows, rounded 18px cards, and
  gentle hover lifts on interactive cards.
- **Editorial typography**: tight tracking on large numbers and titles, small
  uppercase labels for metadata, short helper sentences.
- **Local-first trust cues**: "On this device", shield icons, storage-size notes,
  and copy that explicitly says no account or cloud.
- **Mobile-first navigation**: a full sidebar on desktop, a top bar plus bottom
  navigation on phones, and bottom-sheet modals on small screens.

## 2. Colour system

All colours are CSS custom properties on `:root`, with overrides per
`[data-theme]`. Components should use tokens, never raw hex values, except for
data-driven category colours.

### Core light tokens (`:root`)

| Token | Value | Usage |
| --- | --- | --- |
| `--bg` | `#F4EEE1` | App background (soft beige) |
| `--bg-elevated` | `#FAF5EA` | Sidebar background |
| `--card` | `#FFFDF7` | Cards, modals, inputs |
| `--card-soft` | `#F7F0E3` | Hover fills, subtle panels |
| `--ink` | `#292318` | Primary text |
| `--ink-2` | `#4B4230` | Secondary strong text |
| `--muted` | `#786B53` | Descriptions, metadata |
| `--faint` | `#9B8C71` | Footnotes, tertiary labels |
| `--line` | `#E7DCC8` | Default borders/dividers |
| `--line-strong` | `#D9CCB4` | Emphasised borders |
| `--green` | `#3B6959` | Primary accent, income |
| `--green-strong` | `#2C5245` | Active nav text |
| `--green-soft` | `#E4EFEA` | Success chips |
| `--green-tint` | `#EDF5F1` | Active nav/icon backgrounds |
| `--lime` | `#CCE3D8` | Highlights on dark hero |
| `--red` | `#B04A3C` | Expenses, danger |
| `--red-soft` | `#F9ECE7` | Danger/expense chips |
| `--amber` | `#9A651C` | Budget warnings |
| `--amber-soft` | `#F8EFDB` | Warning chips |
| `--focus` | `#427564` | Focus outline |
| `--hero` / `--hero-2` | `#243A32` / `#182822` | Balance/hero and toasts |
| `--hero-ink` | `#F4F8F6` | Text on dark hero |
| `--hero-muted` | `rgba(244,248,246,.65)` | Secondary text on hero |
| `--hero-line` | `rgba(244,248,246,.15)` | Dividers on hero |
| `--primary-bg` | `#3B6959` | Primary button |
| `--primary-ink` | `#F6FAF8` | Primary button text |
| `--danger-bg` | `#A94038` | Destructive button |
| `--logo-mark-bg` / `--logo-mark-fg` | `#243A32` / `#CCE3D8` | Logo mark container & leaf |
| `--success`/data colours | category palette | Charts and category icons |

### Shape, depth, and layout tokens

| Token | Value |
| --- | --- |
| `--radius-card` | `18px` |
| `--radius-control` | `12px` |
| `--radius-pill` | `999px` |
| `--sidebar-w` | `300px` (collapsed: `96px`) |
| `--maxw` | `1240px` |
| `--shadow-sm` | 1px ambient + 1px contact |
| `--shadow` | 1px ambient + 12px/32px soft lift |
| `--shadow-lg` | 24px/70px modal lift |
| `--edge` | inset white highlight on cards |

### Category palette

Ten muted, natural colours in `CATEGORY_COLORS` (`src/lib/data.ts`):
`#2F7D5B`, `#C56B5A`, `#7C9CB0`, `#B58B5A`, `#8A7BB8`, `#5FA8A0`, `#C98D9B`,
`#6E8B6B`, `#D29A5B`, `#8C9A8F`.

Category tiles use the category colour for the icon and a
`color-mix(in srgb, <color> 13%, transparent)` background. In dark themes,
data-coloured icon tiles and donut segments receive
`filter: brightness(1.16) saturate(1.04)` so colours stay legible.

## 3. Themes

Two themes are implemented (`src/lib/themes.ts`) and toggled via the sidebar
and mobile top bar. The theme key is persisted in `AppData.settings.theme`;
`useTheme()` writes `document.documentElement.dataset.theme` and updates the
`<meta name="theme-color">` value.

| Key | Label | Character | Theme colour |
| --- | --- | --- | --- |
| `light` | Light | Soft beige and sage teal (default) | `#F4EEE1` |
| `dark` | Dark | Stone gray and sage teal | `#1B1D1F` |

Dark theme adjusts more than backgrounds: surfaces shift to stone gray
(`#1B1D1F` / `#24272A`), primary buttons become mint-teal (`#7AD1B5`) with dark
ink (`#0A1F18`), shadows deepen, chart tracks darken (`#32363B`), and the logo
mark inverts (`--logo-mark-bg: #C4EBDD`, `--logo-mark-fg: #19201E`).

## 4. Typography

- **Family:** Manrope Variable (`@fontsource-variable/manrope`), bundled locally.
  Fallback stack: `'Manrope Variable', 'Segoe UI', system-ui, -apple-system,
  sans-serif`.
- **Body:** 15.5px, line-height 1.5, `-webkit-font-smoothing: antialiased`.
- **Numerals:** financial values use tabular numerals
  (`font-variant-numeric: tabular-nums`) and tight negative tracking.

| Role | Size / weight | Notes |
| --- | --- | --- |
| Page title | 33px / 760 | `-0.04em` tracking; 28.5px ≤760px |
| Page description | 14.5px / 400 | Muted, max 62ch |
| Section title | 16.5px / 750 | `-0.02em` |
| Card title | 15.5px / 750 | `-0.02em` |
| Card subtitle | 12.5px / 400 | Muted |
| Hero balance | clamp(37.5px, 4.6vw, 55px) / 760 | Tabular, `-0.055em`; 9.9vw cap on phones |
| Stat value | 28.5px / 760 | 24px at ≤760px |
| Body / transaction name | 15.5px / 650 | Names use 14px |
| Field label | 12px / 700 | Ink-2 |
| Metadata / helper | 11–12.5px | Muted |
| Uppercase label | 10.5–11.5px / 700–750 | `0.08–0.13em` tracking |

Text hierarchy relies on weight and colour more than size. The wordmark is
wordmark `PaisaLeaf` at 23px/800 with `-0.055em` tracking; the tagline is uppercase
`know where it goes` at 10px/700.

## 5. Spacing and layout

- Page container: max-width 1240px, centred.
- Desktop page padding: `34px 36px 60px`; 1280px and below: `30px 28px 56px`.
- Tablet/mobile page padding: `22px 20px calc(96px + safe-area)`.
- Small phone: `20px 16px calc(92px + safe-area)`.
- Base grid gap: 16px; card padding: 20–24px; settings cards 22px.
- Rounded corners: 18px cards, 20px modals, 12px controls, 999px pills.
- Dividers are 1px `--line`; sections are separated by whitespace rather than
  heavy borders.
- Grid items use `min-width: 0` so long labels/donut legends cannot force
  horizontal overflow.

Major desktop grids:

| Area | Columns |
| --- | --- |
| Dashboard hero | `1.55fr 1fr` |
| Dashboard stats | 3 equal columns |
| Dashboard lower | `1fr 1.4fr` |
| Dashboard insights | `1.55fr 1fr` |
| Dashboard insight cards | 3 equal (Reports full list: 2 equal) |
| Reports summary | 4 equal items in one card |
| Reports pair | `1.05fr 0.95fr` |
| Categories | 3 equal columns |
| Settings | 2 equal columns; appearance spans full width |
| Settings tabs | 3 equal tabs |

## 6. Navigation and app shell

### Desktop (≥1024px)

- Fixed left sidebar, 300px wide, `--bg-elevated`, right border.
- Brand row: leaf/rupee logo mark, lowercase wordmark, optional tagline, and a
  collapse button.
- Collapsed state: 96px rail with icons only. Persisted separately in
  `localStorage['paisaleaf:sidebar:v1']`.
- Navigation groups:
  - **Money:** Dashboard, Transactions, Budgets, Reports.
  - **Manage:** Categories, Settings.
- Active item: green-tinted gradient background, green text, inset green border.
- Bottom of sidebar: theme toggle and "PaisaLeaf · v2.0".
- Main content is offset by `--sidebar-w`; the page fades/slides in on route
  change.

### Tablet/mobile (≤1023px)

- Sidebar is hidden; a 60px sticky top bar shows the logo and theme toggle.
- Fixed bottom navigation: Home, History, centre "Add" FAB, Reports, More.
- Centre Add button: 42px raised circle with a card-coloured ring and shadow.
- "More" opens a bottom sheet with Budgets, Categories, and Settings, each with
  an icon, label, description, and chevron; footer repeats the local-data note.
- Page content gets bottom padding so the nav never covers it; safe-area insets
  are respected.

### Routing

Hash-based routes (`#/dashboard`, `#/transactions`, `#/budgets`, `#/reports`,
`#/categories`, `#/settings`). Unknown routes fall back to Dashboard. The
document title updates to `<Page> · PaisaLeaf`.

## 7. Core components

### Cards

`.card`: white/elevated surface, 1px border, 18px radius, 20px padding, soft
shadow, inset top highlight. Cards are the default content container. Interactive
cards (`.category-card`, `.cat-budget`, `.nav-sheet-link`,
`.settings-row--link`) lift 2px and gain a stronger shadow on hover.

### Buttons

| Class | Appearance |
| --- | --- |
| `.btn-primary` | Green gradient, light ink, subtle top highlight; lifts on hover |
| `.btn-secondary` | Card background, strong border, ink-2 text |
| `.btn-ghost` | Text-only, muted; soft fill on hover |
| `.btn-danger` | Red fill, light text |
| `.btn-ghost-danger` | Red text; red-tinted hover |
| `.btn-sm` | 32px height, 12.5px text |
| `.btn-block` | Full width |

Buttons are 40px tall with 12px radius. Active states translate down 1px.
Disabled states drop to 42% opacity.

### Icon buttons

32×32px, transparent, 9px radius, muted icon; hover fills with `--card-soft`.
Danger variant uses red tint. Used for edit/delete, close, month arrows, search
clear, and the theme toggle (36px variant).

### Form controls

- Inputs are 40px+ tall, card background, 1px border, 12px radius; focus uses a
  green outline/ring.
- Labels are 12px/700; helper text 11px; errors are red with
  `aria-invalid`/`aria-describedby`.
- The amount field is a dedicated 52px control with a ₹ prefix and 22px bold
  tabular number.
- Segmented controls (`.segmented-control`) use a 3px inset track, 30px options,
  and a green-tinted active state.
- Type toggle: two equal options; active expense is red-tinted, active income is
  green-tinted.
- Category picker: responsive grid of tiles with icon, label, and check badge;
  selected tiles use the category colour.
- Payment picker: pill buttons with icon + name.
- Icon picker: dense grid of 18–19px Phosphor icons; selected option uses the
  green tint and accent text.
- Colour picker: 10 circular swatches with a check on the selected colour.

### Modals

- Rendered through a portal into `document.body`.
- Desktop: centred panel, width 560px default; 640px transaction editor, 580px
  category editor, 460px compact dialogs.
- Backdrop: dark translucent with 3px blur; darker in dark themes.
- Panel: card surface, 20px radius, large shadow, max height
  `calc(100dvh - 48px)`, internal scroll.
- ≤760px: panels become bottom sheets, full width, 92dvh max, 20px top corners,
  slide-up animation, safe-area padding in the footer.
- `Modal` traps focus, focuses `[data-autofocus]` or the first focusable element,
  closes on Escape/backdrop click, and locks body scroll.

### Confirm dialog

Alert dialog with an icon tile (green info or red trash), title, description,
Cancel, and a primary/danger confirm button. Cancel is focused by default for
safety.

### Toasts

Fixed bottom-centre stack, max 420px wide, dark green hero surface, light text,
large shadow, tone-coloured icon (green/red/blue). Auto-dismiss after 4.2s with a
manual close button. On mobile the stack sits above the bottom navigation.

### Empty states

`EmptyState` has a green-tinted rounded icon tile, title, short copy, and an
optional secondary action. Two layouts:
- Default: centred vertical block with generous padding.
- `compact`: horizontal row used inside dashboard/report cards.

### Progress and status

- Progress track: pill, inset shadow, `--chart-track` background.
- Fill: green gradient; amber at warning; red when over.
- Status chips: pill-shaped, green (`good`), amber (`warning`), red (`over`), or
  neutral (`unset`).

### Month switcher

A bordered pill with previous/next arrows and a centred month label. Current
month shows an uppercase "This month"; other months show an underlined
"Back to today" action.

### Insight cards

`InsightCard` is a compact, toned card with a leading status icon, an uppercase
tone label ("Working well", "Worth a look", "Needs attention", "Pattern"), an
optional right-aligned metric, a bold title, one-line detail, an optional
suggestion sentence, and a text action with a chevron. Tones tint the icon tile
(green, amber, red, neutral) through `data-tone`; `data-category` is carried for
styling. The dashboard uses the `compact` variant to fit three cards.

### Recurring list

Rows pair a small date tile (day + short month) with the payment name, "seen in N
months · confidence" metadata, and the average amount. An empty state explains
that repeats appear after three different months.

### Settings tabs and panels

Settings uses a three-tab header (`role="tablist"`) with label, short
description, and a small icon tile. Tabs are component state, not routes.

- **Preferences:** theme preview cards, budget/currency rows, category links, and
  payment-method management.
- **Backup & import:** stacked cards for local backup, restore, spreadsheet
  export/import, sample data, and erase-all. Inner rows use the shared
  `settings-row` pattern; file actions use secondary/primary buttons.
- **Profile:** a form card with an avatar preview and change/remove actions, then
  name, date format, default budget, and financial-month-start fields, plus a
  currency note and an appearance row with a "Change" button that switches to
  Preferences.

### Restore and import dialogs

Both are wide modals rendered through `Modal`. The **restore preview** shows a
summary grid of transaction/category/method/budget counts, a warning list, and two
explicit actions ("Merge into this ledger" and "Replace everything") with a
second confirmation for replace. The **import wizard** opens after a file is
chosen or dropped: it shows "Match your columns" selects for date, name, amount,
type, category, payment method, and notes, a live summary of ready, duplicate, and
skipped rows, a scrollable row preview, and a footer action labelled
"Import N transactions" that is disabled when nothing is ready. Errors and
duplicate notices use inline alert styling, not toasts.

### PWA notices

A fixed, stacked notice rail at the top right (bottom above the navigation on
phones; `role="status"`, `aria-live="polite"`) holds five possible items: an
offline pill ("PaisaLeaf still works"), a new-version prompt with Reload, an
"open offline" confirmation with dismiss, an install prompt with Install, and an
iOS install hint ("tap Share, then Add to Home Screen") with a dismiss button.
Each is a slim pill on the dark hero surface with a 16px icon and `data-tone`
for muted/update/ready/install accents. Only one action is offered per notice.
## 8. Dashboard layout

1. **Page header:** greeting/title, month-scoped description, desktop-only
   search button, month switcher, and a desktop-only `+ Transaction` button.
2. **Hero grid:**
   - **Balance card** (left, 1.55fr): dark green radial/linear gradient with two
     decorative orbit rings, "Net cash flow" label, tracked-months chip, large
     all-time net amount, net-this-month and savings-rate stats, and a lime
     sparkline. The sparkline hides on phones.
   - **Monthly budget card** (right): percent used, status chip, spent vs limit,
     progress bar, remaining/over amount, days-left label, and an attention note
     for the most strained category. With no budget, it becomes an empty state
     with a "Set a monthly budget" action.
3. **Stat grid:** Income, Expenses, Savings cards, each with a tinted icon,
   uppercase label, large value, and month-over-month delta text.
4. **Insights grid:**
   - **Smart insights** (left, 1.55fr): section header with an "All insights" link,
     three compact insight cards in a 3-up grid, and a compact empty state that
     distinguishes "nothing recorded this month" from "no strong pattern yet".
     Partial months use a header note that comparisons are against the same point
     last month.
   - **Upcoming recurring** (right): up to three repeat payments with a next-date
     tile, name, months-seen/confidence metadata, and average amount; empty copy
     explains the three-month threshold.
5. **Lower grid:**
   - **Where it went:** section header with Reports link, interactive donut of
     top expense categories, legend with amounts/percentages.
   - **Recent transactions:** five latest rows with category icon, name,
     category/method metadata, signed amount, date, and edit action.

## 9. Transaction entry experience

The transaction editor is a global modal opened from the dashboard, history
page, bottom-nav Add button, and empty states.

Layout order:

1. Header with title/subtitle and close button.
2. Income/expense toggle.
3. Form:
   - Full-width **Name** field, autofocused.
   - **Amount** field with ₹ symbol and numeric input mode.
   - **Date** field defaulting to today.
   - Full-width **Category** tile grid, ordered by usage for the active type.
   - Full-width **Payment method** pills.
   - Full-width optional **Notes** textarea.
4. Footer: Delete and Duplicate (edit mode) or "Saved on this device only"
   (new), then Cancel and the primary Add/Save action.

Validation is inline. Amount inputs use `inputMode="decimal"`, so phones show a
numeric keypad. New transactions preselect the last payment method and the last
category used for that type (stored in `settings.lastPaymentMethodId` and
`settings.lastCategoryByType`); when none is remembered, the first available
option is used. Categories are sorted by how often they have been used for the
active type, so frequent choices sit in the first row; equal counts keep the
stored order to avoid a shifting grid.

On mobile, the modal becomes a bottom sheet and the footer actions become a
two-button row, with delete/hint above.

## 10. Charts and data visualisation

Charts are hand-built responsive SVG components, not a charting library. They
observe container width with `ResizeObserver` and use viewBox scaling.

| Component | Visual |
| --- | --- |
| `DonutChart` | 200×200 donut with 24px ring, small segment gaps, centre total/label, hover/focus/click segment activation, dimmed non-active segments, legend with amount and percent |
| `IncomeExpenseChart` | Grouped bars for income (green) and expenses (red), horizontal grid lines, INR axis labels, highlighted selected month |
| `TrendChart` | Smooth area + line chart with gradient fill, optional colour (red for spending), points and labels |
| `SavingsChart` | Bars above/below a zero baseline for positive/negative monthly savings |
| `Sparkline` | Small smooth area line for the balance card, no axes |

Chart text uses muted/chart tokens; category colours drive donut slices. On
narrow widths, axis margins shrink and labels thin out. Charts include
`role="img"` and descriptive `aria-label`s; donut segments are keyboard
focusable with per-slice labels.

## 11. Reports layout

1. Page header with month switcher.
2. Four separate summary cards (4-column grid on desktop, 2×2 card grid on
   tablet/mobile): income, expenses, savings, savings rate, each with a tinted
   icon and delta or explanatory line.
3. **Smart insights:** collapsible card (expanded by default) with the full
   sorted list in a two-column card grid, partial-month note, and compact empty
   state.
4. **Recurring payments:** collapsible card (expanded by default) with a table
   showing name, average amount, months seen, last date, and next likely date;
   the header shows the total monthly repeat cost.
5. Two-column grid: category breakdown donut and payment-method mix.
6. Range toolbar: 6/12-month segmented control and range label, positioned above
   the multi-month charts.
7. Income vs expenses chart card.
8. **Monthly trends:** merged full-width card with a `Spending` / `Savings`
   segmented control that switches between the monthly spending trend (`Avg`)
   and monthly savings trend (`Saved`).

Each chart card falls back to a compact empty state when the selected range has
no data.

## 12. Budgets and categories layouts

- **Budgets:** overall budget card with large amount, status chip, percent used,
  progress bar, three metrics (spent/remaining/month state), and a category
  allocation aside showing allocated vs unallocated and a "copy previous month"
  action. Category budgets include a sort dropdown and grid/list toggle in the
  section header, and appear as state-coloured cards (3-column grid by default,
  or single-column list with compact padding) with icon, spent, limit, percent,
  progress, and remaining/over. Unbudgeted categories appear in
  a clickable list; each row can show "· Suggested ₹X" when three months of
  history support one.
- **Budget editor suggestion:** below the limit field, a tinted panel with a
  sparkle icon, the uppercase label "Suggested from your history", the average
  sentence, and a secondary "Use ₹X" button that fills the field. It stacks
  vertically under 520px and never saves on its own.
- **Categories:** expense/income segmented tabs with a grid/list toggle on the
  right of the toolbar, a responsive 3-column card grid (or a stacked row list
  with the same name, meta and actions), sorted alphabetically by name, each item
  showing icon, name, transaction count/total, edit/delete actions, and a dashed
  "New category" tile/row. The editor modal previews the icon/name/colour before
  saving.

## 13. Settings layout

Settings is a two-tab screen: **Preferences** and **Backup & import**. The tab
header is capped at `max-width: 50%` on desktop (`100%` at `≤760px`) with an icon
tile and label; the active tab is outlined/tinted green with `aria-selected`.

### Preferences tab

Full-width stacked cards:

- **Profile** (full width): avatar (photo or first-letter fallback), name, date
  format, default monthly budget, and financial month start day.
- **Payment methods** (full width): responsive inline card grid (`auto-fit`, 1
  column at ≤520px) showing icon, name, edit/delete actions (without
  transaction counts), and an add action.
- **About:** dark hero card with logo mark, name, and description.

### Backup & restore tab

Single-column stack (`.backup-stack`):

- **Backup & Restore card:** Combined card with a `.backup-subsection` divider.
  Top **Backup** section shows a 3-metric summary (`Transactions`, `File size`,
  `Last local backup` — fit-content on desktop, key-value list at `≤760px`),
  `JSON` / `CSV` / `XLSX` format selector with bold dynamic note above the
  download action on mobile, and **Auto backup** (`Manual` / `Daily` / `Weekly`,
  `Last 3 saved` with Download/Restore rows). Bottom **Restore** section holds
  the JSON dropzone (`Drop here` / `Up to 25 MB`).
- **Data & Privacy card:** Bold bulleted device-storage note, clear-sample
  action, and erase-all action with confirmation.
  budget, financial-month start day, currency note (INR fixed, no exchange
  rates), and an appearance row whose "Change" action switches to Preferences.

### Modals

Payment-method editor, budget editor, transaction editor, restore dialog, and
import wizard open as modals from their respective panels.

## 14. Motion

- Page entry: fade + 6px rise, 280ms ease-out.
- Modal backdrop: 150ms fade; panel: 220ms rise/scale.
- Mobile sheets: 240ms slide-up.
- Toasts: 220ms rise/fade.
- Progress bars animate width over 500ms.
- Interactive cards lift 2px; theme cards lift 4px and scale 1.02.
- Category/budget rows transition background, shadow, border, and transform.
- `prefers-reduced-motion: reduce` collapses all animation/transition durations to
  0.01ms and disables smooth scrolling.

Motion is intentionally subtle and never used to convey critical information.

## 15. Accessibility

Implemented:

- Skip link to `#main`.
- Visible 2px focus outline with 2px offset.
- Semantic landmarks (`aside`, `nav`, `main`, `header`) and labelled sections.
- Modal focus trap, Escape close, focus restore, and body scroll lock.
- `aria-modal`, `aria-labelledby`, `role="alertdialog"` for confirms.
- Form errors tied with `aria-invalid` and `aria-describedby`.
- `aria-pressed`, `aria-expanded`, `aria-current`, and `aria-selected` on toggles,
  tabs, filters, and navigation.
- Settings tabs use `role="tablist"`/`aria-selected` with labelled panels;
  restore/import results announce through `role="alert"` or `role="status"`.
- `aria-live` for the month label and toast region.
- Charts expose text alternatives; donut slices are keyboard focusable.
- Reduced-motion support.
- Colour is not the only signal: statuses also use text labels ("On track",
  "Almost there", "Over budget") and icons.

Known accessibility limitations:

- Many icon buttons are 32×32px, below the 44×44px touch-target guideline.
- Small 10–11px uppercase labels may be difficult for low-vision users.
- No explicit high-contrast mode beyond the five themes.
- Charts rely on custom SVG; screen-reader exploration is limited to labels and
  titles.
- Contrast was not formally audited.

## 16. Responsive behavior

| Breakpoint | Behavior |
| --- | --- |
| >1280px | Full desktop layout, 1240px content width, 300px sidebar |
| ≤1280px | Slightly reduced page padding |
| ≤1150px | Dashboard hero/lower, budget top grid, and settings grid collapse to one column |
| ≤1023px | Sidebar hidden; sticky top bar (more translucent on scroll) + Search/Theme/Avatar actions + Liquid Glass bottom capsule (`Home`, `History`, `Reports`, `Manage`) + detached `+` orb; `.desktop-only` hidden; sticky inline `.page-header:has(.month-switcher)` at `top: 60px`; Budgets/Categories force list view and hide layout toggles; reports pair and category budgets adjust; dashboard insights stack (insights above recurring) and their card grid drops to two columns; settings tabs scroll horizontally |
| ≤760px | Page title 28.5px; `.dash-hero-grid` collapses to 1 column; 3-up stat cards with compact padding/type; 2-column report summary/category grids; modals stay centered floating cards (`min(440px, 100%)`, `max-height: 70dvh`); `.form-grid` keeps Amount & Date inline in 2 columns; donut centres (`200px`); insight grids become single column; settings tabs expand to 100% width; `.backup-summary` switches to a key-value list; profile Reset/Save buttons stay inline; PWA notices move above the bottom navigation |
| ≤520px | 3-up stat cards with tighter padding and 9px labels; single-column categories; 3-column category picker (`repeat(3, minmax(0, 1fr))`) and 2-column budget metrics; centered **Save** button in transaction editor; donut `184px`; page padding 16px; settings tab icons hide and labels shrink; insight cards use tighter padding |

Safe-area insets are applied to the bottom nav, page bottom padding, modal
footers, and the More sheet. The layout supports 320px minimum width.

## 17. Implemented vs planned design work

Implemented now:

- Two themes (Sand Light and Stone Dark with Sage Teal accents), persisted appearance.
- Floating detached desktop sidebar with edge collapse toggle + mobile top bar, Liquid Glass bottom capsule + detached `+` orb, and More sheet.
- Dashboard, transactions, budgets, reports, categories, settings screens.
- Global transaction and budget editors, confirm dialogs, toasts.
- Responsive SVG charts (200px donut on desktop/tablet, 184px on small mobile) and empty states.
- Existing hover/transition polish and reduced-motion support.
- Smart insight cards and recurring-payment lists in Dashboard and Reports.
- Settings tabs (Preferences / Backup & import) with merged Profile, backup,
  restore preview, export, and import wizard.
- PWA install/update/offline notice pills, plus the iOS Share-sheet hint.
- Budget limit suggestions applied from the editor, usage-ordered categories,
  weekly-rhythm insight cards, and icon/hover polish.

Still to do (PLAN-2 leftovers or deliberate scope cuts):

- Google Drive backup is not in the current build. The WhatsApp-style card
  (account row, last backup, manual/daily/weekly backup, restore) is planned in
  [google-drive-setup.md](google-drive-setup.md).
- Cold-start offline loading is expected but unverified with networking disabled.
- Income-only / expense-only months use the Transactions type tabs rather than a
  dedicated empty-state screen; this is a deliberate scope decision, not a gap.

Any new UI must reuse the tokens and components above; do not introduce a
parallel visual language.
