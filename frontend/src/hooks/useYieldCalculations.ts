"use client";

import { useMemo } from "react";
import { useInterestRates, calcImpliedForward } from "./useInterestRates";
import { useFXRates } from "./useFXRates";
import { useAllPositions } from "./useForward";
import { calculateUnrealizedPnL } from "@/lib/format";
import { MARKETS, type MarketKey } from "@/lib/constants";
import type { PositionWithId } from "@/types";
import { getPositionStatus } from "@/types";
import { formatUnits } from "viem";

// --- Pure calculation functions ---

export function calcCarryYield(
  rDomestic: number,
  rForeign: number,
  daysToMaturity: number
) {
  const T = daysToMaturity / 360;
  // Long forward profits when rForeign > rDomestic (forward < spot)
  const annualizedYield = rForeign - rDomestic; // percentage points
  const absoluteReturn = annualizedYield * T;
  return { annualizedYield, absoluteReturn };
}

export function calcRangeForwardPayoff(
  notional: number,
  floor: number,
  cap: number,
  settlementRate: number
) {
  // Long @ floor: PnL = notional * (settlement - floor) / settlement
  // Short @ cap:  PnL = -notional * (settlement - cap) / settlement
  // Combined:
  let pnl = 0;
  if (settlementRate <= 0) return { pnl: 0, maxProfit: 0, maxLoss: 0 };

  const longPnL = (notional * (settlementRate - floor)) / settlementRate;
  const shortPnL = -(notional * (settlementRate - cap)) / settlementRate;
  pnl = longPnL + shortPnL;

  // Max profit: settlement → ∞, long PnL → notional, short PnL → notional*(cap/∞-1) → -notional
  // Actually approximate with extreme rates
  const highRate = cap * 3;
  const lowRate = floor * 0.3;
  const maxProfit =
    (notional * (highRate - floor)) / highRate +
    -(notional * (highRate - cap)) / highRate;
  const maxLoss =
    (notional * (lowRate - floor)) / lowRate +
    -(notional * (lowRate - cap)) / lowRate;

  return { pnl, maxProfit, maxLoss };
}

const TENORS = [
  { label: "1M", days: 30 },
  { label: "2M", days: 60 },
  { label: "3M", days: 90 },
  { label: "6M", days: 180 },
  { label: "12M", days: 360 },
] as const;

export function buildForwardCurve(
  spot: number,
  rDomestic: number,
  rForeign: number
) {
  return TENORS.map(({ label, days }) => ({
    tenor: label,
    days,
    rate: calcImpliedForward(spot, rDomestic, rForeign, days),
  }));
}

export interface PositionYield {
  tokenId: bigint;
  market: MarketKey;
  isLong: boolean;
  notional: number;
  forwardRate: number;
  currentRate: number;
  unrealizedPnL: number;
  daysToMaturity: number;
  carryYield: number;
  status: string;
}

function getMarketKey(marketId: `0x${string}`): MarketKey | null {
  if (marketId === MARKETS["USD/KRW"].id) return "USD/KRW";
  if (marketId === MARKETS["USD/JPY"].id) return "USD/JPY";
  if (marketId === MARKETS["EUR/USD"].id) return "EUR/USD";
  return null;
}

// --- Hook ---

export function useYieldCalculations() {
  const { data: rates } = useInterestRates();
  const { data: fxRates } = useFXRates();
  const { positions, myPositions } = useAllPositions();

  // Carry data for each market
  const carryData = useMemo(() => {
    if (!rates || !fxRates) return null;

    const usdKrw = {
      market: "USD/KRW" as MarketKey,
      spot: fxRates.rates.KRW,
      rDomestic: rates.krwCall,
      rForeign: rates.sofr,
      domesticLabel: "KRW Call",
      foreignLabel: "SOFR",
    };

    const usdJpy = {
      market: "USD/JPY" as MarketKey,
      spot: fxRates.rates.JPY,
      rDomestic: rates.jpyTona,
      rForeign: rates.sofr,
      domesticLabel: "JPY TONA",
      foreignLabel: "SOFR",
    };

    const eurUsd = {
      market: "EUR/USD" as MarketKey,
      spot: fxRates.rates.EUR,
      rDomestic: rates.eurEstr,
      rForeign: rates.sofr,
      domesticLabel: "EUR €STR",
      foreignLabel: "SOFR",
    };

    return [usdKrw, usdJpy, eurUsd].map((m) => {
      const carry = calcCarryYield(m.rDomestic, m.rForeign, 90);
      const impliedForward90d = calcImpliedForward(
        m.spot,
        m.rDomestic,
        m.rForeign,
        90
      );
      return {
        ...m,
        annualizedYield: carry.annualizedYield,
        absoluteReturn90d: carry.absoluteReturn,
        impliedForward90d,
      };
    });
  }, [rates, fxRates]);

  // Forward curve for each market
  const forwardCurves = useMemo(() => {
    if (!rates || !fxRates) return null;

    return {
      "USD/KRW": buildForwardCurve(
        fxRates.rates.KRW,
        rates.krwCall,
        rates.sofr
      ),
      "USD/JPY": buildForwardCurve(
        fxRates.rates.JPY,
        rates.jpyTona,
        rates.sofr
      ),
      "EUR/USD": buildForwardCurve(
        fxRates.rates.EUR,
        rates.eurEstr,
        rates.sofr
      ),
      "SAMSUNG/USD": [],
      "GOOGLE/USD": [],
    };
  }, [rates, fxRates]);

  // Portfolio yield from user's active/matured positions
  const portfolioYield = useMemo(() => {
    if (!fxRates || !rates || !myPositions.length) {
      return {
        totalNotional: 0,
        unrealizedPnL: 0,
        annualizedYield: 0,
        positions: [] as PositionYield[],
      };
    }

    const now = Math.floor(Date.now() / 1000);
    const posYields: PositionYield[] = [];
    let totalNotional = 0;
    let totalPnL = 0;

    for (const pos of myPositions) {
      const status = getPositionStatus(pos);
      if (status === "pending" || status === "settled") continue;

      const mk = getMarketKey(pos.marketId);
      if (!mk) continue;

      const currentRate =
        mk === "USD/KRW" ? fxRates.rates.KRW : mk === "USD/JPY" ? fxRates.rates.JPY : fxRates.rates.EUR;
      const notionalNum = Number(formatUnits(pos.notional, 6));
      const fwdRateNum = Number(formatUnits(pos.forwardRate, 18));
      const unrealizedPnL = calculateUnrealizedPnL(
        pos.notional,
        pos.forwardRate,
        currentRate,
        pos.isLong
      );

      const remainingSec = Number(pos.maturityTime) - now;
      const daysToMaturity = Math.max(remainingSec / 86400, 0);

      // Carry yield: interest rate differential
      const rDom =
        mk === "USD/KRW" ? rates.krwCall : mk === "USD/JPY" ? rates.jpyTona : rates.eurEstr;
      const rFor = rates.sofr;
      const carryInfo = calcCarryYield(rDom, rFor, daysToMaturity);

      posYields.push({
        tokenId: pos.tokenId,
        market: mk,
        isLong: pos.isLong,
        notional: notionalNum,
        forwardRate: fwdRateNum,
        currentRate,
        unrealizedPnL,
        daysToMaturity,
        carryYield: carryInfo.annualizedYield,
        status,
      });

      totalNotional += notionalNum;
      totalPnL += unrealizedPnL;
    }

    // Annualized yield as % of total notional
    const annualizedYield =
      totalNotional > 0 ? (totalPnL / totalNotional) * 100 * (360 / 90) : 0;

    return {
      totalNotional,
      unrealizedPnL: totalPnL,
      annualizedYield,
      positions: posYields,
    };
  }, [myPositions, fxRates, rates]);

  return {
    carryData,
    forwardCurves,
    portfolioYield,
    rates,
    fxRates,
  };
}
