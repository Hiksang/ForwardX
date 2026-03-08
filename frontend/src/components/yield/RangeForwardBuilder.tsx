"use client";

import { useState, useEffect, useMemo } from "react";
import { parseUnits } from "viem";
import { useCreateOffer } from "@/hooks/useForward";
import { useVault } from "@/hooks/useVault";
import { calcRangeForwardPayoff } from "@/hooks/useYieldCalculations";
import { MARKETS, USDC_DECIMALS, type MarketKey } from "@/lib/constants";
import { formatUSDC } from "@/lib/format";
import { TxButton } from "@/components/shared/TxButton";
import { PayoffDiagram } from "./PayoffDiagram";

interface RangeForwardBuilderProps {
  market: MarketKey;
  spotRates: Record<MarketKey, number> | null;
  onSuccess?: () => void;
}

export function RangeForwardBuilder({ market, spotRates, onSuccess }: RangeForwardBuilderProps) {
  const [notional, setNotional] = useState("");
  const [maturityDays, setMaturityDays] = useState("90");
  const [floorInput, setFloorInput] = useState("");
  const [capInput, setCapInput] = useState("");
  const [step, setStep] = useState<"idle" | "long" | "short" | "done">("idle");

  const { freeBalance } = useVault();
  const longOffer = useCreateOffer();
  const shortOffer = useCreateOffer();

  const spot = spotRates?.[market] ?? 0;
  const symbol = market === "USD/KRW" ? "₩" : market === "USD/JPY" ? "¥" : "€";
  const notionalNum = Number(notional) || 0;
  const floor = Number(floorInput) || 0;
  const cap = Number(capInput) || 0;

  // Auto-suggest floor/cap when spot changes
  useEffect(() => {
    if (spot > 0 && !floorInput && !capInput) {
      const offset = market === "USD/KRW" ? 20 : market === "USD/JPY" ? 2 : 0.02;
      setFloorInput((spot - offset).toFixed(2));
      setCapInput((spot + offset).toFixed(2));
    }
  }, [spot, market]);

  // Reset inputs when market changes (prop-driven)
  useEffect(() => {
    setFloorInput("");
    setCapInput("");
  }, [market]);

  const payoff = useMemo(() => {
    if (floor <= 0 || cap <= floor || notionalNum <= 0) return null;
    return calcRangeForwardPayoff(notionalNum, floor, cap, spot);
  }, [floor, cap, notionalNum, spot]);

  // Two needed: notional for long + notional for short
  const totalRequired = notionalNum * 2;
  const freeBalanceNum = freeBalance ? Number(freeBalance) / 1e6 : 0;
  const insufficientBalance = notionalNum > 0 && totalRequired > freeBalanceNum;

  function handleExecute() {
    if (!notional || notionalNum <= 0 || floor <= 0 || cap <= floor) return;

    setStep("long");
    const notionalBigInt = parseUnits(notional, USDC_DECIMALS);
    const floorRate = parseUnits(floor.toFixed(18), 18);
    const maturityTime = BigInt(
      Math.floor(Date.now() / 1000) + Number(maturityDays) * 86400
    );

    // Step 1: Long @ floor rate
    longOffer.createOffer(
      MARKETS[market].id,
      notionalBigInt,
      floorRate,
      maturityTime,
      true // Long
    );
  }

  // Step 2: After long confirms, create short @ cap
  useEffect(() => {
    if (step === "long" && longOffer.isConfirmed) {
      setStep("short");
      const notionalBigInt = parseUnits(notional, USDC_DECIMALS);
      const capRate = parseUnits(cap.toFixed(18), 18);
      const maturityTime = BigInt(
        Math.floor(Date.now() / 1000) + Number(maturityDays) * 86400
      );

      shortOffer.createOffer(
        MARKETS[market].id,
        notionalBigInt,
        capRate,
        maturityTime,
        false // Short
      );
    }
  }, [step, longOffer.isConfirmed]);

  // Step 3: Both confirmed
  useEffect(() => {
    if (step === "short" && shortOffer.isConfirmed) {
      setStep("done");
      onSuccess?.();
    }
  }, [step, shortOffer.isConfirmed]);

  // Reset
  function handleReset() {
    setStep("idle");
    longOffer.reset();
    shortOffer.reset();
  }

  const isExecuting = step !== "idle" && step !== "done";
  const error = longOffer.error || shortOffer.error;

  return (
    <div className="py-4 px-1">
      <div className="grid grid-cols-2 gap-3 mb-4">
        {/* Maturity */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Maturity</label>
          <select
            value={maturityDays}
            onChange={(e) => setMaturityDays(e.target.value)}
            disabled={isExecuting}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="30">30 days (1M)</option>
            <option value="60">60 days (2M)</option>
            <option value="90">90 days (3M)</option>
            <option value="180">180 days (6M)</option>
            <option value="360">360 days (12M)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        {/* Notional */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Notional (USDC)</label>
          <input
            type="number"
            value={notional}
            onChange={(e) => setNotional(e.target.value)}
            placeholder="1000"
            disabled={isExecuting}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        {/* Floor */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Floor Rate ({symbol})</label>
          <input
            type="number"
            value={floorInput}
            onChange={(e) => setFloorInput(e.target.value)}
            placeholder={`${(spot * 0.98).toFixed(0)}`}
            disabled={isExecuting}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        {/* Cap */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Cap Rate ({symbol})</label>
          <input
            type="number"
            value={capInput}
            onChange={(e) => setCapInput(e.target.value)}
            placeholder={`${(spot * 1.02).toFixed(0)}`}
            disabled={isExecuting}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Balance info */}
      {freeBalance !== undefined && (
        <p className="text-xs text-gray-400 mb-3">
          Vault balance: {formatUSDC(freeBalance)} USDC
          {notionalNum > 0 && (
            <span className="ml-2">(requires {totalRequired.toFixed(2)} USDC for 2 positions)</span>
          )}
        </p>
      )}

      {/* Payoff Diagram */}
      {floor > 0 && cap > floor && spot > 0 && (
        <div className="mb-4 border border-gray-100 rounded-lg p-3 bg-gray-50">
          <PayoffDiagram
            floor={floor}
            cap={cap}
            notional={notionalNum || 1000}
            currentSpot={spot}
            symbol={symbol}
          />
        </div>
      )}

      {/* Max Profit / Loss */}
      {payoff && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-emerald-50 rounded-lg p-3 text-center">
            <div className="text-xs text-emerald-600 mb-1">Max Profit</div>
            <div className="font-semibold text-emerald-700">
              +${payoff.maxProfit.toFixed(2)}
            </div>
          </div>
          <div className="bg-red-50 rounded-lg p-3 text-center">
            <div className="text-xs text-red-600 mb-1">Max Loss</div>
            <div className="font-semibold text-red-700">
              ${payoff.maxLoss.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {insufficientBalance && (
        <p className="text-xs text-red-500 mb-3">
          Insufficient vault balance. Need {totalRequired.toFixed(2)} USDC for 2 positions.
        </p>
      )}

      {/* Execution status */}
      {isExecuting && (
        <div className="mb-3 p-3 bg-blue-50 rounded-lg">
          <div className="flex items-center gap-2 text-sm text-blue-700">
            <span className="inline-block w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
            {step === "long" && "Step 1/2: Creating Long @ Floor rate..."}
            {step === "short" && "Step 2/2: Creating Short @ Cap rate..."}
          </div>
        </div>
      )}

      {step === "done" ? (
        <button
          onClick={handleReset}
          className="w-full px-4 py-3 rounded-lg font-medium text-sm bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
        >
          Range Forward Created! Build Another
        </button>
      ) : (
        <TxButton
          onClick={handleExecute}
          isPending={longOffer.isPending || shortOffer.isPending}
          isConfirming={longOffer.isConfirming || shortOffer.isConfirming}
          isConfirmed={false}
          label="Execute Range Forward"
          disabled={
            !notional ||
            notionalNum <= 0 ||
            floor <= 0 ||
            cap <= floor ||
            insufficientBalance ||
            isExecuting
          }
        />
      )}

      {error && (
        <p className="text-xs text-red-500 mt-2">{error.message}</p>
      )}
    </div>
  );
}

export type { RangeForwardBuilderProps };
