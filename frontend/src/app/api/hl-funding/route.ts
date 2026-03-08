import { NextResponse } from "next/server";

export const revalidate = 30;

interface AssetCtx {
  funding: string;
  premium: string;
  markPx: string;
  oraclePx: string;
  openInterest: string;
  dayNtlVlm: string;
  prevDayPx: string;
}

interface HLMeta {
  universe: { name: string; szDecimals: number; maxLeverage: number }[];
}

// Maps our market keys to Hyperliquid xyz DEX tickers (API returns "xyz:TICKER" names)
const HL_TICKERS: Record<string, string> = {
  "SAMSUNG/USD": "xyz:SMSN",
  "GOOGLE/USD": "xyz:GOOGL",
  "EUR/USD": "xyz:EUR",
  "USD/JPY": "xyz:JPY",
};

export async function GET() {
  try {
    const res = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "metaAndAssetCtxs", dex: "xyz" }),
      next: { revalidate: 30 },
    });

    if (!res.ok) throw new Error(`HL API ${res.status}`);

    const [meta, assetCtxs] = (await res.json()) as [HLMeta, AssetCtx[]];

    // Build a name → index map
    const nameMap = new Map<string, number>();
    meta.universe.forEach((asset, i) => {
      nameMap.set(asset.name, i);
    });

    // Extract funding for our markets
    const result: Record<
      string,
      {
        ticker: string;
        fundingHourly: number;
        fundingAnnualized: number;
        markPrice: number;
        oraclePrice: number;
        openInterest: number;
        volume24h: number;
        maxLeverage: number;
      }
    > = {};

    for (const [market, ticker] of Object.entries(HL_TICKERS)) {
      const idx = nameMap.get(ticker);
      if (idx === undefined || !assetCtxs[idx]) continue;

      const ctx = assetCtxs[idx];
      const fundingHourly = parseFloat(ctx.funding);
      const fundingAnnualized = fundingHourly * 8760 * 100; // to percentage

      result[market] = {
        ticker,
        fundingHourly,
        fundingAnnualized,
        markPrice: parseFloat(ctx.markPx),
        oraclePrice: parseFloat(ctx.oraclePx),
        openInterest: parseFloat(ctx.openInterest),
        volume24h: parseFloat(ctx.dayNtlVlm),
        maxLeverage: meta.universe[idx].maxLeverage,
      };
    }

    return NextResponse.json({ funding: result, timestamp: Date.now() });
  } catch (e) {
    return NextResponse.json(
      { error: "Failed to fetch Hyperliquid funding", detail: String(e) },
      { status: 500 }
    );
  }
}
