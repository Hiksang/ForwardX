"use client";

import { useQuery } from "@tanstack/react-query";
import type { FXRates } from "@/types";

export function useFXRates() {
  return useQuery<FXRates>({
    queryKey: ["fxRates"],
    queryFn: async () => {
      const res = await fetch("/api/fx-rates");
      if (!res.ok) throw new Error("Failed to fetch FX rates");
      return res.json();
    },
    refetchInterval: 5_000,
    staleTime: 3_000,
  });
}
