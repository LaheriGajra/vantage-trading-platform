"use client";
import { useState } from "react";
import { money, STOCKS, useTradingStore } from "@/store/tradingStore";

export function Alerts() {
  const { alerts, setAlerts, prices, streaming } = useTradingStore(); const [symbol, setSymbol] = useState("RELIANCE"), [target, setTarget] = useState(""), [direction, setDirection] = useState<"above" | "below">("above"), [error, setError] = useState("");
  const submit = () => { const paise = Math.round(Number(target) * 100); if (!Number.isFinite(paise) || paise <= 0) { setError("Enter a valid target price"); return } setAlerts([...alerts, { id: crypto.randomUUID(), symbol, target: paise, direction, status: "active" }]); setTarget(""); setError("") };
  return <section className="app-page"><div className="page-heading"><div><p className="eyebrow">NOTIFICATIONS</p><h1>Price alerts</h1></div></div><section className="panel alert-create"><div className="panel-heading"><div><h2>Create alert</h2><p>Notify when a live price crosses your target</p></div></div>
    <div className="alert-form">
      <div className="alert-instrument-field">
        <label htmlFor="alert-symbol">Instrument</label>
        <select id="alert-symbol" value={symbol} onChange={e => setSymbol(e.target.value)}>{STOCKS.map(([s]) => <option key={s}>{s}</option>)}</select>
        <div className="alert-live-ltp">
          <div><span>{streaming?"Live LTP":"Last LTP"}</span><b>{money(prices[symbol])}</b></div>
          <small className={streaming?"streaming":"paused"}><i />{streaming?"Streaming":"Paused"}</small>
        </div>
      </div>
      <div className="alert-field"><label htmlFor="alert-target">Target price</label><div className="alert-price-input"><span>₹</span><input id="alert-target" value={target} onChange={e => setTarget(e.target.value)} type="number" min="0" step=".01" placeholder="0.00" /></div><small title="Enter the price to trigger this alert">Enter the price to trigger this alert</small></div>
      <div className="alert-field"><label htmlFor="alert-direction">Direction</label><select id="alert-direction" value={direction} onChange={e => setDirection(e.target.value as "above" | "below")}><option value="above">Crosses above</option><option value="below">Crosses below</option></select><small>Trigger when LTP moves {direction}</small></div>
      <button className="alert-submit" onClick={submit}>Create alert</button>
    </div>
    {error && <p className="error alert-error">{error}</p>}</section>
    {alerts.length === 0 ? <section className="panel empty">No alerts yet</section> : <section className="panel alert-list"><div className="panel-heading"><div><h2>Active alerts</h2><p>{alerts.length} configured</p></div></div>{alerts.map(a => <div key={a.id}><div><b>{a.symbol}</b><p>{a.direction} {money(a.target)} · LTP {money(prices[a.symbol])}</p></div><span className={a.status === "active" ? "status-active" : "status-triggered"}>{a.status}</span><button onClick={() => setAlerts(alerts.filter(x => x.id !== a.id))}>Delete</button></div>)}</section>}</section>;
}
