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
| **Google Drive Backup** | Optional WhatsApp-style Drive backup (manual, daily, or weekly) using `drive.file` scope when `VITE_GOOGLE_CLIENT_ID` is configured |
| **CSV / Excel Import & Export** | Export to CSV or `.xlsx`, and import spreadsheets via a column-mapping wizard with automatic duplicate detection |
| **Themes, Motion & Offline PWA** | Light (*Soft beige & sage teal*) and Dark (*Obsidian dark & emerald*) themes, Apple-minimal spring transitions, responsive mobile/desktop UI, and offline app-shell caching |
| **Showcase Landing Page** | Dedicated editorial landing page at `/landing.html` with GSAP ScrollTrigger animations and a dense bento grid |

## 🎨 Design & Brand

- **Logo (`5D · Monoline Ribbon`):** Continuous single-stroke Indian Rupee (`₹`) emblem whose top bar loops into a botanical leaf, used across the desktop sidebar, mobile topbar, Settings About card, browser favicon (`public/favicon.svg`), and PWA/Apple Touch icons (`public/icons/`).
- **Typography:** **Plus Jakarta Sans** (`400–800`) loaded via Google Fonts with `Manrope Variable` bundled as an offline fallback, paired with `tabular-nums` for aligned INR figures (`₹1,00,000`).
- **Themes & Surfaces:**
  - **Light:** Soft beige & sage teal (`#F4EEE1` canvas, `#FFFDF7` cards, `#3B6959` primary green).
  - **Dark:** Obsidian dark & emerald (`#0B0B0D` canvas, `#161619` cards, `#6AD3AE` accent).
- **Motion & Shape System:** Frosted-glass sidebar/modals (`backdrop-filter`), consistent `999px` pill buttons, `18px` cards, staggered entrance choreography, and spring-curve transitions (`cubic-bezier(0.32, 0.72, 0, 1)`) with `prefers-reduced-motion` support.

## 🔒 Privacy & Architecture

- **Zero backend:** No PaisaLeaf servers, no authentication, no telemetry, and no analytics. The only optional network feature is user-initiated Google Drive backup, which communicates directly with Google APIs.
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
├─ electron/                # Windows desktop shell (Electron + PKCE Drive OAuth bridge)
├─ public/                  # Favicon, PWA icons (5D Monoline Ribbon), landing, privacy & terms pages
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
