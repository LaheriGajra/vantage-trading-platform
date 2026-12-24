"use client";
import { memo,useState } from "react";
import { Change } from "./Change";
import { money,STOCKS,useTradingStore } from "@/store/tradingStore";

const WatchlistStockRow=memo(function WatchlistStockRow({symbol,index,currentSymbols,move,update,openTicket}:{symbol:string;index:number;currentSymbols:string[];move:(i:number,dir:number)=>void;update:(symbols:string[])=>void;openTicket:(symbol:string)=>void}){
  const price=useTradingStore(s=>s.prices[symbol]);
  const canMoveUp=index>0;
  const canMoveDown=index<currentSymbols.length-1;
  return <div className="watch-row" draggable onDragStart={e=>e.dataTransfer.setData("text/plain",String(index))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const from=Number(e.dataTransfer.getData("text/plain"));const symbols=[...currentSymbols];const [x]=symbols.splice(from,1);symbols.splice(index,0,x);update(symbols)}}><button className="drag" title="Drag to reorder; use Arrow Up/Arrow Down" aria-label={`Reorder ${symbol}; use Arrow Up or Arrow Down`} onKeyDown={e=>{if(e.key==="ArrowUp"&&canMoveUp){e.preventDefault();move(index,-1)}if(e.key==="ArrowDown"&&canMoveDown){e.preventDefault();move(index,1)}}}>⠿</button><button className="instrument" onClick={()=>openTicket(symbol)}><b>{symbol}</b><small>NSE</small></button><button className="price" onClick={()=>openTicket(symbol)}>{money(price)}</button><Change symbol={symbol} price={price}/><div className="row-actions"><button onClick={()=>move(index,-1)} disabled={!canMoveUp} title={canMoveUp?"Move up":"Already first"} aria-label={canMoveUp?`Move ${symbol} up`:`${symbol} is already first`}>↑</button><button onClick={()=>move(index,1)} disabled={!canMoveDown} title={canMoveDown?"Move down":"Already last"} aria-label={canMoveDown?`Move ${symbol} down`:`${symbol} is already last`}>↓</button><button className="remove" onClick={()=>update(currentSymbols.filter(x=>x!==symbol))} title="Remove">×</button></div></div>;
});

export function Watchlists(){const watchlists=useTradingStore(s=>s.watchlists);const setWatchlists=useTradingStore(s=>s.setWatchlists);const activeWatchlist=useTradingStore(s=>s.activeWatchlist);const openTicket=useTradingStore(s=>s.openTicket);const [renameOpen,setRenameOpen]=useState(false);const [renameValue,setRenameValue]=useState("");const [deleteOpen,setDeleteOpen]=useState(false);const [symbolSearch,setSymbolSearch]=useState("");
  const current=watchlists.find(l=>l.id===activeWatchlist)??watchlists[0];if(!current)return null;
  const update=(symbols:string[])=>setWatchlists(watchlists.map(l=>l.id===current.id?{...l,symbols}:l));
  const add=()=>{if(watchlists.length>=8)return;const id=crypto.randomUUID();setWatchlists([...watchlists,{id,name:`Watchlist ${watchlists.length+1}`,symbols:[]}]);useTradingStore.setState({activeWatchlist:id})};
  const openRename=()=>{setRenameValue(current.name);setRenameOpen(true)};
  const saveRename=()=>{const name=renameValue.trim();if(!name)return;setWatchlists(watchlists.map(l=>l.id===current.id?{...l,name}:l));setRenameOpen(false)};
  const remove=()=>{const rest=watchlists.filter(l=>l.id!==current.id);if(rest.length===0){const fallback={id:crypto.randomUUID(),name:"My Watchlist",symbols:[]};setWatchlists([fallback]);useTradingStore.setState({activeWatchlist:fallback.id})}else{setWatchlists(rest);useTradingStore.setState({activeWatchlist:rest[0].id})}setDeleteOpen(false)};
  const currentNumber=watchlists.findIndex(l=>l.id===current.id)+1;
  const symbolMatches=STOCKS.map(([s])=>s).filter(s=>s.toLowerCase().includes(symbolSearch.trim().toLowerCase())).slice(0,6);
  const move=(i:number,dir:number)=>{const j=i+dir;if(j<0||j>=current.symbols.length)return;const symbols=[...current.symbols];[symbols[i],symbols[j]]=[symbols[j],symbols[i]];update(symbols)};
  return <section className="watchlist-page"><div className="page-heading watchlist-heading"><div><p className="eyebrow">WATCHLISTS</p><h1>{current.name}</h1><p className="page-subtitle">{current.symbols.length} instruments · live market prices</p></div><div className="heading-actions"><button onClick={add} disabled={watchlists.length>=8} title={watchlists.length>=8?"Maximum 8 watchlists reached":"Create watchlist"}>+ New</button><button onClick={openRename}>Rename</button><button className="danger" onClick={()=>setDeleteOpen(true)}>Delete</button></div></div>
    {renameOpen&&<div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setRenameOpen(false)}}><div className="rename-dialog" role="dialog" aria-modal="true" aria-labelledby="rename-title"><h2 id="rename-title">Rename watchlist</h2><label htmlFor="watchlist-name">Watchlist name</label><input id="watchlist-name" autoFocus value={renameValue} onChange={e=>setRenameValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveRename();if(e.key==="Escape")setRenameOpen(false)}}/><div className="dialog-actions"><button onClick={()=>setRenameOpen(false)}>Cancel</button><button className="primary" onClick={saveRename} disabled={!renameValue.trim()}>Save</button></div></div></div>}
    {deleteOpen&&<div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setDeleteOpen(false)}}><div className="rename-dialog delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">Delete watchlist {currentNumber}?</h2><p>Are you sure you want to delete <b>{current.name}</b>? This will remove its {current.symbols.length} instrument{current.symbols.length===1?"":"s"} from this watchlist.</p><div className="dialog-actions"><button onClick={()=>setDeleteOpen(false)}>Cancel</button><button className="destructive" onClick={remove}>Delete watchlist</button></div></div></div>}
    <div className="watchlist-toolbar"><div><label htmlFor="watchlist-select">Market watch</label><select id="watchlist-select" value={activeWatchlist} onChange={e=>useTradingStore.setState({activeWatchlist:e.target.value})}>{watchlists.map(l=><option key={l.id} value={l.id}>{l.name} ({l.symbols.length})</option>)}</select></div><div className="watchlist-toolbar-meta"><span>Watchlists</span><b>{watchlists.length} / 8</b></div></div>
    {watchlists.length>=8&&<p className="watchlist-limit">Maximum 8 watchlists reached</p>}
    <div className="watchlist-layout">
      <section className="panel watchlist-panel">
        <div className="symbol-picker">
          <div className="picker-label"><span>Add instrument</span><small>Search and select a listed stock</small></div>
          <div className="symbol-search">
            <input aria-label="Search symbols" value={symbolSearch} onChange={e=>setSymbolSearch(e.target.value)} placeholder="Search symbol..." />
            {symbolSearch.trim()&&<div className="symbol-results">
              {symbolMatches.length?symbolMatches.map(s=>{
                const added=current.symbols.includes(s);
                return <button key={s} disabled={added} className={added?"added-symbol":""} onClick={()=>{if(added)return;update([...current.symbols,s]);setSymbolSearch("")}}><b>{s}</b><span>{added?"Added":"NSE"}</span></button>;
              }):<div className="no-symbols">No matching symbol</div>}
            </div>}
          </div>
        </div>
    {current.symbols.length===0?<div className="empty">This watchlist is empty<br/><small>Add a stock to begin tracking it.</small></div>:<><div className="watch-table-head"><span>Instrument</span><span>LTP</span><span>Change</span><span>Actions</span></div><div className="watch-rows">{current.symbols.map((s,i)=><WatchlistStockRow key={s} symbol={s} index={i} currentSymbols={current.symbols} move={move} update={update} openTicket={openTicket}/>)}</div></>}</section></div>
    <nav className="watchlist-bottom-tabs" aria-label="Watchlists">{watchlists.map(l=><button key={l.id} className={l.id===activeWatchlist?"active":""} onClick={()=>useTradingStore.setState({activeWatchlist:l.id})}><b>{l.name}</b><small>{l.symbols.length} stocks</small></button>)}</nav></section>;
}
