"use client";
import { useEffect, useRef, useState } from "react";
import { money, Order, OrderType, useTradingStore } from "@/store/tradingStore";

export function Ticket() {
  const ticket = useTradingStore(s => s.ticket);
  if (!ticket) return null;
  return <TicketForm key={`${ticket.symbol}-${ticket.side}-${ticket.qty ?? ""}`} ticket={ticket} />;
}

function TicketForm({ ticket }: { ticket: { symbol: string; side: "Buy" | "Sell"; qty?: number; source?: "holding" } }) {
  const ltp = useTradingStore(s => s.prices[ticket.symbol]);
  const wallet = useTradingStore(s => s.wallet);
  const holdings = useTradingStore(s => s.holdings);
  const closeTicket = useTradingStore(s => s.closeTicket);
  const placeOrder = useTradingStore(s => s.placeOrder);
  const addToast = useTradingStore(s => s.addToast);

  const [initialLtpPaise] = useState(ltp);
  const initialPrice = (initialLtpPaise / 100).toFixed(2);
  const [side, setSide] = useState(ticket.side);
  const [orderType, setOrderType] = useState<OrderType>("Market");
  const [qty, setQty] = useState(ticket.qty ? String(ticket.qty) : "1");
  const [limit, setLimit] = useState(initialPrice);
  const [trigger, setTrigger] = useState(initialPrice);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const submitting = useRef(false);
  const limitInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTicket();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeTicket]);

  const trimmedQty = qty.trim();
  const isWholePositiveQty = /^\d+$/.test(trimmedQty);
  const q = isWholePositiveQty ? Number(trimmedQty) : NaN;
  const validQty = isWholePositiveQty && Number.isSafeInteger(q) && q > 0;
  const held = holdings.find(h => h.symbol === ticket.symbol)?.qty ?? 0;
  const limitPaise = limit.trim() ? Math.round(Number(limit) * 100) : 0;
  const estimatedPrice = orderType === "Market" || orderType === "SL-M" ? ltp : (limitPaise || ltp);
  const value = validQty ? q * estimatedPrice : 0;
  const exceedsBalance = validQty && side === "Buy" && value > wallet;
  const exceedsHeld = validQty && side === "Sell" && q > held;

  const selectType = (type: OrderType) => {
    setOrderType(type);
    const currentPrice = (useTradingStore.getState().prices[ticket.symbol] / 100).toFixed(2);
    setLimit(currentPrice);
    setTrigger(currentPrice);
    setError("");
  };

  const switchToLimitFromPrice = () => {
    selectType("Limit");
    window.requestAnimationFrame(() => {
      limitInputRef.current?.focus();
    });
  };

  const submit = () => {
    if (submitting.current) return;
    if (!validQty) {
      setError("Quantity must be a positive whole number");
      return;
    }

    // Read the latest store snapshot at submit time so fast ticks cannot cause stale fills or overdrafts.
    const latest = useTradingStore.getState();
    const liveLtp = latest.prices[ticket.symbol];
    const liveHeld = latest.holdings.find(h => h.symbol === ticket.symbol)?.qty ?? 0;
    const submitLimitPaise = limit.trim() ? Math.round(Number(limit) * 100) : 0;
    const submitTriggerPaise = trigger.trim() ? Math.round(Number(trigger) * 100) : 0;

    if (orderType === "Limit" && (!Number.isSafeInteger(submitLimitPaise) || submitLimitPaise <= 0)) {
      setError("Enter a valid limit price");
      return;
    }
    if ((orderType === "SL" || orderType === "SL-M") && (!Number.isSafeInteger(submitTriggerPaise) || submitTriggerPaise <= 0)) {
      setError("Enter a valid trigger price");
      return;
    }
    if (orderType === "SL" && (!Number.isSafeInteger(submitLimitPaise) || submitLimitPaise <= 0)) {
      setError("Enter a valid limit price");
      return;
    }

    let status: "Executed" | "Pending" = "Executed";
    if (orderType === "Limit") {
      status = (side === "Buy" ? liveLtp <= submitLimitPaise : liveLtp >= submitLimitPaise) ? "Executed" : "Pending";
    } else if (orderType === "SL" || orderType === "SL-M") {
      status = (side === "Buy" ? liveLtp >= submitTriggerPaise : liveLtp <= submitTriggerPaise) ? "Executed" : "Pending";
    }

    const submitEstimatedPrice = orderType === "Market" || orderType === "SL-M" ? liveLtp : submitLimitPaise;
    const executionPrice = status === "Executed"
      ? (orderType === "Limit" ? submitLimitPaise : (orderType === "SL" ? submitLimitPaise : liveLtp))
      : submitEstimatedPrice;
    const orderValue = q * executionPrice;

    if (!Number.isSafeInteger(orderValue) || orderValue <= 0) {
      setError("Order value is invalid");
      return;
    }
    if (side === "Buy" && orderValue > latest.wallet) {
      setError(`Order value (${money(orderValue)}) exceeds available balance (${money(latest.wallet)})`);
      return;
    }
    if (side === "Sell" && q > liveHeld) {
      setError(`Only ${liveHeld} share${liveHeld === 1 ? "" : "s"} held`);
      return;
    }

    const order: Order = {
      id: crypto.randomUUID(),
      symbol: ticket.symbol,
      side,
      qty: q,
      price: executionPrice,
      value: orderValue,
      at: new Date().toISOString(),
      orderType,
      status,
      trigger: submitTriggerPaise || undefined,
      limit: submitLimitPaise || undefined,
    };

    submitting.current = true;
    setSubmitted(true);
    const result = placeOrder(order);
    if (!result.ok) {
      submitting.current = false;
      setSubmitted(false);
      setError(result.error);
      return;
    }
    closeTicket();
    addToast(
      status === "Pending"
        ? `${side} ${orderType} order placed and pending`
        : `${side} ${orderType} order executed for ${q} ${ticket.symbol}`,
    );
  };

  const inlineError = error || (
    exceedsBalance
      ? `Order value (${money(value)}) exceeds available balance (${money(wallet)})`
      : exceedsHeld
        ? `Only ${held} share${held === 1 ? "" : "s"} held`
        : ""
  );

  return (
    <div className="ticket-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) closeTicket(); }}>
      <section className="ticket" role="dialog" aria-modal="true" aria-labelledby="order-ticket-title">
        <header>
          <div>
            <small>ORDER TICKET</small>
            <h2 id="order-ticket-title">{ticket.symbol}</h2>
          </div>
          <button aria-label="Close order ticket" onClick={closeTicket}>×</button>
        </header>
        <div className="ltp"><span>Live LTP</span><strong>{money(ltp)}</strong></div>
        <div className="order-types">
          {(["Market", "Limit", "SL", "SL-M"] as OrderType[]).map(t => (
            <button key={t} className={orderType === t ? "active" : ""} onClick={() => selectType(t)}>{t}</button>
          ))}
        </div>
        <div className="side-toggle">
          {(["Buy", "Sell"] as const).map(s => (
            <button key={s} onClick={() => { setSide(s); setError(""); }} className={side === s ? s.toLowerCase() : ""}>{s}</button>
          ))}
        </div>
        {orderType === "Market" && (
          <label className="qty">
            Price
            <input
              type="text"
              value="0"
              readOnly
              className="market-price-input"
              aria-label="Market price (click to switch to Limit order)"
              title="Click to switch to Limit order"
              onClick={switchToLimitFromPrice}
              onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  switchToLimitFromPrice();
                }
              }}
            />
            <small className="qty-hint">Market order · click price to switch to Limit</small>
          </label>
        )}
        {orderType === "Limit" && (
          <label className="qty">
            Limit price
            <input ref={limitInputRef} value={limit} onChange={e => { setLimit(e.target.value); setError(""); }} type="number" min="0" step=".01" />
          </label>
        )}
        {(orderType === "SL" || orderType === "SL-M") && (
          <label className="qty">
            Trigger price
            <input value={trigger} onChange={e => { setTrigger(e.target.value); setError(""); }} type="number" min="0" step=".01" />
          </label>
        )}
        {orderType === "SL" && (
          <label className="qty">
            Limit price
            <input value={limit} onChange={e => { setLimit(e.target.value); setError(""); }} type="number" min="0" step=".01" />
          </label>
        )}
        <label className="qty">
          Quantity
          <input value={qty} onChange={e => { setQty(e.target.value); setError(""); }} type="number" min="1" step="1" />
        </label>
        <div className="order-calculation">
          <div><span>Quantity</span><b>{validQty ? q : "—"}</b></div>
          <div><span>Price</span><b>{money(estimatedPrice)}</b></div>
          <div className="calculation-total"><span>Order value</span><b>{money(value)}</b></div>
          <small>{validQty ? `${q} × ${money(estimatedPrice)} = ${money(value)}` : "Enter a valid positive whole number"}</small>
        </div>
        <div className="ticket-summary">
          <div><span>Available margin</span><b>{money(wallet)}</b></div>
          <div><span>Shares held</span><b>{held}</b></div>
        </div>
        {inlineError && <p className="error" role="alert">{inlineError}</p>}
        <button className={`place ${side.toLowerCase()}`} disabled={submitted} onClick={submit}>
          {submitted ? "Placing…" : `Place ${side} ${orderType}`}
        </button>
      </section>
    </div>
  );
}
