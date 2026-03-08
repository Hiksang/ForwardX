import { NextResponse } from "next/server";

export const revalidate = 5;

export async function GET() {
  try {
    // Fetch FX rates and stock prices in parallel
    const [fxRes, samsungRes, googleRes] = await Promise.all([
      fetch(
        "https://api.frankfurter.dev/v1/latest?base=USD&symbols=KRW,JPY,EUR",
        { next: { revalidate: 5 } }
      ),
      fetch(
        "https://query1.finance.yahoo.com/v8/finance/chart/005930.KS?interval=1d&range=1d",
        { headers: { "User-Agent": "ForwardX/1.0" }, next: { revalidate: 30 } }
      ),
      fetch(
        "https://query1.finance.yahoo.com/v8/finance/chart/GOOGL?interval=1d&range=1d",
        { headers: { "User-Agent": "ForwardX/1.0" }, next: { revalidate: 30 } }
      ),
    ]);

    const fxData = await fxRes.json();

    // Parse Samsung price (KRW) → convert to USD
    let samsungUsd = 0;
    try {
      const stockData = await samsungRes.json();
      const priceKrw = stockData.chart?.result?.[0]?.meta?.regularMarketPrice ?? 0;
      if (priceKrw > 0 && fxData.rates?.KRW > 0) {
        samsungUsd = priceKrw / fxData.rates.KRW;
      }
    } catch {
      // Stock API failure is non-fatal
    }

    // Parse Google price (already USD)
    let googleUsd = 0;
    try {
      const stockData = await googleRes.json();
      googleUsd = stockData.chart?.result?.[0]?.meta?.regularMarketPrice ?? 0;
    } catch {
      // Stock API failure is non-fatal
    }

    return NextResponse.json({
      ...fxData,
      rates: {
        ...fxData.rates,
        SAMSUNG: Math.round(samsungUsd * 100) / 100,
        GOOGLE: Math.round(googleUsd * 100) / 100,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch rates" },
      { status: 500 }
    );
  }
}
