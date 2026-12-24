"use client";
import { money,useTradingStore } from "@/store/tradingStore";

export function Orders(){const orders=useTradingStore(s=>s.orders);
  return <section className="app-page"><div className="page-heading"><div><p className="eyebrow">ACTIVITY</p><h1>Orders</h1></div></div>{orders.length===0?<section className="panel empty">No orders yet</section>:<section className="panel data-panel"><div className="panel-heading"><div><h2>Order history</h2><p>{orders.length} total orders</p></div></div><div className="table-wrap"><table><thead><tr><th>Instrument</th><th>Type</th><th>Side</th><th>Qty</th><th>Price / trigger</th><th>Value</th><th>Status</th><th>Time</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><b>{o.symbol}</b></td><td>{o.orderType}</td><td className={o.side==="Buy"?"up":"down"}>{o.side}</td><td>{o.qty}</td><td>{o.status==="Pending"?money(o.trigger??o.limit??o.price):money(o.price)}</td><td>{money(o.value)}</td><td><span className={o.status==="Pending"?"status-pending":"status-triggered"}>{o.status}</span></td><td className="time-cell">{new Date(o.at).toLocaleString()}</td></tr>)}</tbody></table></div></section>}</section>;
}
