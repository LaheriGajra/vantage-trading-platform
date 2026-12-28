"use client";
import { memo, useCallback, useRef, useState } from "react";
import { LiveChangeCell, LivePriceCell } from "./LivePrice";
import { STOCKS, useTradingStore } from "@/store/tradingStore";

const WatchlistStockRow = memo(function WatchlistStockRow({
  symbol,
  index,
  total,
  isDragOver,
  onDragStartRow,
  onDragOverRow,
  onDragLeaveRow,
  onDropRow,
  onDragEndRow,
  move,
  removeSymbol,
  openTicket,
}: {
  symbol: string;
  index: number;
  total: number;
  isDragOver: boolean;
  onDragStartRow: (index: number) => void;
  onDragOverRow: (index: number) => void;
  onDragLeaveRow: (index: number) => void;
  onDropRow: (targetIndex: number, transferred?: string) => void;
  onDragEndRow: () => void;
  move: (i: number, dir: number) => void;
  removeSymbol: (symbol: string) => void;
  openTicket: (symbol: string) => void;
}) {
  const canMoveUp = index > 0;
  const canMoveDown = index < total - 1;

  return (
    <div
      className={`watch-row${isDragOver ? " drag-over" : ""}`}
      draggable
      onClick={() => openTicket(symbol)}
      onDragStart={e => {
        onDragStartRow(index);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(index));
      }}
      onDragOver={e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOverRow(index);
      }}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onDragLeaveRow(index);
        }
      }}
      onDrop={e => {
        e.preventDefault();
        onDropRow(index, e.dataTransfer.getData("text/plain"));
      }}
      onDragEnd={onDragEndRow}
    >
      <span
        role="button"
        tabIndex={0}
        className="drag"
        title="Drag to reorder; use Arrow Up/Arrow Down"
        aria-label={`Reorder ${symbol}; use Arrow Up or Arrow Down`}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => {
          if (e.key === "ArrowUp" && canMoveUp) {
            e.preventDefault();
            e.stopPropagation();
            move(index, -1);
          } else if (e.key === "ArrowDown" && canMoveDown) {
            e.preventDefault();
            e.stopPropagation();
            move(index, 1);
          }
        }}
      >
        ⠿
      </span>
      <button
        type="button"
        className="instrument"
        onClick={e => {
          e.stopPropagation();
          openTicket(symbol);
        }}
      >
        <b>{symbol}</b>
      </button>
      <LivePriceCell symbol={symbol} className="price" />
      <LiveChangeCell symbol={symbol} />
      <div
        className="row-actions"
        onClick={e => e.stopPropagation()}
        onDragStart={e => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <button
          type="button"
          onClick={() => move(index, -1)}
          disabled={!canMoveUp}
          title={canMoveUp ? "Move up" : "Already first"}
          aria-label={canMoveUp ? `Move ${symbol} up` : `${symbol} is already first`}
        >
          ↑
        </button>
        <button
          type="button"
          onClick={() => move(index, 1)}
          disabled={!canMoveDown}
          title={canMoveDown ? "Move down" : "Already last"}
          aria-label={canMoveDown ? `Move ${symbol} down` : `${symbol} is already last`}
        >
          ↓
        </button>
        <button
          type="button"
          className="remove"
          onClick={() => removeSymbol(symbol)}
          title={`Remove ${symbol}`}
          aria-label={`Remove ${symbol}`}
        >
          ×
        </button>
      </div>
    </div>
  );
});

export function Watchlists() {
  const watchlists = useTradingStore(s => s.watchlists);
  const activeWatchlist = useTradingStore(s => s.activeWatchlist);
  const setActiveWatchlist = useTradingStore(s => s.setActiveWatchlist);
  const createWatchlist = useTradingStore(s => s.createWatchlist);
  const renameWatchlist = useTradingStore(s => s.renameWatchlist);
  const deleteWatchlist = useTradingStore(s => s.deleteWatchlist);
  const addWatchlistSymbol = useTradingStore(s => s.addWatchlistSymbol);
  const removeWatchlistSymbol = useTradingStore(s => s.removeWatchlistSymbol);
  const moveWatchlistSymbol = useTradingStore(s => s.moveWatchlistSymbol);
  const reorderWatchlistSymbol = useTradingStore(s => s.reorderWatchlistSymbol);
  const openTicket = useTradingStore(s => s.openTicket);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);

  const current = watchlists.find(l => l.id === activeWatchlist) ?? watchlists[0];
  const currentId = current?.id ?? "";

  const resetTransient = useCallback(() => {
    setSymbolSearch("");
    setPickerOpen(false);
    setDragOverIndex(null);
    dragIndexRef.current = null;
  }, []);

  const switchWatchlist = useCallback((id: string) => {
    setActiveWatchlist(id);
    resetTransient();
  }, [setActiveWatchlist, resetTransient]);

  const move = useCallback((i: number, dir: number) => {
    if (!currentId) return;
    moveWatchlistSymbol(currentId, i, dir);
  }, [currentId, moveWatchlistSymbol]);

  const removeSymbol = useCallback((symbol: string) => {
    if (!currentId) return;
    removeWatchlistSymbol(currentId, symbol);
  }, [currentId, removeWatchlistSymbol]);

  const onDragStartRow = useCallback((index: number) => {
    dragIndexRef.current = index;
  }, []);

  const onDragOverRow = useCallback((index: number) => {
    setDragOverIndex(prev => (prev === index ? prev : index));
  }, []);

  const onDragLeaveRow = useCallback((index: number) => {
    setDragOverIndex(prev => (prev === index ? null : prev));
  }, []);

  const onDropRow = useCallback((targetIndex: number, transferred?: string) => {
    const parsed = transferred !== undefined && transferred.trim() !== "" ? Number(transferred) : NaN;
    const from = dragIndexRef.current ?? parsed;
    dragIndexRef.current = null;
    setDragOverIndex(null);
    if (!currentId || !Number.isInteger(from)) return;
    reorderWatchlistSymbol(currentId, from, targetIndex);
  }, [currentId, reorderWatchlistSymbol]);

  const onDragEndRow = useCallback(() => {
    dragIndexRef.current = null;
    setDragOverIndex(null);
  }, []);

  if (!current) return null;

  const add = () => {
    if (createWatchlist()) resetTransient();
  };
  const openRename = () => {
    setRenameValue(current.name);
    setRenameOpen(true);
  };
  const saveRename = () => {
    const name = renameValue.trim();
    if (!name) return;
    renameWatchlist(current.id, name);
    setRenameOpen(false);
  };
  const remove = () => {
    deleteWatchlist(current.id);
    setDeleteOpen(false);
    resetTransient();
  };
  const currentNumber = watchlists.findIndex(l => l.id === current.id) + 1;
  const symbolMatches = STOCKS.map(([s]) => s).filter(s => s.toLowerCase().includes(symbolSearch.trim().toLowerCase()));

  return (
    <section className="watchlist-page">
      <div className="page-heading watchlist-heading">
        <div>
          <p className="eyebrow">WATCHLISTS</p>
          <h1>{current.name}</h1>
          <p className="page-subtitle">{current.symbols.length} instruments · live market prices</p>
        </div>
        <div className="heading-actions">
          <button type="button" onClick={add} disabled={watchlists.length >= 8} title={watchlists.length >= 8 ? "Maximum 8 watchlists reached" : "Create watchlist"}>+ New</button>
          <button type="button" onClick={openRename}>Rename</button>
          <button type="button" className="danger" onClick={() => setDeleteOpen(true)}>Delete</button>
        </div>
      </div>
      {renameOpen && (
        <div className="dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setRenameOpen(false); }}>
          <div className="rename-dialog" role="dialog" aria-modal="true" aria-labelledby="rename-title">
            <h2 id="rename-title">Rename watchlist</h2>
            <label htmlFor="watchlist-name">Watchlist name</label>
            <input
              id="watchlist-name"
              autoFocus
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") saveRename();
                if (e.key === "Escape") setRenameOpen(false);
              }}
            />
            <div className="dialog-actions">
              <button type="button" onClick={() => setRenameOpen(false)}>Cancel</button>
              <button type="button" className="primary" onClick={saveRename} disabled={!renameValue.trim()}>Save</button>
            </div>
          </div>
        </div>
      )}
      {deleteOpen && (
        <div className="dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setDeleteOpen(false); }}>
          <div className="rename-dialog delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
            <h2 id="delete-title">Delete watchlist {currentNumber}?</h2>
            <p>Are you sure you want to delete <b>{current.name}</b>? This will remove its {current.symbols.length} instrument{current.symbols.length === 1 ? "" : "s"} from this watchlist.</p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setDeleteOpen(false)}>Cancel</button>
              <button type="button" className="destructive" onClick={remove}>Delete watchlist</button>
            </div>
          </div>
        </div>
      )}
      <div className="watchlist-toolbar">
        <div>
          <label htmlFor="watchlist-select">Market watch</label>
          <select id="watchlist-select" value={current.id} onChange={e => switchWatchlist(e.target.value)}>
            {watchlists.map(l => <option key={l.id} value={l.id}>{l.name} ({l.symbols.length})</option>)}
          </select>
        </div>
        <div className="watchlist-toolbar-meta">
          <span>Watchlists</span>
          <b>{watchlists.length} / 8</b>
        </div>
      </div>
      {watchlists.length >= 8 && <p className="watchlist-limit">Maximum 8 watchlists reached</p>}
      <div className="watchlist-layout">
        <section className="panel watchlist-panel">
          <div className="symbol-picker">
            <div className="picker-label">
              <span>Add instrument</span>
              <small>Search and select a listed stock</small>
            </div>
            <div
              className="symbol-search"
              onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPickerOpen(false); }}
              onKeyDown={e => { if (e.key === "Escape") setPickerOpen(false); }}
            >
              <input
                aria-label="Search symbols"
                value={symbolSearch}
                onFocus={() => setPickerOpen(true)}
                onChange={e => { setSymbolSearch(e.target.value); setPickerOpen(true); }}
                placeholder="Search or browse symbols..."
              />
              {pickerOpen && (
                <div className="symbol-results" onMouseDown={e => e.preventDefault()}>
                  {symbolMatches.length ? symbolMatches.map(s => {
                    const added = current.symbols.includes(s);
                    return (
                      <button
                        type="button"
                        key={s}
                        disabled={added}
                        className={added ? "added-symbol" : ""}
                        onClick={() => {
                          if (added) return;
                          addWatchlistSymbol(current.id, s);
                          setSymbolSearch("");
                        }}
                      >
                        <b>{s}</b>
                        <span>{added ? "Added" : "Add"}</span>
                      </button>
                    );
                  }) : <div className="no-symbols">No matching symbol</div>}
                </div>
              )}
            </div>
          </div>
          {current.symbols.length === 0 ? (
            <div className="empty">This watchlist is empty<br /><small>Add a stock to begin tracking it.</small></div>
          ) : (
            <>
              <div className="watch-table-head" aria-hidden="true">
                <span />
                <span>Instrument</span>
                <span>LTP</span>
                <span>Change</span>
                <span>Actions</span>
              </div>
              <div className="watch-rows">
                {current.symbols.map((s, i) => (
                  <WatchlistStockRow
                    key={s}
                    symbol={s}
                    index={i}
                    total={current.symbols.length}
                    isDragOver={dragOverIndex === i}
                    onDragStartRow={onDragStartRow}
                    onDragOverRow={onDragOverRow}
                    onDragLeaveRow={onDragLeaveRow}
                    onDropRow={onDropRow}
                    onDragEndRow={onDragEndRow}
                    move={move}
                    removeSymbol={removeSymbol}
                    openTicket={openTicket}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <nav className="watchlist-bottom-tabs" aria-label="Watchlists">
        {watchlists.map(l => (
          <button
            type="button"
            key={l.id}
            className={l.id === current.id ? "active" : ""}
            onClick={() => switchWatchlist(l.id)}
          >
            <b>{l.name}</b>
            <small>{l.symbols.length} stocks</small>
          </button>
        ))}
      </nav>
    </section>
  );
}
