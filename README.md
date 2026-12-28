# Northstar Finance 360 — Modern Financial Intelligence Dashboard

A modern, animated financial intelligence web application built with **Vite**, **modern CSS & View Transitions**, **Canvas 2D animated charts**, and **SheetJS (`xlsx`)** for client-side Excel & CSV import/export.

## Key Features
- **Modern UI & Rich Animations**: Smooth View Transitions between tabs, staggered card entrances, animated KPI counters, eased Canvas 2D bar/line/sparkline charts with hover crosshairs & glassmorphic tooltips, and full `prefers-reduced-motion` support.
- **Light & Dark Mode**: Seamless theme toggle with system color-scheme default, zero-FOUC persistence, cross-tab sync, and synchronized chart styling.
- **Unified "All Data Tables" Tab**: View every financial table in one organized tab (Income Statement, Balance Sheet, Cash Flow, Branch Performance, AR/AP Aging, Working Capital, KRA Scorecard, Financial Controls, Branch-Month Ledger, and any uploaded spreadsheet) with global live search, section filter pills, accessible column sorting, per-table CSV export, and one-click multi-sheet Excel (`.xlsx`) export.
- **Excel & CSV Upload**: Drag-and-drop or browse `.xlsx`, `.xls`, or `.csv` files directly in the browser (100% private, client-side).
  - **Full Financial Sync**: Upload a spreadsheet matching the downloadable Excel/CSV template (`Month`, `Branch`, `Region`, `Revenue`, etc.) to dynamically recalculate every KPI, chart, and statement across the entire dashboard.
  - **Universal Tabular Mode**: Upload any custom spreadsheet (multi-sheet Excel supported) to inspect, search, sort, and export it inside the **All Data Tables** tab.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Deploy to GitHub & Vercel

1. **Initialize Git & push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Northstar Finance 360 modern dashboard"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. **Deploy on Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
   - Vercel automatically detects **Vite** (and `vercel.json` is pre-configured with `buildCommand: "npm run build"` and `outputDirectory: "dist"`).
   - Click **Deploy**.
