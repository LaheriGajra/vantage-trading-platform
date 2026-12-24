import { memo } from "react";
import { STOCKS } from "@/store/tradingStore";

export const Change=memo(function Change({symbol,price}:{symbol:string;price:number}) {
  const base=STOCKS.find(x=>x[0]===symbol)?.[1]??price;
  const change=price-base,pct=change/base*100;
  return <span className={change>=0?"up":"down"}>{change>=0?"+":""}{(change/100).toFixed(2)} ({pct>=0?"+":""}{pct.toFixed(2)}%)</span>;
});
