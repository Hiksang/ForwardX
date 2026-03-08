import { NextResponse } from "next/server";

export const revalidate = 300; // 5 minutes

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol") || "KRW";
  const days = Math.min(Number(searchParams.get("days") || "90"), 365);

  try {
    // Stock price history from Yahoo Finance
    if (symbol === "SAMSUNG") {
      return await fetchStockHistory("005930.KS", "SAMSUNG", "KRW", days);
    }
    if (symbol === "GOOGLE") {
      return await fetchStockHistory("GOOGL", "GOOGLE", null, days);
    }

    // FX history from Frankfurter
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const start = startDate.toISOString().split("T")[0];
    const end = endDate.toISOString().split("T")[0];

    const res = await fetch(
      `https://api.frankfurter.dev/v1/${start}..${end}?base=USD&symbols=${symbol}`,
      { next: { revalidate: 300 } }
    );
    const data = await res.json();

    const rates = data.rates || {};
    const points = Object.entries(rates).map(([date, rateObj]) => ({
      time: date,
      value: (rateObj as Record<string, number>)[symbol],
    }));

    return NextResponse.json({ symbol, points });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch FX history" },
      { status: 500 }
    );
  }
}

async function fetchStockHistory(ticker: string, symbolName: string, currency: string | null, days: number) {
  try {
    const range = days <= 30 ? "1mo" : days <= 90 ? "3mo" : days <= 180 ? "6mo" : "1y";

    const fetches: Promise<Response>[] = [
      fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=${range}`,
        { next: { revalidate: 300 } }
      ),
    ];

    // If stock is priced in foreign currency, also fetch FX rate
    if (currency) {
      fetches.push(
        fetch(
          `https://api.frankfurter.dev/v1/latest?base=USD&symbols=${currency}`,
          { next: { revalidate: 300 } }
        )
      );
    }

    const responses = await Promise.all(fetches);
    const stockData = await responses[0].json();

    let fxRate = 1; // USD-denominated stocks don't need conversion
    if (currency && responses[1]) {
      const fxData = await responses[1].json();
      fxRate = fxData.rates?.[currency] || 1;
    }

    const result = stockData.chart?.result?.[0];
    if (!result) {
      return NextResponse.json({ symbol: symbolName, points: [] });
    }

    const timestamps = result.timestamp || [];
    const closes = result.indicators?.quote?.[0]?.close || [];

    const points = timestamps
      .map((ts: number, i: number) => {
        const price = closes[i];
        if (price == null) return null;
        const date = new Date(ts * 1000).toISOString().split("T")[0];
        return { time: date, value: Math.round((price / fxRate) * 100) / 100 };
      })
      .filter(Boolean);

    return NextResponse.json({ symbol: symbolName, points });
  } catch {
    return NextResponse.json({ symbol: symbolName, points: [] });
  }
}
