"use client";

import type { PositionYield } from "@/hooks/useYieldCalculations";
import { formatPnL } from "@/lib/format";

interface YieldDashboardProps {
  totalNotional: number;
  unrealizedPnL: number;
  annualizedYield: number;
  positions: PositionYield[];
}

export function YieldDashboard({
  totalNotional,
  unrealizedPnL,
  annualizedYield,
  positions,
}: YieldDashboardProps) {
  const pnlColor =
    unrealizedPnL > 0
      ? "text-emerald-600"
      : unrealizedPnL < 0
        ? "text-red-600"
        : "text-gray-600";
  const yieldColor =
    annualizedYield > 0
      ? "text-emerald-600"
      : annualizedYield < 0
        ? "text-red-600"
        : "text-gray-600";

  return (
    <div>
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-gray-500 mb-1">Total Notional</div>
          <div className="text-xl font-bold text-gray-900">
            ${totalNotional.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-gray-500 mb-1">Unrealized PnL</div>
          <div className={`text-xl font-bold ${pnlColor}`}>
            {formatPnL(unrealizedPnL)} USDC
          </div>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-gray-500 mb-1">Annualized Yield</div>
          <div className={`text-xl font-bold ${yieldColor}`}>
            {annualizedYield >= 0 ? "+" : ""}{annualizedYield.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Position table */}
      {positions.length > 0 && (
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-xs uppercase">
                <th className="px-4 py-3 text-left font-medium">Market</th>
                <th className="px-4 py-3 text-left font-medium">Side</th>
                <th className="px-4 py-3 text-right font-medium">Notional</th>
                <th className="px-4 py-3 text-right font-medium">Entry Rate</th>
                <th className="px-4 py-3 text-right font-medium">Current</th>
                <th className="px-4 py-3 text-right font-medium">PnL</th>
                <th className="px-4 py-3 text-right font-medium">Carry</th>
                <th className="px-4 py-3 text-right font-medium">Days Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {positions.map((pos) => {
                const posColor =
                  pos.unrealizedPnL > 0
                    ? "text-emerald-600"
                    : pos.unrealizedPnL < 0
                      ? "text-red-600"
                      : "text-gray-600";
                const carryColor =
                  pos.carryYield > 0
                    ? "text-emerald-600"
                    : pos.carryYield < 0
                      ? "text-red-600"
                      : "text-gray-500";
                const symbol = pos.market === "USD/KRW" ? "₩" : pos.market === "USD/JPY" ? "¥" : "€";

                return (
                  <tr key={pos.tokenId.toString()} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{pos.market}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          pos.isLong
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {pos.isLong ? "Long" : "Short"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">${pos.notional.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">{symbol}{pos.forwardRate.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">{symbol}{pos.currentRate.toFixed(2)}</td>
                    <td className={`px-4 py-3 text-right font-medium ${posColor}`}>
                      {formatPnL(pos.unrealizedPnL)}
                    </td>
                    <td className={`px-4 py-3 text-right ${carryColor}`}>
                      {pos.carryYield > 0 ? "+" : ""}{pos.carryYield.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {pos.daysToMaturity > 0 ? `${Math.ceil(pos.daysToMaturity)}d` : "Matured"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {positions.length === 0 && (
        <div className="text-center py-8 text-gray-400 text-sm">
          No active positions. Enter a carry trade or create a forward to see portfolio yield.
        </div>
      )}
    </div>
  );
}
