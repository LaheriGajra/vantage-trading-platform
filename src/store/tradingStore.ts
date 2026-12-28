import { create } from "zustand";
import { persist } from "zustand/middleware";

export const STOCKS = [
  ["RELIANCE", 245000], ["TCS", 412000], ["INFY", 158500], ["HDFCBANK", 167800],
  ["ICICIBANK", 121500], ["SBIN", 82600], ["ITC", 46800], ["LT", 365500],
  ["BHARTIARTL", 165200], ["AXISBANK", 118400],
] as const;

export const STORAGE_KEY = "trade-platform-v1";
export const PRICE_SNAPSHOT_KEY = "trade-platform-prices-v1";

export type Holding = { symbol: string; qty: number; avgPaise: number };
export type OrderType = "Market" | "Limit" | "SL" | "SL-M";
export type Order = { id: string; symbol: string; side: "Buy" | "Sell"; qty: number; price: number; value: number; at: string; orderType: OrderType; status: "Executed" | "Pending"; trigger?: number; limit?: number };
export type Alert = { id: string; symbol: string; target: number; direction: "above" | "below"; status: "active" | "triggered" };
export type ToastItem = { id: string; message: string };
export type Watchlist = { id: string; name: string; symbols: string[] };
export type Tab = "Dashboard" | "Watchlist" | "Portfolio" | "Alerts" | "Orders" | "Confirmation";

export const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const basePrices = Object.fromEntries(STOCKS.map(([s, p]) => [s, p])) as Record<string, number>;

export function nextTickMove(symbol: string, currentPrice: number): number {
  const base = basePrices[symbol] ?? currentPrice;
  const deviation = (currentPrice - base) / base;
  // Gentle mean reversion so prices stay realistic during long sessions.
  const upProbability = Math.min(0.7, Math.max(0.3, 0.5 - deviation * 3));
  const direction = Math.random() < upProbability ? 1 : -1;
  const pctStep = 0.0002 + Math.random() * 0.001; // 0.02% - 0.12%
  const rawPaise = Math.round((base * pctStep) / 5) * 5;
  return direction * Math.max(5, rawPaise);
}

function createWatchlistId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `wl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function nextWatchlistName(watchlists: Watchlist[]): string {
  const used = new Set(watchlists.map(w => w.name.trim().toLowerCase()));
  let n = 1;
  while (used.has(`watchlist ${n}`)) n += 1;
  return `Watchlist ${n}`;
}

function sanitizeWatchlistState(
  rawWatchlists: unknown,
  rawActiveWatchlist: unknown,
): { watchlists: Watchlist[]; activeWatchlist: string } {
  const seenIds = new Set<string>();
  const watchlists: Watchlist[] = [];

  if (Array.isArray(rawWatchlists)) {
    for (const item of rawWatchlists) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as { id?: unknown; name?: unknown; symbols?: unknown };
      let id = typeof candidate.id === "string" ? candidate.id.trim() : "";
      if (!id || seenIds.has(id)) {
        id = createWatchlistId();
      }
      seenIds.add(id);

      const name = typeof candidate.name === "string" && candidate.name.trim()
        ? candidate.name.trim()
        : nextWatchlistName(watchlists);

      const seenSymbols = new Set<string>();
      const symbols: string[] = [];
      if (Array.isArray(candidate.symbols)) {
        for (const sym of candidate.symbols) {
          if (typeof sym !== "string") continue;
          const clean = sym.trim();
          if (!clean || seenSymbols.has(clean)) continue;
          seenSymbols.add(clean);
          symbols.push(clean);
        }
      }

      watchlists.push({ id, name, symbols });
    }
  }

  if (watchlists.length === 0) {
    watchlists.push(...defaultWatchlists.map(l => ({ ...l, symbols: [...l.symbols] })));
  }

  const activeId = typeof rawActiveWatchlist === "string" ? rawActiveWatchlist.trim() : "";
  const activeWatchlist = watchlists.some(l => l.id === activeId) ? activeId : watchlists[0].id;
  return { watchlists, activeWatchlist };
}

function applyPriceUpdate(
  state: Pick<State, "prices" | "wallet" | "holdings" | "orders" | "alerts">,
  symbol: string,
  move: number,
  pendingToasts: string[],
) {
  const prevPrice = state.prices[symbol];
  if (prevPrice === undefined) return null;
  const ltp = Math.max(100, prevPrice + move);
  if (ltp === prevPrice) return null;

  let wallet = state.wallet;
  let holdings = state.holdings;
  let orders = state.orders;
  let alerts = state.alerts;

  let ordersChanged = false;
  let holdingsChanged = false;
  const executed: Order[] = [];

  for (let i = 0; i < state.orders.length; i++) {
    const order = state.orders[i];
    if (order.status !== "Pending" || order.symbol !== symbol) continue;
    let ready = false;
    if (order.orderType === "Limit") {
      ready = order.side === "Buy" ? ltp <= (order.limit ?? 0) : ltp >= (order.limit ?? 0);
    } else if (order.orderType === "SL" || order.orderType === "SL-M") {
      ready = order.side === "Buy" ? ltp >= (order.trigger ?? 0) : ltp <= (order.trigger ?? 0);
    }
    if (!ready) continue;
    const executionPrice = order.orderType === "Limit"
      ? (order.limit ?? ltp)
      : order.orderType === "SL"
        ? (order.limit ?? ltp)
        : ltp;
    const filled: Order = { ...order, status: "Executed", price: executionPrice, value: order.qty * executionPrice };
    if (!ordersChanged) {
      orders = state.orders.slice();
      ordersChanged = true;
    }
    orders[i] = filled;
    executed.push(filled);
  }

  for (const order of executed) {
    wallet += order.side === "Buy" ? -order.value : order.value;
    if (!holdingsChanged) {
      holdings = state.holdings.slice();
      holdingsChanged = true;
    }
    const idx = holdings.findIndex(h => h.symbol === order.symbol);
    if (order.side === "Buy") {
      if (idx === -1) {
        holdings.push({ symbol: order.symbol, qty: order.qty, avgPaise: order.price });
      } else {
        const old = holdings[idx];
        const qty = old.qty + order.qty;
        holdings[idx] = { ...old, qty, avgPaise: Math.round((old.avgPaise * old.qty + order.price * order.qty) / qty) };
      }
    } else if (idx !== -1) {
      const old = holdings[idx];
      const qty = Math.max(0, old.qty - order.qty);
      holdings[idx] = { ...old, qty };
    }
  }

  let alertsChanged = false;
  for (let i = 0; i < state.alerts.length; i++) {
    const alert = state.alerts[i];
    if (alert.status !== "active" || alert.symbol !== symbol) continue;
    const crossed = alert.direction === "above"
      ? (prevPrice < alert.target && ltp >= alert.target)
      : (prevPrice > alert.target && ltp <= alert.target);
    if (!crossed) continue;
    if (!alertsChanged) {
      alerts = state.alerts.slice();
      alertsChanged = true;
    }
    alerts[i] = { ...alert, status: "triggered" };
    pendingToasts.push(`${symbol} crossed ${money(alert.target)} (${alert.direction})`);
  }

  return {
    ltp,
    wallet,
    holdings,
    orders,
    alerts,
    ordersChanged,
    holdingsChanged,
    alertsChanged,
  };
}

type State = {
  tab: Tab; setTab: (tab: Tab) => void;
  prices: Record<string, number>; tickRate: number; setTickRate: (tickRate: number) => void;
  streaming: boolean; setStreaming: (streaming: boolean) => void;
  wallet: number; holdings: Holding[]; orders: Order[]; watchlists: Watchlist[]; activeWatchlist: string;
  alerts: Alert[]; confirmation: Order | null; ticket: { symbol: string; side: "Buy" | "Sell"; qty?: number; source?: "holding" } | null; toasts: ToastItem[];
  hydrated: boolean; openTicket: (symbol: string, side?: "Buy" | "Sell") => void; closeTicket: () => void;
  setWatchlists: (watchlists: Watchlist[]) => void; setActiveWatchlist: (id: string) => void;
  createWatchlist: () => string | null;
  renameWatchlist: (id: string, name: string) => void;
  deleteWatchlist: (id: string) => void;
  addWatchlistSymbol: (id: string, symbol: string) => void;
  removeWatchlistSymbol: (id: string, symbol: string) => void;
  moveWatchlistSymbol: (id: string, index: number, dir: number) => void;
  reorderWatchlistSymbol: (id: string, fromIndex: number, toIndex: number) => void;
  setAlerts: (alerts: Alert[]) => void; addToast: (toast: string) => void; addToasts: (toasts: string[]) => void; removeToast: (id: string) => void;
  hydratePrices: (snapshot: Record<string, number>) => void;
  tick: (symbol: string, move: number) => void;
  applyTicks: (moves: ReadonlyArray<readonly [string, number]>) => void;
  placeOrder: (order: Order) => { ok: true } | { ok: false; error: string };
};

const defaultWatchlists: Watchlist[] = [{ id: "default", name: "My Watchlist", symbols: ["RELIANCE", "TCS", "INFY", "HDFCBANK"] }];

export const useTradingStore = create<State>()(persist((set, get) => ({
  tab: "Dashboard", setTab: tab => set({ tab }),
  prices: basePrices, tickRate: 20, setTickRate: tickRate => set({ tickRate }),
  streaming: true, setStreaming: streaming => set({ streaming }),
  wallet: 100000000, holdings: [], orders: [], watchlists: defaultWatchlists, activeWatchlist: "default",
  alerts: [], confirmation: null, ticket: null, toasts: [], hydrated: false,
  openTicket: (symbol, side = "Buy") => set({ ticket: { symbol, side } }), closeTicket: () => set({ ticket: null }),
  setWatchlists: watchlists => set({ watchlists }), setActiveWatchlist: activeWatchlist => set({ activeWatchlist }),
  createWatchlist: () => {
    let createdId: string | null = null;
    set(state => {
      if (state.watchlists.length >= 8) return state;
      const id = createWatchlistId();
      createdId = id;
      return {
        watchlists: [...state.watchlists, { id, name: nextWatchlistName(state.watchlists), symbols: [] }],
        activeWatchlist: id,
      };
    });
    return createdId;
  },
  renameWatchlist: (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set(state => ({
      watchlists: state.watchlists.map(l => (l.id === id ? { ...l, name: trimmed } : l)),
    }));
  },
  deleteWatchlist: id => set(state => {
    const idx = state.watchlists.findIndex(l => l.id === id);
    if (idx === -1) return state;
    const rest = state.watchlists.filter(l => l.id !== id);
    if (rest.length === 0) {
      const fallback = { id: createWatchlistId(), name: "My Watchlist", symbols: [] };
      return { watchlists: [fallback], activeWatchlist: fallback.id };
    }
    const nextActive = state.activeWatchlist === id
      ? rest[Math.min(idx, rest.length - 1)].id
      : state.activeWatchlist;
    return { watchlists: rest, activeWatchlist: nextActive };
  }),
  addWatchlistSymbol: (id, symbol) => set(state => {
    const list = state.watchlists.find(l => l.id === id);
    if (!list || list.symbols.includes(symbol)) return state;
    return {
      watchlists: state.watchlists.map(l => (l.id === id ? { ...l, symbols: [...l.symbols, symbol] } : l)),
    };
  }),
  removeWatchlistSymbol: (id, symbol) => set(state => {
    const list = state.watchlists.find(l => l.id === id);
    if (!list) return state;
    const nextSymbols = list.symbols.filter(x => x !== symbol);
    if (nextSymbols.length === list.symbols.length) return state;
    return {
      watchlists: state.watchlists.map(l => (l.id === id ? { ...l, symbols: nextSymbols } : l)),
    };
  }),
  moveWatchlistSymbol: (id, index, dir) => set(state => {
    const list = state.watchlists.find(l => l.id === id);
    if (!list) return state;
    const target = index + dir;
    if (index < 0 || index >= list.symbols.length || target < 0 || target >= list.symbols.length) return state;
    const nextSymbols = list.symbols.slice();
    [nextSymbols[index], nextSymbols[target]] = [nextSymbols[target], nextSymbols[index]];
    return {
      watchlists: state.watchlists.map(l => (l.id === id ? { ...l, symbols: nextSymbols } : l)),
    };
  }),
  reorderWatchlistSymbol: (id, fromIndex, toIndex) => set(state => {
    const list = state.watchlists.find(l => l.id === id);
    if (!list) return state;
    const len = list.symbols.length;
    if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) return state;
    const nextSymbols = list.symbols.slice();
    const [moved] = nextSymbols.splice(fromIndex, 1);
    nextSymbols.splice(toIndex, 0, moved);
    return {
      watchlists: state.watchlists.map(l => (l.id === id ? { ...l, symbols: nextSymbols } : l)),
    };
  }),
  setAlerts: alerts => set({ alerts }),
  addToast: message => set(state => ({ toasts: [...state.toasts, { id: crypto.randomUUID(), message }] })),
  addToasts: messages => {
    if (messages.length === 0) return;
    set(state => ({
      toasts: [...state.toasts, ...messages.map(message => ({ id: crypto.randomUUID(), message }))],
    }));
  },
  removeToast: id => set(state => ({ toasts: state.toasts.filter(t => t.id !== id) })),
  hydratePrices: snapshot => set(state => {
    const next = { ...state.prices };
    let changed = false;
    for (const [symbol] of STOCKS) {
      const value = snapshot[symbol];
      if (typeof value === "number" && Number.isFinite(value) && value >= 100 && value !== next[symbol]) {
        next[symbol] = Math.round(value);
        changed = true;
      }
    }
    return changed ? { prices: next } : state;
  }),
  tick: (symbol, move) => {
    const pendingToasts: string[] = [];
    set(state => {
      const result = applyPriceUpdate(state, symbol, move, pendingToasts);
      if (!result) return state;
      const patch: Partial<State> = {
        prices: { ...state.prices, [symbol]: result.ltp },
      };
      if (result.ordersChanged) patch.orders = result.orders;
      if (result.holdingsChanged) {
        patch.holdings = result.holdings;
        patch.wallet = result.wallet;
      }
      if (result.alertsChanged) patch.alerts = result.alerts;
      return patch;
    });
    if (pendingToasts.length > 0) {
      setTimeout(() => get().addToasts(pendingToasts), 0);
    }
  },
  applyTicks: moves => {
    if (moves.length === 0) return;
    const pendingToasts: string[] = [];
    set(state => {
      let prices = state.prices;
      let wallet = state.wallet;
      let holdings = state.holdings;
      let orders = state.orders;
      let alerts = state.alerts;
      let pricesChanged = false;
      let ordersChanged = false;
      let holdingsChanged = false;
      let alertsChanged = false;

      for (const [symbol, move] of moves) {
        const result = applyPriceUpdate({ prices, wallet, holdings, orders, alerts }, symbol, move, pendingToasts);
        if (!result) continue;
        if (!pricesChanged) {
          prices = { ...prices };
          pricesChanged = true;
        }
        prices[symbol] = result.ltp;
        if (result.ordersChanged) {
          orders = result.orders;
          ordersChanged = true;
        }
        if (result.holdingsChanged) {
          holdings = result.holdings;
          wallet = result.wallet;
          holdingsChanged = true;
        }
        if (result.alertsChanged) {
          alerts = result.alerts;
          alertsChanged = true;
        }
      }

      if (!pricesChanged) return state;
      const patch: Partial<State> = { prices };
      if (ordersChanged) patch.orders = orders;
      if (holdingsChanged) {
        patch.holdings = holdings;
        patch.wallet = wallet;
      }
      if (alertsChanged) patch.alerts = alerts;
      return patch;
    });
    if (pendingToasts.length > 0) {
      setTimeout(() => get().addToasts(pendingToasts), 0);
    }
  },
  placeOrder: order => {
    let outcome: { ok: true } | { ok: false; error: string } = { ok: true };
    set(state => {
      if (!Number.isSafeInteger(order.qty) || order.qty <= 0) {
        outcome = { ok: false, error: "Quantity must be a positive whole number" };
        return state;
      }
      const price = Math.round(order.price);
      const value = order.qty * price;
      if (!Number.isSafeInteger(price) || price <= 0 || !Number.isSafeInteger(value) || value <= 0) {
        outcome = { ok: false, error: "Order value is invalid" };
        return state;
      }
      const normalized: Order = { ...order, price, value };

      if (normalized.status === "Pending") {
        return { orders: [normalized, ...state.orders], confirmation: normalized };
      }

      const old = state.holdings.find(h => h.symbol === normalized.symbol);
      if (normalized.side === "Buy") {
        if (value > state.wallet) {
          outcome = { ok: false, error: `Order value (${money(value)}) exceeds available balance (${money(state.wallet)})` };
          return state;
        }
        const holdings = !old
          ? [...state.holdings, { symbol: normalized.symbol, qty: normalized.qty, avgPaise: price }]
          : state.holdings.map(h => {
              if (h.symbol !== normalized.symbol) return h;
              const qty = h.qty + normalized.qty;
              return { ...h, qty, avgPaise: Math.round((h.avgPaise * h.qty + price * normalized.qty) / qty) };
            });
        return {
          orders: [normalized, ...state.orders],
          wallet: state.wallet - value,
          holdings,
          confirmation: normalized,
        };
      }

      const held = old?.qty ?? 0;
      if (normalized.qty > held) {
        outcome = { ok: false, error: `Only ${held} share${held === 1 ? "" : "s"} held` };
        return state;
      }
      const remaining = held - normalized.qty;
      const holdings = state.holdings.map(h =>
        h.symbol === normalized.symbol ? { ...h, qty: remaining } : h,
      );
      return {
        orders: [normalized, ...state.orders],
        wallet: state.wallet + value,
        holdings,
        confirmation: normalized,
      };
    });
    return outcome;
  },
}), {
  name: STORAGE_KEY,
  merge: (persistedState, currentState) => {
    const persisted = (persistedState && typeof persistedState === "object")
      ? (persistedState as Partial<State>)
      : {};
    const { watchlists, activeWatchlist } = sanitizeWatchlistState(
      persisted.watchlists ?? currentState.watchlists,
      persisted.activeWatchlist ?? currentState.activeWatchlist,
    );
    return {
      ...currentState,
      ...persisted,
      watchlists,
      activeWatchlist,
    };
  },
  partialize: s => ({
    wallet: s.wallet,
    holdings: s.holdings,
    orders: s.orders,
    watchlists: s.watchlists,
    activeWatchlist: s.activeWatchlist,
    alerts: s.alerts,
    tickRate: s.tickRate,
    streaming: s.streaming,
  }),
}));
