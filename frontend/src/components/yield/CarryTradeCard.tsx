"use client";

import { useState, useEffect } from "react";
import { parseUnits } from "viem";
import { useCreateOffer } from "@/hooks/useForward";
import { useVault } from "@/hooks/useVault";
import { calcImpliedForward } from "@/hooks/useInterestRates";
import { MARKETS, USDC_DECIMALS, type MarketKey } from "@/lib/constants";
import { formatUSDC } from "@/lib/format";
import { TxButton } from "@/components/shared/TxButton";

export interface CarryMarketData {
  market: MarketKey;
  spot: number;
  rDomestic: number;
  rForeign: number;
  domesticLabel: string;
  foreignLabel: string;
  annualizedYield: number;
  absoluteReturn90d: number;
  impliedForward90d: number;
}

interface CarryTradeCardProps {
  data: CarryMarketData;
  onSuccess?: () => void;
}

export function CarryTradeCard({ data, onSuccess }: CarryTradeCardProps) {
  const [maturityDays, setMaturityDays] = useState("90");
  const [notional, setNotional] = useState("");
  const { freeBalance } = useVault();
  const createOffer = useCreateOffer();

  const days = Number(maturityDays) || 90;
  const impliedRate = calcImpliedForward(
    data.spot,
    data.rDomestic,
    data.rForeign,
    days
  );

  const notionalNum = Number(notional) || 0;
  const expectedReturn = notionalNum * (data.annualizedYield / 100) * (days / 360);

  const symbol = data.market === "USD/KRW" ? "₩" : data.market === "USD/JPY" ? "¥" : "€";
  const freeBalanceNum = freeBalance ? Number(freeBalance) / 1e6 : 0;
  const insufficientBalance = notionalNum > 0 && notionalNum > freeBalanceNum;

  // Which rate is higher?
  const usdHigher = data.rForeign > data.rDomestic;
  const rateDiff = Math.abs(data.rForeign - data.rDomestic);
  const forwardDiscount = ((impliedRate - data.spot) / data.spot * 100);

  function handleEnterCarry() {
    if (!notional || notionalNum <= 0) return;

    const notionalBigInt = parseUnits(notional, USDC_DECIMALS);
    const rateBigInt = parseUnits(impliedRate.toFixed(18), 18);
    const maturityTime = BigInt(
      Math.floor(Date.now() / 1000) + days * 86400
    );

    createOffer.createOffer(
      MARKETS[data.market].id,
      notionalBigInt,
      rateBigInt,
      maturityTime,
      true // Long the forward
    );
  }

  useEffect(() => {
    if (createOffer.isConfirmed) {
      onSuccess?.();
      setNotional("");
      createOffer.reset();
    }
  }, [createOffer.isConfirmed]);

  const yieldColor =
    data.annualizedYield > 0
      ? "text-emerald-600"
      : data.annualizedYield < 0
        ? "text-red-600"
        : "text-gray-600";

  return (
    <div className="py-4 px-1">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900 text-lg">{data.market}</h3>
        <div className="text-right">
          <div className={`text-xl font-bold ${yieldColor}`}>
            {data.annualizedYield > 0 ? "+" : ""}{data.annualizedYield.toFixed(2)}%
          </div>
          <div className="text-[10px] text-gray-400 uppercase tracking-wide">annualized carry</div>
        </div>
      </div>

      {/* Strategy description */}
      <div className="bg-blue-50 rounded-lg px-3 py-2 mb-4 text-xs text-blue-800">
        <span className="font-semibold">Strategy:</span> Long {data.market} Forward @ implied rate.
        {usdHigher
          ? ` USD rate (${data.rForeign.toFixed(1)}%) > ${data.domesticLabel} (${data.rDomestic.toFixed(1)}%) → Forward below spot → profit if FX stable.`
          : ` ${data.domesticLabel} (${data.rDomestic.toFixed(1)}%) > USD rate (${data.rForeign.toFixed(1)}%) → Forward above spot.`
        }
      </div>

      {/* Rate comparison with arrow */}
      <div className="flex items-center gap-2 mb-4">
        <div className={`flex-1 rounded-lg p-3 text-center ${usdHigher ? "bg-emerald-50 ring-1 ring-emerald-200" : "bg-gray-50"}`}>
          <div className="text-[10px] text-gray-500 uppercase tracking-wide">{data.foreignLabel} (USD)</div>
          <div className={`text-lg font-bold ${usdHigher ? "text-emerald-700" : "text-gray-700"}`}>{data.rForeign.toFixed(2)}%</div>
        </div>
        <div className="flex flex-col items-center">
          <div className="text-xs font-semibold text-gray-400">
            {rateDiff.toFixed(1)}%
          </div>
          <svg width="24" height="12" viewBox="0 0 24 12">
            <path d="M2 6h16m0 0l-4-4m4 4l-4 4" stroke={usdHigher ? "#059669" : "#dc2626"} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className={`flex-1 rounded-lg p-3 text-center ${!usdHigher ? "bg-emerald-50 ring-1 ring-emerald-200" : "bg-gray-50"}`}>
          <div className="text-[10px] text-gray-500 uppercase tracking-wide">{data.domesticLabel}</div>
          <div className={`text-lg font-bold ${!usdHigher ? "text-emerald-700" : "text-gray-700"}`}>{data.rDomestic.toFixed(2)}%</div>
        </div>
      </div>

      {/* Forward pricing */}
      <div className="grid grid-cols-3 gap-2 mb-4 text-sm">
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <div className="text-[10px] text-gray-400">Spot</div>
          <div className="font-semibold">{symbol}{data.spot.toFixed(2)}</div>
        </div>
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <div className="text-[10px] text-gray-400">Fwd ({days}d)</div>
          <div className="font-semibold">{symbol}{impliedRate.toFixed(2)}</div>
        </div>
        <div className="bg-gray-50 rounded-lg p-2 text-center">
          <div className="text-[10px] text-gray-400">Discount</div>
          <div className={`font-semibold ${forwardDiscount < 0 ? "text-emerald-600" : "text-red-600"}`}>
            {forwardDiscount > 0 ? "+" : ""}{forwardDiscount.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Maturity</label>
          <select
            value={maturityDays}
            onChange={(e) => setMaturityDays(e.target.value)}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="30">1M (30d)</option>
            <option value="60">2M (60d)</option>
            <option value="90">3M (90d)</option>
            <option value="180">6M (180d)</option>
            <option value="360">12M (360d)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">
            Notional
            {freeBalance !== undefined && (
              <span className="float-right text-gray-400">
                {formatUSDC(freeBalance)} USDC
              </span>
            )}
          </label>
          <input
            type="number"
            value={notional}
            onChange={(e) => setNotional(e.target.value)}
            placeholder={freeBalanceNum > 0 ? freeBalanceNum.toFixed(0) : "100"}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Expected return */}
      {notionalNum > 0 && (
        <div className="rounded-lg p-3 mb-4 border border-gray-100">
          <div className="text-xs text-gray-500 mb-2">If FX rate unchanged at maturity</div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Expected return</span>
            <span className={`font-bold ${expectedReturn >= 0 ? "text-emerald-600" : "text-red-600"}`}>
              {expectedReturn >= 0 ? "+" : ""}${expectedReturn.toFixed(2)} USDC
            </span>
          </div>
          <div className="flex justify-between text-sm mt-1">
            <span className="text-gray-600">Return on notional</span>
            <span className={`font-medium ${expectedReturn >= 0 ? "text-emerald-600" : "text-red-600"}`}>
              {expectedReturn >= 0 ? "+" : ""}{(expectedReturn / notionalNum * 100).toFixed(2)}%
            </span>
          </div>
        </div>
      )}

      {insufficientBalance && (
        <p className="text-xs text-red-500 mb-3">
          Insufficient vault balance. Deposit more USDC first.
        </p>
      )}

      <TxButton
        onClick={handleEnterCarry}
        isPending={createOffer.isPending}
        isConfirming={createOffer.isConfirming}
        isConfirmed={createOffer.isConfirmed}
        label={`Long ${data.market} Forward`}
        disabled={!notional || notionalNum <= 0 || insufficientBalance}
      />

      {createOffer.error && (
        <p className="text-xs text-red-500 mt-2">{createOffer.error.message}</p>
      )}
    </div>
  );
}
