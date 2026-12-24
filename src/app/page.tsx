"use client";

import { useEffect } from "react";
import { Dashboard } from "@/components/Dashboard";
import { Watchlists } from "@/components/Watchlists";
import { Portfolio } from "@/components/Portfolio";
import { Alerts } from "@/components/Alerts";
import { Orders } from "@/components/Orders";
import { Ticket } from "@/components/Ticket";
import { Confirmation } from "@/components/Confirmation";
import { money,STOCKS,Tab,useTradingStore } from "@/store/tradingStore";

export default function Home(){
  const tab=useTradingStore(s=>s.tab);
  const setTab=useTradingStore(s=>s.setTab);
  const tickRate=useTradingStore(s=>s.tickRate);
  const streaming=useTradingStore(s=>s.streaming);
  const setStreaming=useTradingStore(s=>s.setStreaming);
  const tick=useTradingStore(s=>s.tick);
  const toasts=useTradingStore(s=>s.toasts);
  const removeToast=useTradingStore(s=>s.removeToast);
  useEffect(()=>{
    if(!streaming)return;
    const timer=window.setInterval(()=>{const symbol=STOCKS[Math.floor(Math.random()*STOCKS.length)][0];const move=(Math.floor(Math.random()*21)-10)*10;tick(symbol,move)},tickRate);
    return()=>window.clearInterval(timer);
  },[tick,tickRate,streaming]);
  useEffect(()=>{const sync=(event:StorageEvent)=>{if(event.key==="trade-platform-v1")void useTradingStore.persist.rehydrate()};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[]);
  return <div className="terminal">
    <header className="topbar">
      <button className="brand" onClick={()=>setTab("Dashboard")}><span>V</span> VANTAGE</button>
      <nav className="top-nav">{(["Dashboard","Watchlist","Portfolio","Alerts","Orders"] as Tab[]).map(t=><button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      <TopMarketStrip/>
      <div className="top-actions"><button className={`stream-toggle ${streaming?"":"paused"}`} onClick={()=>setStreaming(!streaming)} title={streaming?"Pause live streaming":"Resume live streaming"}><i/>{streaming?"LIVE":"PAUSED"}</button><button aria-label="Notifications">◌</button><div className="avatar">AS</div></div>
    </header>
    <main className="content">{tab==="Dashboard"&&<Dashboard/>}{tab==="Watchlist"&&<Watchlists/>}{tab==="Portfolio"&&<Portfolio/>}{tab==="Alerts"&&<Alerts/>}{tab==="Orders"&&<Orders/>}</main>
    <Ticket/><Confirmation/><div className="toast-stack">{toasts.map((t,i)=><Toast key={`${t}-${i}`} message={t} index={i} removeToast={removeToast}/>)}</div>
  </div>;
}

function Toast({message,index,removeToast}:{message:string;index:number;removeToast:(index:number)=>void}) {
  useEffect(()=>{
    const timer=window.setTimeout(()=>removeToast(index),10000);
    return()=>window.clearTimeout(timer);
  },[index,removeToast]);
  return <button onClick={()=>removeToast(index)}>{message}</button>;
}

function TopMarketStrip(){
  const prices=useTradingStore(s=>s.prices);
  const streaming=useTradingStore(s=>s.streaming);
  const renderItems=(suffix:string)=>STOCKS.map(([s,b])=>{
    const d=prices[s]-b;
    return <div className="market-strip-item" key={`${s}-${suffix}`}><b>{s}</b><span className={d>=0?"up":"down"}>{money(prices[s])} {d>=0?"▲":"▼"} {Math.abs(d/b*100).toFixed(2)}%</span></div>;
  });
  return <div className="market-strip" aria-label="Rotating live market prices"><div className={`market-strip-track ${streaming?"":"paused"}`}><div className="market-strip-group">{renderItems("a")}</div><div className="market-strip-group" aria-hidden="true">{renderItems("b")}</div></div></div>;
}
