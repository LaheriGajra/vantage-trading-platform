# Vantage

A frontend-only simulated trading platform built with Next.js, React, and TypeScript.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

For a production build:

```bash
npm run build
npm start
```

## Features

- Multiple persistent watchlists with stock picker, removal, drag and keyboard reorder controls
- Shared mock live-price feed and configurable tick interval
- Buy/sell market ticket with balance and holding validation
- Persistent wallet, holdings, and newest-first order history
- Live portfolio P&L and sorting
- Persistent price alerts with once-per-crossing notifications
- Cross-tab synchronization via `storage` events

## Design decisions

- Prices and monetary values are stored as integer paise to avoid floating-point drift.
- One browser interval is the app's single mock market-feed source; every view reads from the same price snapshot.
- Assignment state is persisted in browser `localStorage`, with balance, holdings, orders, watchlists, and alerts restored on reload.
- The app is intentionally backend-free and uses `localStorage` plus browser storage events for persistence and tab synchronization.
- The interface uses an original dense dark-terminal layout inspired by professional trading dashboards, with responsive navigation for smaller screens.
