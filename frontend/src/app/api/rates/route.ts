import { NextResponse } from "next/server";

export const revalidate = 3600; // 1 hour — rates change once per day

// Format date as YYYYMMDD for BOK API
function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

async function fetchSOFR(): Promise<number | null> {
  try {
    const res = await fetch(
      "https://markets.newyorkfed.org/api/rates/secured/sofr/last/1.json",
      { next: { revalidate: 3600 } }
    );
    const data = await res.json();
    return data?.refRates?.[0]?.percentRate ?? null;
  } catch {
    return null;
  }
}

async function fetchKRWCallRate(): Promise<number | null> {
  const apiKey = process.env.BOK_API_KEY;
  if (!apiKey) return null;

  try {
    // Try today first
    const today = formatDate(new Date());
    const url = `https://ecos.bok.or.kr/api/StatisticSearch/${apiKey}/json/kr/1/1/817Y002/D/${today}/${today}/010101000`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    const data = await res.json();

    const value = data?.StatisticSearch?.row?.[0]?.DATA_VALUE;
    if (value && !isNaN(Number(value))) return Number(value);

    // Fallback: query last 7 days (weekends/holidays)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const fallbackUrl = `https://ecos.bok.or.kr/api/StatisticSearch/${apiKey}/json/kr/1/5/817Y002/D/${formatDate(weekAgo)}/${today}/010101000`;
    const fallbackRes = await fetch(fallbackUrl, { next: { revalidate: 3600 } });
    const fallbackData = await fallbackRes.json();

    const rows = fallbackData?.StatisticSearch?.row;
    if (rows && rows.length > 0) {
      const lastValue = rows[rows.length - 1]?.DATA_VALUE;
      if (lastValue && !isNaN(Number(lastValue))) return Number(lastValue);
    }

    return null;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const [sofr, krwCall] = await Promise.all([fetchSOFR(), fetchKRWCallRate()]);

    return NextResponse.json({
      sofr: sofr ?? 4.3, // fallback
      krwCall: krwCall ?? 2.75, // fallback
      jpyTona: 0.5, // hardcoded — BOJ base rate, TODO: BOJ API
      eurEstr: 2.65, // hardcoded — ECB €STR, TODO: ECB API
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch interest rates" },
      { status: 500 }
    );
  }
}
