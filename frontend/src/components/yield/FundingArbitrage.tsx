"use client";

import { useHLFunding, type HLFundingData } from "@/hooks/useHLFunding";
import type { MarketKey } from "@/lib/constants";
import Link from "next/link";

const MARKET_TO_POOL_KEY: Record<string, string> = {
  "SAMSUNG/USD": "SAMSUNG",
  "GOOGLE/USD": "GOOGLE",
  "EUR/USD": "EUR",
  "USD/JPY": "JPY",
  "USD/KRW": "KRW",
};

interface FundingArbitrageProps {
  spotRates: Record<MarketKey, number> | null;
  forwardCurves: Record<MarketKey, { tenor: string; days: number; rate: number }[]> | null;
}

interface StrategyRow {
  market: MarketKey;
  label: string;
  icon: string;
  logo?: string;
  hlTicker: string;
  hlFunding: HLFundingData | null;
  spotPrice: number;
  forward3m: number;
  forwardPremium: number; // (forward - spot) / spot as %
  strategy: "long-perp-short-fwd" | "short-perp-long-fwd" | null;
  netYield: number; // annualized %
}

function buildStrategies(
  funding: Record<string, HLFundingData> | undefined,
  spotRates: Record<MarketKey, number> | null,
  forwardCurves: Record<MarketKey, { tenor: string; days: number; rate: number }[]> | null
): StrategyRow[] {
  const markets: {
    market: MarketKey;
    label: string;
    icon: string;
    logo?: string;
    hlTicker: string;
  }[] = [
    { market: "SAMSUNG/USD", label: "Samsung", icon: "", logo: "/logo-samsung.svg", hlTicker: "SMSN" },
    { market: "GOOGLE/USD", label: "Google", icon: "", logo: "/logo-google.svg", hlTicker: "GOOGL" },
    { market: "EUR/USD", label: "EUR/USD", icon: "\u{1F1EA}\u{1F1FA}", hlTicker: "EUR" },
    { market: "USD/JPY", label: "USD/JPY", icon: "\u{1F1EF}\u{1F1F5}", hlTicker: "JPY" },
  ];

  return markets.map((m) => {
    const hlData = funding?.[m.market] ?? null;
    const spot = spotRates?.[m.market] ?? 0;
    const curve = forwardCurves?.[m.market];
    const point3m = curve?.find((p) => p.tenor === "3M");
    // Stocks (SAMSUNG, GOOGLE): forward ≈ spot (no interest rate differential)
    const isStock = m.market === "SAMSUNG/USD" || m.market === "GOOGLE/USD";
    const fwd3m = isStock ? spot : (point3m?.rate ?? 0);
    const forwardPremium = spot > 0 && fwd3m > 0 ? ((fwd3m - spot) / spot) * 100 : 0;

    // Strategy: when funding is negative, longs receive funding
    // → Long perp on HL (receive funding) + Short forward on ForwardX (sfToken hedge)
    // When funding is positive, shorts receive funding
    // → Short perp + Long forward (fToken hedge)
    const fundingAnn = hlData?.fundingAnnualized ?? 0;
    let strategy: StrategyRow["strategy"] = null;
    let netYield = 0;

    if (fundingAnn < -1) {
      // Negative funding → longs get paid
      strategy = "long-perp-short-fwd";
      // Net = |funding earned| - forward premium cost (annualized)
      netYield = Math.abs(fundingAnn) - Math.abs(forwardPremium * 4); // 3M premium × 4 = annualized
    } else if (fundingAnn > 1) {
      // Positive funding → shorts get paid
      strategy = "short-perp-long-fwd";
      netYield = Math.abs(fundingAnn) - Math.abs(forwardPremium * 4);
    }

    return {
      ...m,
      hlFunding: hlData,
      spotPrice: spot,
      forward3m: fwd3m,
      forwardPremium,
      strategy,
      netYield,
    };
  });
}

function formatFunding(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function formatPrice(market: MarketKey, value: number): string {
  if (!value) return "—";
  if (market === "EUR/USD") return `€${value.toFixed(4)}`;
  if (market === "USD/JPY") return `¥${value.toFixed(2)}`;
  return `$${value.toFixed(2)}`;
}

function StrategyBadge({ strategy }: { strategy: StrategyRow["strategy"] }) {
  if (!strategy) return <span className="text-xs text-gray-400">Low spread</span>;

  if (strategy === "long-perp-short-fwd") {
    return (
      <div className="flex items-center gap-1.5">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span className="text-xs font-medium text-emerald-700">
          Long Perp + sfToken
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500" />
      <span className="text-xs font-medium text-blue-700">
        Short Perp + fToken
      </span>
    </div>
  );
}

export function FundingArbitrage({ spotRates, forwardCurves }: FundingArbitrageProps) {
  const { data, isLoading } = useHLFunding();
  const strategies = buildStrategies(data?.funding, spotRates, forwardCurves);

  return (
    <div className="space-y-4">
      {/* Explainer */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-5 text-white">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-sm">Funding Rate Arbitrage</h3>
            <p className="text-xs text-gray-300 mt-1 leading-relaxed">
              When Hyperliquid perp funding is <span className="text-red-400 font-medium">negative</span>, longs get paid.
              Hedge with <span className="text-amber-400 font-medium">sfToken</span> (short forward) on ForwardX to earn funding while staying delta-neutral.
              3-month maturity locks in the carry.
            </p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
          <div className="col-span-2">Asset</div>
          <div className="col-span-2 text-right">HL Funding (ann.)</div>
          <div className="col-span-1 text-right">Spot</div>
          <div className="col-span-2 text-right">Forward 3M</div>
          <div className="col-span-2 text-center">Strategy</div>
          <div className="col-span-2 text-right">Est. Yield</div>
          <div className="col-span-1 text-right"></div>
        </div>

        {isLoading ? (
          <div className="px-5 py-8 text-center text-sm text-gray-400">
            Loading Hyperliquid data...
          </div>
        ) : (
          strategies.map((row) => (
            <div
              key={row.market}
              className="grid grid-cols-12 gap-2 px-5 py-3.5 items-center text-sm border-b border-gray-100 last:border-b-0 hover:bg-gray-50/50 transition-colors"
            >
              {/* Asset */}
              <div className="col-span-2 flex items-center gap-2">
                {row.logo ? (
                  <img src={row.logo} alt={row.label} width={18} height={18} className="rounded" />
                ) : (
                  <span className="text-base">{row.icon}</span>
                )}
                <div>
                  <div className="font-medium text-gray-900 text-sm">{row.label}</div>
                  <div className="text-[10px] text-gray-400">xyz:{row.hlTicker}</div>
                </div>
              </div>

              {/* HL Funding */}
              <div className="col-span-2 text-right">
                {row.hlFunding ? (
                  <div>
                    <span className={`font-mono font-semibold text-sm ${
                      row.hlFunding.fundingAnnualized < 0 ? "text-red-600" :
                      row.hlFunding.fundingAnnualized > 0 ? "text-emerald-600" : "text-gray-500"
                    }`}>
                      {formatFunding(row.hlFunding.fundingAnnualized)}
                    </span>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      {(row.hlFunding.fundingHourly * 100).toFixed(4)}%/hr
                    </div>
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </div>

              {/* Spot */}
              <div className="col-span-1 text-right text-gray-700 font-mono text-xs">
                {formatPrice(row.market, row.spotPrice)}
              </div>

              {/* Forward 3M */}
              <div className="col-span-2 text-right">
                <span className="font-mono text-xs text-gray-700">
                  {row.forward3m ? formatPrice(row.market, row.forward3m) : "—"}
                </span>
                {row.forwardPremium !== 0 && (
                  <span className={`ml-1 text-[10px] ${
                    row.forwardPremium > 0 ? "text-emerald-600" : "text-red-600"
                  }`}>
                    {row.forwardPremium > 0 ? "+" : ""}{row.forwardPremium.toFixed(2)}%
                  </span>
                )}
              </div>

              {/* Strategy */}
              <div className="col-span-2 text-center">
                <StrategyBadge strategy={row.strategy} />
              </div>

              {/* Est. Yield */}
              <div className="col-span-2 text-right">
                {row.strategy && row.netYield > 0 ? (
                  <span className="font-mono font-bold text-emerald-600">
                    +{row.netYield.toFixed(1)}%
                  </span>
                ) : row.strategy ? (
                  <span className="text-xs text-gray-400">Varies</span>
                ) : (
                  <span className="text-xs text-gray-400">—</span>
                )}
              </div>

              {/* Action */}
              <div className="col-span-1 text-right">
                <Link
                  href={`/pool?market=${MARKET_TO_POOL_KEY[row.market] ?? row.market}`}
                  className="inline-block px-2.5 py-1 text-[11px] font-medium rounded-full bg-gray-900 text-white hover:bg-gray-700 transition-colors"
                >
                  Trade
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Strategy Detail Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Negative Funding Strategy */}
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <h4 className="text-sm font-semibold text-gray-900">Negative Funding</h4>
          </div>
          <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">1.</span>
              <span>Buy <span className="font-medium text-gray-900">sfToken</span> on ForwardX Pool (short forward exposure, 3M maturity)</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">2.</span>
              <span>Open <span className="font-medium text-emerald-700">Long</span> on Hyperliquid perp (receive funding every hour)</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">3.</span>
              <span>At maturity, redeem sfToken for USDC. Close perp position.</span>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
            Net PnL = Funding received - Forward premium paid
          </div>
        </div>

        {/* Positive Funding Strategy */}
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <h4 className="text-sm font-semibold text-gray-900">Positive Funding</h4>
          </div>
          <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">1.</span>
              <span>Buy <span className="font-medium text-gray-900">fToken</span> on ForwardX Pool (long forward exposure, 3M maturity)</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">2.</span>
              <span>Open <span className="font-medium text-blue-700">Short</span> on Hyperliquid perp (receive funding every hour)</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-gray-400 mt-px">3.</span>
              <span>At maturity, redeem fToken for USDC. Close perp position.</span>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
            Net PnL = Funding received - Forward premium paid
          </div>
        </div>
      </div>
    </div>
  );
}
