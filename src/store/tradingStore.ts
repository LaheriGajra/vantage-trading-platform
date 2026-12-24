import { create } from "zustand";
import { persist } from "zustand/middleware";

export const STOCKS = [
  ["RELIANCE",245000],["TCS",412000],["INFY",158500],["HDFCBANK",167800],
  ["ICICIBANK",121500],["SBIN",82600],["ITC",46800],["LT",365500],
  ["BHARTIARTL",165200],["AXISBANK",118400],
] as const;

export type Holding = { symbol:string; qty:number; avgPaise:number };
export type OrderType = "Market"|"Limit"|"SL"|"SL-M";
export type Order = { id:string; symbol:string; side:"Buy"|"Sell"; qty:number; price:number; value:number; at:string; orderType:OrderType; status:"Executed"|"Pending"; trigger?:number; limit?:number };
export type Alert = { id:string; symbol:string; target:number; direction:"above"|"below"; status:"active"|"triggered" };
export type Watchlist = { id:string; name:string; symbols:string[] };
export type Tab = "Dashboard"|"Watchlist"|"Portfolio"|"Alerts"|"Orders"|"Confirmation";

export const money=(paise:number)=>`₹${(paise/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
export const basePrices=Object.fromEntries(STOCKS.map(([s,p])=>[s,p])) as Record<string,number>;

type State={
  tab:Tab; setTab:(tab:Tab)=>void;
  prices:Record<string,number>; tickRate:number; setTickRate:(tickRate:number)=>void;
  streaming:boolean; setStreaming:(streaming:boolean)=>void;
  wallet:number; holdings:Holding[]; orders:Order[]; watchlists:Watchlist[]; activeWatchlist:string;
  alerts:Alert[]; confirmation:Order|null; ticket:{symbol:string;side:"Buy"|"Sell";qty?:number;source?: "holding"}|null; toasts:string[];
  hydrated:boolean; openTicket:(symbol:string,side?: "Buy"|"Sell")=>void; closeTicket:()=>void;
  setWatchlists:(watchlists:Watchlist[])=>void; setActiveWatchlist:(id:string)=>void;
  setAlerts:(alerts:Alert[])=>void; addToast:(toast:string)=>void; removeToast:(index:number)=>void;
  tick:(symbol:string,move:number)=>void; placeOrder:(order:Order)=>void;
};

const defaultWatchlists:Watchlist[]=[{id:"default",name:"My Watchlist",symbols:["RELIANCE","TCS","INFY","HDFCBANK"]}];

export const useTradingStore=create<State>()(persist((set,get)=>({
  tab:"Dashboard",setTab:tab=>set({tab}),
  prices:basePrices,tickRate:20,setTickRate:tickRate=>set({tickRate}),
  streaming:true,setStreaming:streaming=>set({streaming}),
  wallet:100000000,holdings:[],orders:[],watchlists:defaultWatchlists,activeWatchlist:"default",
  alerts:[],confirmation:null,ticket:null,toasts:[],hydrated:false,
  openTicket:(symbol,side="Buy")=>set({ticket:{symbol,side}}),closeTicket:()=>set({ticket:null}),
  setWatchlists:watchlists=>set({watchlists}),setActiveWatchlist:activeWatchlist=>set({activeWatchlist}),
  setAlerts:alerts=>set({alerts}),addToast:toast=>set(state=>({toasts:[...state.toasts.slice(-3),toast]})),removeToast:index=>set(state=>({toasts:state.toasts.filter((_,i)=>i!==index)})),
  tick:(symbol,move)=>set(state=>{
    const ltp=Math.max(100,state.prices[symbol]+move);
    const prices={...state.prices,[symbol]:ltp};
    let wallet=state.wallet, holdings=state.holdings;
    const completed:string[]=[];
    const orders=state.orders.map(order=>{
      if(order.status!=="Pending"||order.symbol!==symbol)return order;
      let ready=false;
      if(order.orderType==="Limit")ready=order.side==="Buy"?ltp<= (order.limit??0):ltp>= (order.limit??0);
      if(order.orderType==="SL"||order.orderType==="SL-M")ready=order.side==="Buy"?ltp>= (order.trigger??0):ltp<= (order.trigger??0);
      if(!ready)return order;
      const executionPrice=order.orderType==="Limit"?(order.limit??ltp):order.orderType==="SL"?(order.limit??ltp):ltp;
      completed.push(order.id);
      return {...order,status:"Executed" as const,price:executionPrice,value:order.qty*executionPrice};
    });
    orders.filter(o=>completed.includes(o.id)).forEach(order=>{
      wallet+=order.side==="Buy"?-order.value:order.value;
      const old=holdings.find(h=>h.symbol===order.symbol);
      if(order.side==="Buy"){
        if(!old)holdings=[...holdings,{symbol:order.symbol,qty:order.qty,avgPaise:order.price}];
        else{const qty=old.qty+order.qty;holdings=holdings.map(h=>h.symbol===order.symbol?{...h,qty,avgPaise:Math.round((h.avgPaise*h.qty+order.price*order.qty)/qty)}:h)}
      }else if(old){const qty=old.qty-order.qty;holdings=qty?holdings.map(h=>h.symbol===order.symbol?{...h,qty}:h):holdings.filter(h=>h.symbol!==order.symbol)}
    });
    const alerts=state.alerts.map(alert=>{
      if(alert.status!=="active"||alert.symbol!==symbol)return alert;
      const crossed=alert.direction==="above"?(state.prices[symbol]<alert.target&&ltp>=alert.target):(state.prices[symbol]>alert.target&&ltp<=alert.target);
      if(crossed)setTimeout(()=>get().addToast(`${symbol} crossed ${money(alert.target)} (${alert.direction})`),0);
      return crossed?{...alert,status:"triggered" as const}:alert;
    });
    return{prices,wallet,holdings,orders,alerts};
  }),
  placeOrder:order=>set(state=>{
    const orders=[order,...state.orders];
    if(order.status==="Pending")return{orders,confirmation:order};
    const wallet=state.wallet+(order.side==="Buy"?-order.value:order.value);
    let holdings=[...state.holdings];
    const old=holdings.find(h=>h.symbol===order.symbol);
    if(order.side==="Buy"){
      if(!old)holdings=[...holdings,{symbol:order.symbol,qty:order.qty,avgPaise:order.price}];
      else{const qty=old.qty+order.qty;holdings=holdings.map(h=>h.symbol===order.symbol?{...h,qty,avgPaise:Math.round((h.avgPaise*h.qty+order.price*order.qty)/qty)}:h)}
    }else if(old){const qty=old.qty-order.qty;holdings=qty?holdings.map(h=>h.symbol===order.symbol?{...h,qty}:h):holdings.filter(h=>h.symbol!==order.symbol)}
    return{orders,wallet,holdings,confirmation:order};
  }),
}),{name:"trade-platform-v1",partialize:s=>({wallet:s.wallet,holdings:s.holdings,orders:s.orders,watchlists:s.watchlists,activeWatchlist:s.activeWatchlist,alerts:s.alerts,tickRate:s.tickRate,streaming:s.streaming})}));
