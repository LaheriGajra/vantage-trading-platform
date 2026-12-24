"use client";
import { memo } from "react";
import { Change } from "./Change";
import { money,STOCKS,useTradingStore } from "@/store/tradingStore";

function Summary({label,value,sub,accent}:{label:string;value:string;sub:string;accent?:boolean}){return <div className="summary-card"><span>{label}</span><strong className={accent?"profit":""}>{value}</strong><small>{sub}</small></div>}

const MarketRow=memo(function MarketRow({symbol,base}:{symbol:string;base:number}) {
  const price=useTradingStore(s=>s.prices[symbol]);
  const openTicket=useTradingStore(s=>s.openTicket);
  const d=price-base,pct=d/base*100;
  return <tr key={symbol} onClick={()=>openTicket(symbol)}><td><b>{symbol}</b><small>NSE</small></td><td className="mono">{money(price)}</td><td><Change symbol={symbol} price={price}/></td><td><div className="spark"><i style={{width:`${Math.min(100,50+Math.abs(pct)*12)}%`}} className={d>=0?"positive":"negative"}/></div></td><td><button className="trade-link" onClick={e=>{e.stopPropagation();openTicket(symbol)}}>Trade</button></td></tr>;
});

function SummaryCards(){
  const wallet=useTradingStore(s=>s.wallet);
  const holdings=useTradingStore(s=>s.holdings);
  const prices=useTradingStore(s=>s.prices);
  const invested=holdings.reduce((n,h)=>n+h.qty*h.avgPaise,0);
  const current=holdings.reduce((n,h)=>n+h.qty*prices[h.symbol],0);
  const pnl=current-invested;
  return <section className="summary-grid"><Summary label="Available margin" value={money(wallet)} sub="Total cash balance"/><Summary label="Invested" value={money(invested)} sub={`${holdings.length} open positions`}/><Summary label="Current value" value={money(current)} sub="Live market valuation"/><Summary label="Total P&L" value={money(pnl)} sub={pnl>=0?"Profitable portfolio":"Portfolio drawdown"} accent={pnl>=0}/></section>;
}

export function Dashboard(){const tickRate=useTradingStore(s=>s.tickRate);const setTickRate=useTradingStore(s=>s.setTickRate);const streaming=useTradingStore(s=>s.streaming);const setStreaming=useTradingStore(s=>s.setStreaming);
  return <section className="app-page dashboard-page"><div className="page-heading"><div><p className="eyebrow">MARKET DASHBOARD</p><h1>Good morning</h1></div><div className="feed-controls"><label className="feed-control">Feed <select value={tickRate} onChange={e=>setTickRate(Number(e.target.value))}><option value={10}>10 ms</option><option value={20}>20 ms</option><option value={50}>50 ms</option></select></label><button className={`feed-toggle ${streaming?"":"paused"}`} onClick={()=>setStreaming(!streaming)}>{streaming?"Pause":"Resume"} streaming</button></div></div>
    <SummaryCards/>
    <section className="panel market-panel"><div className="panel-heading"><div><h2>Market overview</h2><p>{streaming?"Live NSE simulated feed":"Stream paused"}</p></div><span className={`live-pill ${streaming?"":"paused"}`}><i/>{streaming?"Streaming":"Paused"}</span></div><div className="table-wrap"><table className="market-table"><thead><tr><th>Instrument</th><th>LTP</th><th>Change</th><th>Day move</th><th/></tr></thead><tbody>{STOCKS.map(([s,b])=><MarketRow key={s} symbol={s} base={b}/>)}</tbody></table></div></section></section>;
}
