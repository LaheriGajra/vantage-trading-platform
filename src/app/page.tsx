"use client";

import { memo, useEffect, useRef } from "react";
import { Dashboard } from "@/components/Dashboard";
import { Watchlists } from "@/components/Watchlists";
import { Portfolio } from "@/components/Portfolio";
import { Alerts } from "@/components/Alerts";
import { Orders } from "@/components/Orders";
import { Ticket } from "@/components/Ticket";
import { Confirmation } from "@/components/Confirmation";
import {
  money,
  nextTickMove,
  PRICE_SNAPSHOT_KEY,
  STOCKS,
  STORAGE_KEY,
  Tab,
  useTradingStore,
} from "@/store/tradingStore";

function buildCatchUpMoves(steps: number): Array<[string, number]> {
  const count = Math.min(100, Math.max(0, steps));
  if (count === 0) return [];
  const simPrices = { ...useTradingStore.getState().prices };
  const moves: Array<[string, number]> = [];
  for (let i = 0; i < count; i++) {
    const symbol = STOCKS[Math.floor(Math.random() * STOCKS.length)][0];
    const move = nextTickMove(symbol, simPrices[symbol]);
    simPrices[symbol] = Math.max(100, simPrices[symbol] + move);
    moves.push([symbol, move]);
  }
  return moves;
}

function savePriceSnapshot() {
  try {
    const payload = JSON.stringify({
      prices: useTradingStore.getState().prices,
      savedAt: Date.now(),
    });
    window.localStorage.setItem(PRICE_SNAPSHOT_KEY, payload);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export default function Home() {
  const tab = useTradingStore(s => s.tab);
  const setTab = useTradingStore(s => s.setTab);
  const tickRate = useTradingStore(s => s.tickRate);
  const streaming = useTradingStore(s => s.streaming);
  const setStreaming = useTradingStore(s => s.setStreaming);
  const tick = useTradingStore(s => s.tick);
  const applyTicks = useTradingStore(s => s.applyTicks);
  const hydratePrices = useTradingStore(s => s.hydratePrices);
  const toasts = useTradingStore(s => s.toasts);
  const removeToast = useTradingStore(s => s.removeToast);
  const lastTickAtRef = useRef<number>(0);

  // Restore last saved prices on mount and apply bounded catch-up if time passed while closed.
  useEffect(() => {
    lastTickAtRef.current = Date.now();
    try {
      const raw = window.localStorage.getItem(PRICE_SNAPSHOT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { prices?: Record<string, number>; savedAt?: number };
      if (parsed.prices && typeof parsed.prices === "object") {
        hydratePrices(parsed.prices);
      }
      const state = useTradingStore.getState();
      if (state.streaming && typeof parsed.savedAt === "number" && parsed.savedAt < Date.now()) {
        const missedSteps = Math.floor((Date.now() - parsed.savedAt) / Math.max(10, state.tickRate));
        const catchUp = buildCatchUpMoves(missedSteps);
        if (catchUp.length > 0) applyTicks(catchUp);
      }
    } catch {
      // Ignore malformed snapshots.
    }
  }, [applyTicks, hydratePrices]);

  // Single mock market-data feed powering the entire app.
  useEffect(() => {
    if (!streaming) return;
    lastTickAtRef.current = Date.now();
    const timer = window.setInterval(() => {
      const symbol = STOCKS[Math.floor(Math.random() * STOCKS.length)][0];
      const currentPrice = useTradingStore.getState().prices[symbol];
      tick(symbol, nextTickMove(symbol, currentPrice));
      lastTickAtRef.current = Date.now();
    }, tickRate);
    return () => window.clearInterval(timer);
  }, [tick, tickRate, streaming]);

  // Persist price snapshots on a gentle throttle (1/sec) and catch up when returning to a hidden tab.
  useEffect(() => {
    const saveTimer = window.setInterval(savePriceSnapshot, 1000);
    const onPageHide = () => savePriceSnapshot();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        savePriceSnapshot();
        return;
      }
      const state = useTradingStore.getState();
      if (!state.streaming || !lastTickAtRef.current) return;
      const elapsed = Date.now() - lastTickAtRef.current;
      const missedSteps = Math.floor(elapsed / Math.max(10, state.tickRate));
      if (missedSteps > 1) {
        applyTicks(buildCatchUpMoves(missedSteps));
      }
      lastTickAtRef.current = Date.now();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(saveTimer);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      savePriceSnapshot();
    };
  }, [applyTicks]);

  // Cross-tab sync for watchlists, orders, alerts, and settings without hijacking this tab's active watchlist.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const prevActive = useTradingStore.getState().activeWatchlist;
      void Promise.resolve(useTradingStore.persist.rehydrate()).then(() => {
        const next = useTradingStore.getState();
        if (next.watchlists.some(l => l.id === prevActive) && next.activeWatchlist !== prevActive) {
          useTradingStore.setState({ activeWatchlist: prevActive });
        }
      });
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  return (
    <div className="terminal">
      <header className="topbar">
        <button className="brand" onClick={() => setTab("Dashboard")}><span>V</span> VANTAGE</button>
        <nav className="top-nav">{(["Dashboard", "Watchlist", "Portfolio", "Alerts", "Orders"] as Tab[]).map(t => <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <TopMarketStrip />
        <div className="top-actions"><button className={`stream-toggle ${streaming ? "" : "paused"}`} onClick={() => setStreaming(!streaming)} title={streaming ? "Pause live streaming" : "Resume live streaming"}><i />{streaming ? "LIVE" : "PAUSED"}</button><button aria-label="Notifications">◌</button><div className="avatar">AS</div></div>
      </header>
      <main className="content">{tab === "Dashboard" && <Dashboard />}{tab === "Watchlist" && <Watchlists />}{tab === "Portfolio" && <Portfolio />}{tab === "Alerts" && <Alerts />}{tab === "Orders" && <Orders />}</main>
      <Ticket /><Confirmation /><div className="toast-stack">{toasts.map(t => <Toast key={t.id} id={t.id} message={t.message} removeToast={removeToast} />)}</div>
    </div>
  );
}

function Toast({ id, message, removeToast }: { id: string; message: string; removeToast: (id: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => removeToast(id), 10000);
    return () => window.clearTimeout(timer);
  }, [id, removeToast]);
  return <button onClick={() => removeToast(id)}>{message}</button>;
}

const TopMarketStripItem = memo(function TopMarketStripItem({ symbol, base, suffix }: { symbol: string; base: number; suffix: string }) {
  const price = useTradingStore(s => s.prices[symbol]);
  const d = price - base;
  return <div className="market-strip-item" key={`${symbol}-${suffix}`}><b>{symbol}</b><span className={d >= 0 ? "up" : "down"}>{money(price)} {d >= 0 ? "▲" : "▼"} {Math.abs((d / base) * 100).toFixed(2)}%</span></div>;
});

function TopMarketStrip() {
  const streaming = useTradingStore(s => s.streaming);
  const renderItems = (suffix: string) => STOCKS.map(([symbol, base]) => <TopMarketStripItem key={`${symbol}-${suffix}`} symbol={symbol} base={base} suffix={suffix} />);
  return <div className="market-strip" aria-label="Rotating live market prices"><div className={`market-strip-track ${streaming ? "" : "paused"}`}><div className="market-strip-group">{renderItems("a")}</div><div className="market-strip-group" aria-hidden="true">{renderItems("b")}</div></div></div>;
}
