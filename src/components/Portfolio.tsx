"use client";
import { memo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { LivePriceCell } from "./LivePrice";
import { money, useTradingStore } from "@/store/tradingStore";

const signedMoney = (paise: number) => `${paise >= 0 ? "+" : "-"}${money(Math.abs(paise))}`;
const signedPct = (pct: number) => `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;

const PortfolioSummary = memo(function PortfolioSummary() {
  const holdings = useTradingStore(s => s.holdings);
  const holdingPrices = useTradingStore(useShallow(s => s.holdings.map(h => s.prices[h.symbol])));
  const invested = holdings.reduce((n, h) => n + h.qty * h.avgPaise, 0);
  const current = holdings.reduce((n, h, i) => n + h.qty * holdingPrices[i], 0);
  const pnl = current - invested;
  const pct = invested ? (pnl / invested) * 100 : 0;

  return (
    <section className="summary-grid portfolio-summary">
      <Summary label="Invested" value={money(invested)} sub="Cost basis" />
      <Summary label="Current value" value={money(current)} sub="Live valuation" />
      <Summary
        label="Total P&L"
        value={signedMoney(pnl)}
        sub={`${signedPct(pct)} return`}
        tone={pnl >= 0 ? "up" : "down"}
      />
    </section>
  );
});

const HoldingRow = memo(function HoldingRow({ symbol }: { symbol: string }) {
  const holding = useTradingStore(s => s.holdings.find(h => h.symbol === symbol));
  const ltp = useTradingStore(s => s.prices[symbol]);
  if (!holding) return null;

  const isClosed = holding.qty === 0;
  const invested = holding.qty * holding.avgPaise;
  const value = holding.qty * ltp;
  const pnl = value - invested;
  const pct = invested ? (pnl / invested) * 100 : 0;

  return (
    <tr
      className={`holding-row${isClosed ? " closed" : ""}`}
      aria-disabled={isClosed || undefined}
      onClick={
        isClosed
          ? undefined
          : () => useTradingStore.setState({ ticket: { symbol: holding.symbol, side: "Sell", qty: holding.qty, source: "holding" } })
      }
    >
      <td><b>{holding.symbol}</b></td>
      <td className="mono">{holding.qty}</td>
      <td className="mono">{money(holding.avgPaise)}</td>
      <td className="mono"><LivePriceCell symbol={holding.symbol} /></td>
      <td className="mono">{money(value)}</td>
      <td className={`mono ${isClosed ? "" : (pnl >= 0 ? "up" : "down")}`}>
        {signedMoney(pnl)}
        <small>{signedPct(pct)}</small>
      </td>
    </tr>
  );
});

type SortKey = "pnl" | "symbol" | "value";

const HoldingsTable = memo(function HoldingsTable({ sort }: { sort: SortKey }) {
  const openCount = useTradingStore(s => s.holdings.filter(h => h.qty > 0).length);
  const sortedSymbols = useTradingStore(
    useShallow(s => {
      if (s.holdings.length === 0) return [] as string[];
      if (sort === "symbol") {
        return s.holdings.map(h => h.symbol).sort((a, b) => a.localeCompare(b));
      }
      const metrics = s.holdings.map(h => {
        const value = h.qty * s.prices[h.symbol];
        const pnl = value - h.qty * h.avgPaise;
        return { symbol: h.symbol, value, pnl, closed: h.qty === 0 };
      });
      metrics.sort((a, b) => {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        const diff = sort === "value" ? b.value - a.value : b.pnl - a.pnl;
        return diff !== 0 ? diff : a.symbol.localeCompare(b.symbol);
      });
      return metrics.map(m => m.symbol);
    }),
  );

  if (sortedSymbols.length === 0) {
    return <section className="panel empty">No holdings yet</section>;
  }

  const closedCount = sortedSymbols.length - openCount;

  return (
    <section className="panel data-panel">
      <div className="panel-heading">
        <div>
          <h2>Open positions</h2>
          <p>
            {closedCount > 0
              ? `${openCount} open · ${closedCount} closed`
              : `${sortedSymbols.length} holding${sortedSymbols.length === 1 ? "" : "s"}`}
          </p>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Instrument</th>
              <th>Qty</th>
              <th>Avg cost</th>
              <th>LTP</th>
              <th>Current value</th>
              <th>P&L</th>
            </tr>
          </thead>
          <tbody>
            {sortedSymbols.map(symbol => (
              <HoldingRow key={symbol} symbol={symbol} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
});

export function Portfolio() {
  const [sort, setSort] = useState<SortKey>("pnl");

  return (
    <section className="app-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PORTFOLIO</p>
          <h1>Holdings</h1>
        </div>
        <div className="sort-control">
          Sort{" "}
          <select value={sort} onChange={e => setSort(e.target.value as SortKey)}>
            <option value="pnl">P&L descending</option>
            <option value="symbol">Symbol</option>
            <option value="value">Current value</option>
          </select>
        </div>
      </div>
      <PortfolioSummary />
      <HoldingsTable sort={sort} />
    </section>
  );
}

function Summary({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "up" | "down" }) {
  return (
    <div className="summary-card">
      <span>{label}</span>
      <strong className={tone === "up" ? "profit" : tone === "down" ? "down" : ""}>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
