"use client";
import { memo, useEffect, useRef } from "react";
import { Change } from "./Change";
import { money, useTradingStore } from "@/store/tradingStore";

export const LivePriceCell = memo(function LivePriceCell({
  symbol,
  className,
}: {
  symbol: string;
  className?: string;
}) {
  const price = useTradingStore(s => s.prices[symbol]);
  const prevRef = useRef(price);
  const toggleRef = useRef(false);
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (price === prevRef.current) return;
    const dir = price > prevRef.current ? "up" : "down";
    prevRef.current = price;
    const el = spanRef.current;
    if (!el) return;
    toggleRef.current = !toggleRef.current;
    el.classList.remove("up-a", "up-b", "down-a", "down-b");
    el.classList.add(
      dir === "up"
        ? (toggleRef.current ? "up-a" : "up-b")
        : (toggleRef.current ? "down-a" : "down-b"),
    );
  }, [price]);

  return (
    <span
      ref={spanRef}
      className={className ? `price-update ${className}` : "price-update"}
    >
      {money(price)}
    </span>
  );
});

export const LiveChangeCell = memo(function LiveChangeCell({
  symbol,
}: {
  symbol: string;
}) {
  const price = useTradingStore(s => s.prices[symbol]);
  return <Change symbol={symbol} price={price} />;
});

export const LiveSparkCell = memo(function LiveSparkCell({
  symbol,
  base,
}: {
  symbol: string;
  base: number;
}) {
  const price = useTradingStore(s => s.prices[symbol]);
  const d = price - base;
  const pct = (d / base) * 100;
  return (
    <div className="spark">
      <i
        style={{ width: `${Math.min(100, 50 + Math.abs(pct) * 12)}%` }}
        className={d >= 0 ? "positive" : "negative"}
      />
    </div>
  );
});
