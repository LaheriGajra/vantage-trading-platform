import { memo } from "react";
import { STOCKS } from "@/store/tradingStore";

export const Change=memo(function Change({symbol,price}:{symbol:string;price:number}) {
  const base=STOCKS.find(x=>x[0]===symbol)?.[1]??price;
  const change=price-base,pct=change/base*100;
  const sign=change>=0?"+":"-";
  return <span className={`change-value ${change>=0?"up":"down"}`}><span>{sign}₹{(Math.abs(change)/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}</span><span> ({pct>=0?"+":""}{pct.toFixed(2)}%)</span></span>;
});
