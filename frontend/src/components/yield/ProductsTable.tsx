"use client";

import { useState } from "react";
import { CarryTradeCard, type CarryMarketData } from "./CarryTradeCard";
import { RangeForwardBuilder } from "./RangeForwardBuilder";
import type { MarketKey } from "@/lib/constants";

interface ProductsTableProps {
  carryData: CarryMarketData[] | null;
  spotRates: Record<MarketKey, number> | null;
  onSuccess?: () => void;
}

type RowKey = "carry-USD/KRW" | "carry-USD/JPY" | "carry-EUR/USD" | "range-USD/KRW" | "range-USD/JPY" | "range-EUR/USD";

interface ProductRow {
  key: RowKey;
  product: string;
  market: MarketKey;
  yield: string;
  yieldColor: string;
  spot: string;
  forward: string;
}

function formatRate(market: MarketKey, value: number): string {
  const symbol = market === "USD/KRW" ? "₩" : market === "USD/JPY" ? "¥" : "€";
  const decimals = market === "EUR/USD" ? 4 : 2;
  return `${symbol}${value.toFixed(decimals)}`;
}

function buildRows(
  carryData: CarryMarketData[] | null,
  spotRates: Record<MarketKey, number> | null
): ProductRow[] {
  const markets: MarketKey[] = ["USD/KRW", "USD/JPY", "EUR/USD"];

  const carryRows: ProductRow[] = markets.map((m, i) => {
    const data = carryData?.[i];
    const yieldVal = data?.annualizedYield ?? 0;
    const yieldStr = data
      ? `${yieldVal > 0 ? "+" : ""}${yieldVal.toFixed(2)}%`
      : "—";
    const yieldColor = data
      ? yieldVal > 0
        ? "text-emerald-600"
        : yieldVal < 0
          ? "text-red-600"
          : "text-gray-500"
      : "text-gray-400";

    return {
      key: `carry-${m}` as RowKey,
      product: "Carry Trade",
      market: m,
      yield: yieldStr,
      yieldColor,
      spot: data ? formatRate(m, data.spot) : "—",
      forward: data ? formatRate(m, data.impliedForward90d) : "—",
    };
  });

  const rangeRows: ProductRow[] = markets.map((m) => {
    const spot = spotRates?.[m];
    return {
      key: `range-${m}` as RowKey,
      product: "Range Forward",
      market: m,
      yield: "—",
      yieldColor: "text-gray-400",
      spot: spot ? formatRate(m, spot) : "—",
      forward: "—",
    };
  });

  return [...carryRows, ...rangeRows];
}

export function ProductsTable({ carryData, spotRates, onSuccess }: ProductsTableProps) {
  const [expandedRow, setExpandedRow] = useState<RowKey | null>(null);
  const rows = buildRows(carryData, spotRates);

  function toggle(key: RowKey) {
    setExpandedRow((prev) => (prev === key ? null : key));
  }

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-6 gap-2 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
        <div className="col-span-1">Product</div>
        <div className="col-span-1">Market</div>
        <div className="col-span-1 text-right">Yield</div>
        <div className="col-span-1 text-right">Spot</div>
        <div className="col-span-1 text-right">Forward</div>
        <div className="col-span-1 text-right">Action</div>
      </div>

      {/* Rows */}
      {rows.map((row) => {
        const isExpanded = expandedRow === row.key;
        return (
          <div key={row.key}>
            {/* Row */}
            <button
              onClick={() => toggle(row.key)}
              className="w-full grid grid-cols-6 gap-2 px-5 py-3.5 items-center text-sm hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0"
            >
              <div className="col-span-1 flex items-center gap-2 text-left">
                <svg
                  className={`w-3 h-3 text-gray-400 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M6 4l8 6-8 6V4z" />
                </svg>
                <span className="font-medium text-gray-900">{row.product}</span>
              </div>
              <div className="col-span-1 text-left text-gray-700">{row.market}</div>
              <div className={`col-span-1 text-right font-semibold ${row.yieldColor}`}>
                {row.yield}
              </div>
              <div className="col-span-1 text-right text-gray-700">{row.spot}</div>
              <div className="col-span-1 text-right text-gray-700">{row.forward}</div>
              <div className="col-span-1 text-right">
                <span className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-gray-900 text-white">
                  {isExpanded ? "Close" : "Trade"}
                </span>
              </div>
            </button>

            {/* Expanded Panel */}
            {isExpanded && (
              <div className="border-t border-gray-100 bg-gray-50/50 px-5">
                {row.key.startsWith("carry-") && carryData && (
                  <CarryTradeCard
                    data={carryData.find((d) => d.market === row.market)!}
                    onSuccess={onSuccess}
                  />
                )}
                {row.key.startsWith("range-") && (
                  <RangeForwardBuilder
                    market={row.market}
                    spotRates={spotRates}
                    onSuccess={onSuccess}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
