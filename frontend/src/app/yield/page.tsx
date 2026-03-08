"use client";

import { useAccount } from "wagmi";
import { useYieldCalculations } from "@/hooks/useYieldCalculations";
import { YieldDashboard } from "@/components/yield/YieldDashboard";
import { FundingArbitrage } from "@/components/yield/FundingArbitrage";
import type { MarketKey } from "@/lib/constants";

export default function YieldPage() {
  const { isConnected } = useAccount();
  const { forwardCurves, portfolioYield, fxRates } =
    useYieldCalculations();

  const spotRates: Record<MarketKey, number> | null = fxRates
    ? { "USD/KRW": fxRates.rates.KRW, "USD/JPY": fxRates.rates.JPY, "EUR/USD": fxRates.rates.EUR, "SAMSUNG/USD": fxRates.rates.SAMSUNG, "GOOGLE/USD": fxRates.rates.GOOGLE }
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Yield</h1>
        <p className="text-sm text-gray-500 mt-1">
          Structured products built on Forward Exchange
        </p>
      </div>

      {/* Yield Dashboard */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Portfolio Yield
        </h2>
        {isConnected ? (
          <YieldDashboard
            totalNotional={portfolioYield.totalNotional}
            unrealizedPnL={portfolioYield.unrealizedPnL}
            annualizedYield={portfolioYield.annualizedYield}
            positions={portfolioYield.positions}
          />
        ) : (
          <div className="text-center py-8 text-gray-400 text-sm border border-gray-200 rounded-xl bg-white">
            Connect wallet to view portfolio yield
          </div>
        )}
      </section>

      {/* Funding Rate Arbitrage */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Perp Funding vs Forward Rate
        </h2>
        <FundingArbitrage spotRates={spotRates} forwardCurves={forwardCurves} />
      </section>

    </div>
  );
}
