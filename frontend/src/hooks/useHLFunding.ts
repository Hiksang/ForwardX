"use client";

import { useQuery } from "@tanstack/react-query";

export interface HLFundingData {
  ticker: string;
  fundingHourly: number;
  fundingAnnualized: number;
  markPrice: number;
  oraclePrice: number;
  openInterest: number;
  volume24h: number;
  maxLeverage: number;
}

interface HLFundingResponse {
  funding: Record<string, HLFundingData>;
  timestamp: number;
}

export function useHLFunding() {
  return useQuery<HLFundingResponse>({
    queryKey: ["hl-funding"],
    queryFn: async () => {
      const res = await fetch("/api/hl-funding");
      if (!res.ok) throw new Error("Failed to fetch HL funding");
      return res.json();
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}
