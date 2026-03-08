"use client";

import { useQuery } from "@tanstack/react-query";

export interface InterestRates {
  sofr: number;
  krwCall: number;
  jpyTona: number;
  eurEstr: number;
}

export function useInterestRates() {
  return useQuery<InterestRates>({
    queryKey: ["interestRates"],
    queryFn: async () => {
      const res = await fetch("/api/rates");
      if (!res.ok) throw new Error("Failed to fetch interest rates");
      return res.json();
    },
    refetchInterval: 3600_000, // 1 hour
    staleTime: 1800_000, // 30 min
  });
}

/**
 * Implied forward rate using covered interest rate parity:
 * Forward = Spot × (1 + r_domestic × T) / (1 + r_foreign × T)
 *
 * For USD/KRW: domestic = KRW call rate, foreign = SOFR (USD)
 * For USD/JPY: domestic = JPY TONA, foreign = SOFR (USD)
 */
export function calcImpliedForward(
  spot: number,
  rDomestic: number,
  rForeign: number,
  daysToMaturity: number
): number {
  const T = daysToMaturity / 360;
  return spot * (1 + (rDomestic / 100) * T) / (1 + (rForeign / 100) * T);
}
