# Vantage

A frontend-only simulated trading platform built with Next.js and TypeScript.

**Live demo:** https://vantage-trading-platform-eta.vercel.app/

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

## Project architecture (current)

Vantage is currently a **client-only Next.js App Router application** backed by a single Zustand store. All state, market-data simulation, order matching, and alert evaluation run in the browser.

```mermaid
flowchart TD
    Feed["Mock Feed (setInterval in src/app/page.tsx)"] -->|"tick() / applyTicks()"| Store["Zustand Store (src/store/tradingStore.ts)"]
    Snap["localStorage: trade-platform-prices-v1"] <-->|"hydrate on mount / 1s throttled save"| Feed
    Store <-->|"persist middleware + storage event"| UserStorage["localStorage: trade-platform-v1"]
    Store -->|"applyPriceUpdate()"| Engine["In-store order & alert evaluation"]
    Engine -->|"pendingToasts (setTimeout batched)"| Toasts["Toast Stack"]

    Store --> Shell["App Shell (src/app/page.tsx)"]
    Shell --> Strip["TopMarketStrip"]
    Shell --> Dash["Dashboard"]
    Shell --> Watch["Watchlists"]
    Shell --> Port["Portfolio"]
    Shell --> AlertsUI["Alerts"]
    Shell --> OrdersUI["Orders"]
    Shell --> TicketUI["Ticket Modal"]
    Shell --> ConfirmUI["Confirmation Modal"]

    Store -.->|"per-symbol selector s.prices[symbol]"| Leaf["LivePriceCell / LiveChangeCell / LiveSparkCell / HoldingRow"]
```

### Module structure

```text
src/
├── app/
│   ├── layout.tsx          # Root HTML shell and Next.js metadata
│   ├── globals.css         # Terminal styling and CSS flash keyframes (up-a/b, down-a/b)
│   └── page.tsx            # Shell, navigation, TopMarketStrip, Toast stack, feed timer, catch-up, cross-tab sync
├── store/
│   └── tradingStore.ts     # Single Zustand store, integer paise helpers, tick engine, order/alert matching, persist
└── components/
    ├── Dashboard.tsx       # Portfolio summary cards and 10-stock market table
    ├── Watchlists.tsx      # Multi-watchlist CRUD (up to 8), picker, drag/keyboard reorder
    ├── Portfolio.tsx       # Aggregate summary, sortable HoldingsTable, per-row HoldingRow
    ├── Alerts.tsx          # Alert creation/validation, active/triggered lists, isolated LTP badges
    ├── Orders.tsx          # Newest-first order history table
    ├── Ticket.tsx          # Buy/Sell modal (Market, Limit, SL, SL-M) with inline checks & submit guard
    ├── Confirmation.tsx    # Post-order confirmation dialog
    ├── LivePrice.tsx       # Leaf subscribers: LivePriceCell, LiveChangeCell, LiveSparkCell
    └── Change.tsx          # Signed ₹ and % delta formatter relative to base price
```

### Key runtime flows

1. **Price tick pipeline** — One `window.setInterval` inside `src/app/page.tsx` selects a random symbol from `STOCKS` every `tickRate` ms (default `20 ms`), computes a mean-reverting integer-paise move via `nextTickMove()`, and calls `tick(symbol, move)`. `applyPriceUpdate()` updates `prices[symbol]`, checks pending `Limit`/`SL`/`SL-M` orders and active `above`/`below` alerts, and returns unchanged references for `orders`, `holdings`, `wallet`, and `alerts` when nothing triggers. Triggered alert messages are flushed asynchronously via `addToasts()`.
2. **Order submission pipeline** — `Ticket` reads the latest store snapshot (`useTradingStore.getState()`) on submit, guards against double clicks with a ref, and calls `placeOrder()`. `placeOrder()` validates integer quantity, positive order value, available balance (Buy), or held quantity (Sell) atomically inside Zustand `set()`, records pending or executed orders, updates holdings/weighted average cost, and opens `Confirmation`.
3. **Persistence & cross-tab sync** —
   - Durable user state (`wallet`, `holdings`, `orders`, `watchlists`, `activeWatchlist`, `alerts`, `tickRate`, `streaming`) is persisted via Zustand `persist` under `trade-platform-v1` and rehydrated on `window` `storage` events (preserving each tab's `activeWatchlist` if it still exists).
   - High-frequency prices are stored separately under `trade-platform-prices-v1` on a 1-second throttle plus `pagehide`/`visibilitychange`. Returning to a closed or hidden tab restores the snapshot and applies a bounded `buildCatchUpMoves()` batch (max 100 steps) via `applyTicks()`.

## Design decisions

- **Integer paise arithmetic** — Prices, balances, order values, and average costs are stored as integer paise (`₹1.00 = 100 paise`) to prevent floating-point drift.
- **Single source of truth** — One browser interval inside `src/app/page.tsx` drives `useTradingStore.prices`; every screen, ticket, holding valuation, and alert reads from that single store.
- **Targeted re-rendering under high tick rates** —
  - `LivePriceCell`, `LiveChangeCell`, and `LiveSparkCell` subscribe directly to `s.prices[symbol]` so unchanged rows never re-render.
  - Price flashes alternate CSS keyframe classes (`up-a`/`up-b`, `down-a`/`down-b`) via ref with zero `setState` timers, cutting render count in half and reliably restarting consecutive same-direction flashes.
  - `tick()` and `applyTicks()` preserve existing `orders`, `holdings`, `wallet`, and `alerts` array references unless an order executes or an alert triggers.
  - `HoldingsTable` subscribes with `useShallow` to only the sorted `symbol[]`, while each `HoldingRow` subscribes individually to its own holding and LTP.
  - `Ticket`, `Alerts`, and `Portfolio` use granular selectors so unrelated ticks never trigger page-level re-renders.
- **Non-blocking persistence & tab catch-up** — Separating `trade-platform-prices-v1` (1s throttle) from `trade-platform-v1` avoids synchronous `localStorage` writes on every 20 ms tick.
- **Order safety** — `submit()` reads the latest store snapshot (`useTradingStore.getState()`) at submission time, and `placeOrder()` validates safe positive integer quantities, wallet balance, and held shares atomically inside the store update.
- **Toast reliability** — Toasts carry unique IDs (`ToastItem`) and are appended via batched `addToasts()` inside a scrollable stack, ensuring alerts triggered together are never truncated or mis-dismissed.

## Performance considerations

Virtualized lists are not used because the dataset is intentionally small: 10 fixed instruments across Watchlist, Dashboard, Holdings, and Alerts. Virtualization would only be warranted if datasets grew substantially or profiling showed list rendering/scrolling as a bottleneck. The stock picker filters 10 local items synchronously, so debounce is unnecessary.

## Scaling architecture for real-time data (future)

The current design is intentionally simple for 10 simulated symbols. When scaling to **hundreds or thousands of live instruments**, **bursty WebSocket streams (thousands of msgs/sec)**, and **real trading execution**, the following bottlenecks emerge:

- One React store update per tick triggers excessive subscriber checks and GC churn from cloning `prices` (`{ ...state.prices }`) on every frame.
- `applyPriceUpdate()` linearly scans all `orders` and `alerts` on every tick (`O(orders + alerts)` per update).
- Every browser tab opens its own feed connection instead of sharing one.
- Rendering hundreds of table rows, sparklines, and unthrottled picker filters degrades frame times.
- Client-side `localStorage` has ~5 MB limits, blocks the main thread on large JSON serializations, and cannot serve as an authoritative ledger.

### Target architecture

```mermaid
flowchart TD
    Ex["Exchange / Market Data Feed"] --> GW["Market Data Gateway (WebSocket / SSE)"]
    GW --> Bus["Pub/Sub & Fan-out (Redis / Kafka / NATS)"]
    Bus --> WS["Client WebSocket Endpoint (Delta + Snapshot)"]
    Bus --> BE["Order Matching & Alert Service (Server Authority)"]
    BE --> DB["Database & Event Log"]

    subgraph Browser["Browser Client"]
        SW["SharedWorker (1 socket across tabs) / Web Worker"]
        Buf["Latest-Value Map + Coalescing Buffer"]
        RAF["rAF / Fixed-Window Flusher (16-100 ms)"]
        Store2["Normalized Store + Indexed Maps (ordersBySymbol, alertsBySymbol)"]
        UI["Virtualized Tables + Viewport Subscriptions + Canvas Charts"]
        IDB["IndexedDB Cache (Large Offline Snapshots)"]

        WS -->|"binary / compact deltas"| SW
        SW -->|"parse & normalize"| Buf
        Buf -->|"batched updates"| RAF
        RAF --> Store2
        Store2 -->|"subscribe only visible symbols"| UI
        Store2 -.->|"async background persist"| IDB
    end

    UI -->|"REST/RPC with idempotency key"| BE
    BE -.->|"order fill & alert events"| WS
```

### How each layer evolves

| Area | Current (10 mock symbols) | Future (high-volume real-time data) |
| --- | --- | --- |
| **Data transport** | `setInterval` calling `nextTickMove()` inside `page.tsx` | Server-pushed WebSocket (or SSE fallback) with initial HTTP snapshot + sequence-numbered incremental deltas, exponential backoff reconnect, and heartbeat/staleness detection |
| **Subscription scoping** | All 10 instruments updated continuously | Reference-counted symbol subscriptions (`subscribe(symbol)` / `unsubscribe(symbol)`) driven by active view, watchlist, and open positions |
| **Multi-tab connection** | Independent interval per tab; `storage` event sync | `SharedWorker` holding one shared WebSocket across all tabs and broadcasting updates via `MessagePort` / `BroadcastChannel` (with single-tab `Web Worker` fallback) |
| **Parsing & coalescing** | One JSON-free move pushed directly to Zustand | Off-main-thread decoding (Protobuf / MessagePack / compact JSON arrays) in a Web Worker, coalescing bursty updates into a latest-value `Map` (keeping OHLC/volume aggregates when needed instead of overwriting them) |
| **UI flush cadence** | `set()` called on every 20 ms tick | Frame-aligned batch flush (`requestAnimationFrame` or configurable 50–250 ms throttle) committing all changed symbols in a single batch; drop intermediate visual frames while preserving authoritative ticks in the worker |
| **State updates & memory** | Shallow-copying `{ ...state.prices }` on every tick | Mutable external quote store (or per-symbol signal/emitter registry) with integer-paise typed fields, avoiding full-dictionary object cloning and GC spikes |
| **Order & alert lookup** | Linear scan of `orders` and `alerts` arrays per tick | Server-authoritative matching engine; on the client (or simulation mode), maintain `Map<symbol, Set<id>>` indexes for `O(1)` lookup per affected symbol |
| **Large lists & tables** | All rows mounted directly in the DOM | Row virtualization (`@tanstack/react-virtual` or fixed-height windowing) so only viewport rows mount and subscribe to live ticks |
| **Search & filtering** | Synchronous `.filter()` over 10 items | Debounced input (150–250 ms) with pre-normalized search index or worker-side filtering (or server-side symbol search for 5,000+ instruments) |
| **Charts & sparklines** | CSS width bar (`LiveSparkCell`) per row | Canvas/WebGL rendering (or throttled SVG polyline) updated outside React's reconciliation cycle |
| **Order & alert authority** | Client-side execution in `placeOrder()` & `applyPriceUpdate()` | Backend order management system with server timestamps, idempotency keys, optimistic UI state (`Submitting` → `Open` → `Filled`/`Rejected`), and push reconciliation |
| **Persistence** | `localStorage` (`trade-platform-v1` + 1s `trade-platform-prices-v1`) | Backend DB as source of truth; `IndexedDB` asynchronously for large cached instruments/order history/OHLC bars; `localStorage` only for tiny UI preferences |
| **Resilience & observability** | Basic `try/catch` and bounded 100-step catch-up | Sequence-gap resync via REST snapshot, stale-feed banner, backpressure metrics (msgs/sec, dropped frames, flush latency, heap usage), and React Profiler budgets |

### Virtualized lists for large datasets

Today Vantage renders 10 fixed instruments, so every row mounts directly in the DOM. Once watchlists, market tables, order history, or alert lists grow to **hundreds or thousands of rows**, **list virtualization** (windowing) keeps rendering and scrolling smooth by mounting only the rows currently inside the scroll viewport plus a small buffer (`overscan`).

- **Where to apply virtualization** —
  - **Market table (`Dashboard`)** — 500–5,000+ tradable instruments with live LTP, change, and sparklines.
  - **Watchlists (`Watchlists`)** — Large watchlists and the searchable stock picker dropdown.
  - **Holdings (`HoldingsTable`)** — Portfolios with hundreds of open positions, paired with sorted `symbol[]` indices.
  - **Order history (`Orders`) & Alerts (`Alerts`)** — Long append-only histories that grow across sessions (pair with pagination or infinite loading for multi-thousand-row server logs).
- **How virtualization pairs with real-time data** —
  - **Bounded DOM size** — Even with 5,000 instruments, only ~20–40 row nodes exist in the DOM at once (fixed row height + `translateY` positioning), keeping layout and paint cost constant (`O(viewport)`).
  - **Viewport-scoped subscriptions** — Because unmounted rows are unsubscribed automatically, only visible symbols attach `LivePriceCell` listeners and receive live WebSocket/store subscriptions (using a small `overscan` of ~5–10 rows to avoid blank flashes while scrolling).
  - **Zero wasted tick updates** — Off-screen prices can still update silently in the background worker/quote map without triggering React renders or CSS flash animations.
- **Recommended implementation** —
  - Use **`@tanstack/react-virtual`** (headless, lightweight, works with both `div` lists and `table` layouts) with fixed row heights (`estimateSize`) for predictable scrolling and minimal measurement overhead.
  - Keep rows memoized (`React.memo`) and keyed by stable IDs (`symbol` or `order.id`), never array index.
  - For **Watchlist drag-and-drop & keyboard reordering**, compute drop targets from virtual item offsets and call `scrollToIndex()` when moving rows near the viewport edge.
  - For **large order/alert logs**, combine virtualization with server-side cursor pagination rather than loading the entire dataset into browser memory.

### Recommended phased migration

1. **Phase 1 — Decouple feed adapter & add transport boundary**
   - Extract the mock feed out of `src/app/page.tsx` into a `MarketDataProvider` interface (`connect`, `subscribe`, `unsubscribe`, `onBatch`) so swapping mock ticks for a WebSocket client requires zero UI component changes.
   - Replace `{ ...state.prices }` per-tick cloning with batched `applyTicks()` flushed on `requestAnimationFrame` (or a configurable window).
2. **Phase 2 — High-throughput client pipeline**
   - Move socket I/O, binary/JSON decoding, symbol coalescing, and OHLC aggregation into a Web Worker (`SharedWorker` where supported, with `BroadcastChannel` leader election fallback).
   - Add symbol-indexed lookup maps for simulation alerts/orders, virtualize Watchlist/Orders/Market tables, and debounce/index the symbol picker.
   - Migrate large local caches from `localStorage` to `IndexedDB`.
3. **Phase 3 — Server-authoritative real-time platform**
   - Connect to a backend market-data gateway (with sequence numbers + snapshot recovery) and move order execution, wallet accounting, holdings, and alert triggering to the server with idempotency keys and push updates.
   - Add production telemetry (feed lag, reconnect count, flush duration, frame drops) and graceful degraded states for disconnected or stale markets.
