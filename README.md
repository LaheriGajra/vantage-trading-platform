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

- **Multiple Watchlists** — Create (up to 8), rename, and delete watchlists; add stocks from a searchable 10-stock picker; remove stocks; reorder via drag-and-drop or keyboard (`ArrowUp`/`ArrowDown` on the drag handle and `↑`/`↓` buttons); click any row to open a pre-filled Buy/Sell ticket; persists across reloads and syncs across browser tabs via `storage` events (preserving each tab's active watchlist when it still exists).
- **Live Prices Mimic** — Single shared mock market-data feed covering `RELIANCE`, `TCS`, `INFY`, `HDFCBANK`, `ICICIBANK`, `SBIN`, `ITC`, `LT`, `BHARTIARTL`, and `AXISBANK` with proportional, mean-reverting ticks, green/red update flashes, pause/resume toggle, and configurable cadence (`10`, `20`, `50`, `100`, or `250 ms` — default `20 ms` / 50 ticks/sec).
- **Buy/Sell Ticket** — Pre-fills stock from Watchlist rows and stock/`Sell`/quantity from Holdings rows; defaults to `Market` orders so price and order value track live LTP; supports optional `Limit`, `SL`, and `SL-M` orders; enforces inline and atomic balance/holding checks plus double-click protection; starts with a `₹10,00,000.00` wallet; opens an order confirmation modal and maintains a newest-first persisted order history.
- **Holdings** — Shows symbol, quantity, average cost, live LTP, current value, and signed P&L (`₹` and `%`), sortable by P&L descending (default), symbol, or current value with deterministic tie-breaking, plus matching aggregate summary cards and empty state.
- **Price Alerts** — Create `above`/`below` alerts for any of the 10 stocks with strict validation, evaluated against the same live feed; fires once per crossing and persists triggered state across reloads; lists active and triggered alerts with deletion; displays unique-ID batched toast notifications so simultaneous alerts all appear without dropping or shifting timers.

## Design decisions

- **Integer paise arithmetic** — Prices, balances, order values, and average costs are stored as integer paise (`₹1.00 = 100 paise`) to prevent floating-point drift.
- **Single source of truth** — One browser interval inside `src/app/page.tsx` drives `useTradingStore.prices`; every screen, ticket, holding valuation, and alert reads from that single store.
- **Targeted re-rendering under high tick rates** —
  - `LivePriceCell`, `LiveChangeCell`, and `LiveSparkCell` subscribe directly to `s.prices[symbol]` so unchanged rows never re-render.
  - Price flashes alternate CSS keyframe classes (`up-a`/`up-b`, `down-a`/`down-b`) via ref with zero `setState` timers, cutting render count in half and reliably restarting consecutive same-direction flashes.
  - `tick()` and `applyTicks()` preserve existing `orders`, `holdings`, `wallet`, and `alerts` array references unless an order executes or an alert triggers.
  - `HoldingsTable` subscribes with `useShallow` to only the sorted `symbol[]`, while each `HoldingRow` subscribes individually to its own holding and LTP.
  - `Ticket`, `Alerts`, and `Portfolio` use granular selectors so unrelated ticks never trigger page-level re-renders.
- **Non-blocking persistence & tab catch-up** —
  - User state (`wallet`, `holdings`, `orders`, `watchlists`, `activeWatchlist`, `alerts`, `tickRate`, `streaming`) is persisted with Zustand `persist` (`trade-platform-v1`) and synchronized across tabs on `storage` events.
  - Live prices are saved separately (`trade-platform-prices-v1`) on a 1-second throttle plus `pagehide`/`visibilitychange`, avoiding synchronous `localStorage` writes on every 20 ms tick. Returning to a hidden/reloaded tab restores saved prices and runs a bounded batched catch-up (up to 100 steps).
- **Order safety** — `submit()` reads the latest store snapshot (`useTradingStore.getState()`) at submission time, and `placeOrder()` validates safe positive integer quantities, wallet balance, and held shares atomically inside the store update.
- **Toast reliability** — Toasts carry unique IDs (`ToastItem`) and are appended via batched `addToasts()` inside a scrollable stack, ensuring alerts triggered together are never truncated or mis-dismissed.

## Performance considerations

Virtualized lists are not used because the dataset is intentionally small: 10 fixed instruments across Watchlist, Dashboard, Holdings, and Alerts. Virtualization would only be warranted if datasets grew substantially or profiling showed list rendering/scrolling as a bottleneck. The stock picker filters 10 local items synchronously, so debounce is unnecessary.

## Submission checklist

- [x] Next.js / React / TypeScript app with all 5 features implemented
- [x] `npx tsc --noEmit`, `npm run lint`, and `npm run build` passing
- [ ] Public GitHub repo URL confirmed
- [ ] Deployed preview link (Vercel / Netlify / similar)
- [ ] Short walkthrough video demonstrating each feature end-to-end
