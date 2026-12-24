"use client";
import { money,useTradingStore } from "@/store/tradingStore";

export function Confirmation(){const confirmation=useTradingStore(s=>s.confirmation);const setTab=useTradingStore(s=>s.setTab);
  if(!confirmation)return null;
  const close=()=>useTradingStore.setState({confirmation:null});
  const viewOrders=()=>{close();setTab("Orders")};
  return <div className="confirmation-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="confirmation-title"><header><div><small>ORDER</small><h2 id="confirmation-title">Confirmation</h2></div><button aria-label="Close confirmation" onClick={close}>×</button></header><div className={`confirmation-status ${confirmation.status==="Executed"?"executed":"pending"}`}>{confirmation.status==="Executed"?"✓":"◷"}</div><h3>{confirmation.status==="Executed"?"Order executed":"Order placed"}</h3><p className="confirmation-summary">{confirmation.side} {confirmation.qty} {confirmation.symbol} · {confirmation.orderType}</p><div className="confirmation-grid"><div><span>Execution price</span><b>{money(confirmation.price)}</b></div><div><span>Order value</span><b>{money(confirmation.value)}</b></div><div><span>Status</span><b>{confirmation.status}</b></div><div><span>Time</span><b>{new Date(confirmation.at).toLocaleString()}</b></div></div><div className="confirmation-actions"><button className="primary" onClick={viewOrders}>View order history</button><button onClick={close}>Close</button></div></section></div>;
}
