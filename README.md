<div align="center">

<img src="public/icons/icon-192.png" alt="PaisaLeaf logo" width="80" />

# PaisaLeaf

**A calm, local-first personal finance tracker for India (INR).**

</div>

---

PaisaLeaf is a fast, client-only personal finance web app and Progressive Web App (PWA) built around privacy and simplicity. There are no accounts to create, no servers, and no network calls. Your financial ledger stays entirely in your browser.

## ✨ Features

| Area | What you get |
| --- | --- |
| **Dashboard** | Monthly income, expenses, net savings, savings rate, budget progress, recent transactions, and a desktop quick-add card |
| **Transactions & Search** | Add, edit, duplicate, search, and filter income/expense records with local calendar dates (`YYYY-MM-DD`), INR (`₹`) formatting, and global search across merchant, notes, category, payment method, type, date, and amount |
| **Budgets & Profile** | Overall monthly spending limit plus per-category budgets, Indian comma-grouped default monthly budget (`1,00,000`), custom financial month start day, and visual over-budget indicators |
| **Reports & Insights** | Hand-crafted responsive SVG charts (donut, grouped bars, area, savings, sparkline) and rule-based insights including recurring expense detection |
| **Categories & Payment Methods** | Custom categories and payment methods with Phosphor icons and safe record reassignment when deleting items in use |
| **Backup & Restore** | Full JSON backup (works even if renamed) and strict-validated restore with **Merge** (skips duplicates and restores missing profile/budget details) or **Replace** modes, plus full **Erase all data** reset |
| **CSV / Excel Import & Export** | Export to CSV or `.xlsx`, and import spreadsheets via a column-mapping wizard with automatic duplicate detection |
| **Themes, Motion & Offline PWA** | Light (*Soft beige & sage teal*) and Dark (*Obsidian dark & emerald*) themes, Apple-minimal spring transitions, responsive mobile/desktop UI, and offline app-shell caching |
| **Showcase Landing Page** | Dedicated editorial landing page at `/landing.html` with GSAP ScrollTrigger animations and a dense bento grid |

## 🔒 Privacy & Architecture

- **Zero backend:** No authentication, no telemetry, no analytics, and no external API requests during normal use.
- **Dual local persistence:** Data is stored in **IndexedDB** (`paisaleaf`) with a synchronous **`localStorage`** mirror (`paisaleaf:data:v1`). On startup, the newer timestamp wins, and IndexedDB errors gracefully fall back to `localStorage`.
- **Safe data handling:**
  - Sample data is isolated with a `sample` flag and can be cleared without touching your real transactions.
  - JSON restores and CSV/XLSX imports are validated before writing to your ledger.
  - All dates are stored as timezone-free local calendar strings (`YYYY-MM-DD`) to avoid UTC off-by-one shifts.

## 🛠️ Tech Stack

- **UI:** React 19, TypeScript 5.9 (`strict`), custom CSS design tokens (`src/styles.css`)
- **Icons & Typography:** `@phosphor-icons/react`, `Plus Jakarta Sans` (with bundled `@fontsource-variable/manrope` fallback)
- **Charts:** Custom responsive SVG components (`src/components/charts.tsx`)
- **Spreadsheets:** `xlsx` (dynamically imported only when reading/writing `.xlsx` files)
- **Build & PWA:** Vite 7, `vite-plugin-pwa` (Workbox `generateSW`)

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended) and `npm`

### Run Locally

```bash
# Clone the repository
git clone https://github.com/AdikeBalu/PaisaLeaf.git
cd PaisaLeaf

# Install dependencies
npm install

# Start the development server
npm run dev
```

### Build & Preview

```bash
# Type-check and create a production build in dist/
npm run build

# Preview the production build locally (includes PWA service worker)
npm run preview
```

## 📁 Project Structure

```text
PaisaLeaf/
├─ public/                  # Favicon, PWA icons (5D Monoline Ribbon), and landing.html
├─ src/
│  ├─ components/           # Shared UI, modals, charts, import/backup wizards
│  ├─ pages/                # Dashboard, Transactions, Budgets, Reports, Categories, Settings
│  ├─ store/                # AppData store (IndexedDB + localStorage) and UI state
│  ├─ lib/                  # Analytics, insights, validation, CSV/XLSX, backup, INR formatting
│  ├─ App.tsx               # Hash router and app shell
│  ├─ main.tsx              # Entry point
│  ├─ styles.css            # Theme tokens, spring transitions, and global styles
│  └─ types.ts              # Domain and persistence types
├─ index.html               # HTML shell, Google Fonts, and SEO/Open Graph meta tags
├─ package.json
├─ tsconfig.json
└─ vite.config.ts           # Vite + PWA manifest configuration
```
