"use client";
import { memo, useState } from "react";
import { money, STOCKS, useTradingStore } from "@/store/tradingStore";

const AlertLiveLtp = memo(function AlertLiveLtp({ symbol, streaming }: { symbol: string; streaming: boolean }) {
  const price = useTradingStore(s => s.prices[symbol]);
  return (
    <div className="alert-live-ltp">
      <div><span>{streaming ? "Live LTP" : "Last LTP"}</span><b className="mono">{money(price)}</b></div>
      <small className={streaming ? "streaming" : "paused"}><i />{streaming ? "Streaming" : "Paused"}</small>
    </div>
  );
});

const AlertRowLtp = memo(function AlertRowLtp({ symbol }: { symbol: string }) {
  const price = useTradingStore(s => s.prices[symbol]);
  return <>LTP {money(price)}</>;
});

export function Alerts() {
  const alerts = useTradingStore(s => s.alerts);
  const setAlerts = useTradingStore(s => s.setAlerts);
  const streaming = useTradingStore(s => s.streaming);
  const [symbol, setSymbol] = useState("RELIANCE");
  const [target, setTarget] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [error, setError] = useState("");

  const submit = () => {
    const trimmed = target.trim();
    if (!trimmed) { setError("Enter a valid target price"); return; }
    const numeric = Number(trimmed);
    const paise = Math.round(numeric * 100);
    if (!Number.isFinite(numeric) || !Number.isSafeInteger(paise) || paise <= 0) {
      setError("Enter a valid target price");
      return;
    }
    setAlerts([...alerts, { id: crypto.randomUUID(), symbol, target: paise, direction, status: "active" }]);
    setTarget("");
    setError("");
  };

  const activeCount = alerts.filter(a => a.status === "active").length;
  const triggeredCount = alerts.length - activeCount;

  return (
    <section className="app-page">
      <div className="page-heading"><div><p className="eyebrow">NOTIFICATIONS</p><h1>Price alerts</h1></div></div>
      <section className="panel alert-create">
        <div className="panel-heading"><div><h2>Create alert</h2><p>Notify when a live price crosses your target</p></div></div>
        <div className="alert-form">
          <div className="alert-instrument-field">
            <label htmlFor="alert-symbol">Instrument</label>
            <select id="alert-symbol" value={symbol} onChange={e => { setSymbol(e.target.value); setError(""); }}>{STOCKS.map(([s]) => <option key={s}>{s}</option>)}</select>
            <AlertLiveLtp symbol={symbol} streaming={streaming} />
          </div>
          <div className="alert-field">
            <label htmlFor="alert-target">Target price</label>
            <div className="alert-price-input">
              <span>₹</span>
              <input
                id="alert-target"
                value={target}
                onChange={e => { setTarget(e.target.value); setError(""); }}
                onKeyDown={e => { if (e.key === "Enter") submit(); }}
                type="number"
                min="0"
                step=".01"
                placeholder="0.00"
              />
            </div>
            <small title="Enter the price to trigger this alert">Enter the price to trigger this alert</small>
          </div>
          <div className="alert-field">
            <label htmlFor="alert-direction">Direction</label>
            <select id="alert-direction" value={direction} onChange={e => { setDirection(e.target.value as "above" | "below"); setError(""); }}>
              <option value="above">Crosses above</option>
              <option value="below">Crosses below</option>
            </select>
            <small>Trigger when LTP moves {direction}</small>
          </div>
          <button className="alert-submit" onClick={submit}>Create alert</button>
        </div>
        {error && <p className="error alert-error" role="alert">{error}</p>}
      </section>
      {alerts.length === 0 ? <section className="panel empty">No alerts yet</section> : (
        <section className="panel alert-list">
          <div className="panel-heading"><div><h2>Your alerts</h2><p>{activeCount} active · {triggeredCount} triggered</p></div></div>
          {alerts.map(a => (
            <div className="alert-row" key={a.id}>
              <div className="alert-row-info">
                <b>{a.symbol}</b>
                <p>Crosses {a.direction} {money(a.target)} · <AlertRowLtp symbol={a.symbol} /></p>
              </div>
              <span className={`alert-status ${a.status === "active" ? "status-active" : "status-triggered"}`}>{a.status}</span>
              <button className="alert-delete" onClick={() => setAlerts(alerts.filter(x => x.id !== a.id))} aria-label={`Delete ${a.symbol} alert`}>Delete</button>
            </div>
          ))}
        </section>
      )}
    </section>
  );
}
