"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { formatUnits } from "viem";
import { useAccount } from "wagmi";
import { useAMM, type PoolMarket } from "@/hooks/useAMM";
import { FXChart } from "@/components/pool/FXChart";
import { ActionPanel } from "@/components/pool/ActionPanel";
import { ConnectButton } from "@/components/shared/ConnectButton";
import { formatUSDC } from "@/lib/format";

type Market = PoolMarket;

const MARKETS: Record<Market, { label: string; pair: string; forwardRate: number; flag: string; logo?: string; chartSymbol: "KRW" | "JPY" | "EUR" | "SAMSUNG" | "GOOGLE" }> = {
  KRW: { label: "USD/KRW", pair: "Korean Won", forwardRate: 1400, flag: "\u{1F1F0}\u{1F1F7}", chartSymbol: "KRW" },
  JPY: { label: "USD/JPY", pair: "Japanese Yen", forwardRate: 150, flag: "\u{1F1EF}\u{1F1F5}", chartSymbol: "JPY" },
  EUR: { label: "EUR/USD", pair: "Euro", forwardRate: 1.08, flag: "\u{1F1EA}\u{1F1FA}", chartSymbol: "EUR" },
  SAMSUNG: { label: "SAMSUNG/USD", pair: "Samsung Electronics", forwardRate: 127, flag: "\u{1F4F1}", logo: "/logo-samsung.svg", chartSymbol: "SAMSUNG" },
  GOOGLE: { label: "GOOGLE/USD", pair: "Alphabet Inc.", forwardRate: 175, flag: "\u{1F50D}", logo: "/logo-google.svg", chartSymbol: "GOOGLE" },
};

function formatWad(val: bigint): string {
  return Number(formatUnits(val, 18)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

function formatPercent(val: bigint): string {
  return (Number(formatUnits(val, 18)) * 100).toFixed(2) + "%";
}

function calcImpliedRate(
  reserveX: bigint,
  reserveY: bigint,
  t: bigint,
  forwardRate: number
): {
  impliedRate: number;
  fTokenPrice: number;
  sfTokenPrice: number;
  premium: number;
} | null {
  if (reserveX === 0n || reserveY === 0n || t === 0n) return null;

  const x = Number(formatUnits(reserveX, 18));
  const y = Number(formatUnits(reserveY, 18));
  const tVal = Number(formatUnits(t, 18));

  if (x <= 0 || y <= 0 || tVal <= 0) return null;

  const P = Math.pow(y / x, tVal);
  const impliedRate = forwardRate * (2 * P) / (1 + P);
  const fTokenPrice = impliedRate / forwardRate;
  const sfTokenPrice = 2 - fTokenPrice;
  const premium = ((impliedRate - forwardRate) / forwardRate) * 100;

  return { impliedRate, fTokenPrice, sfTokenPrice, premium };
}

function MarketIcon({ market }: { market: { flag: string; logo?: string; label: string } }) {
  if (market.logo) {
    return <img src={market.logo} alt={market.label} className="w-5 h-5 rounded" />;
  }
  return <span className="text-base leading-none">{market.flag}</span>;
}

function MarketSelector({ market, onSelect }: { market: Market; onSelect: (m: Market) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const current = MARKETS[market];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-900 cursor-pointer hover:border-gray-300 transition-all hover:shadow-sm"
      >
        <MarketIcon market={current} />
        <span>{current.label}</span>
        <svg className={`w-4 h-4 text-gray-400 ml-1 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 w-52 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1 overflow-hidden animate-slide-down">
          {(Object.entries(MARKETS) as [Market, typeof current][]).map(([key, val]) => (
            <button
              key={key}
              onClick={() => { onSelect(key); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-gray-50 transition-colors ${
                key === market ? "bg-blue-50 text-blue-700 font-semibold" : "text-gray-700"
              }`}
            >
              <MarketIcon market={val} />
              <span>{val.label}</span>
              {key === market && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="ml-auto text-blue-500">
                  <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PoolPage() {
  const { isConnected } = useAccount();
  const searchParams = useSearchParams();
  const router = useRouter();

  const paramMarket = searchParams.get("market") as Market | null;
  const validMarkets: Market[] = ["KRW", "JPY", "EUR", "SAMSUNG", "GOOGLE"];
  const initialMarket = paramMarket && validMarkets.includes(paramMarket) ? paramMarket : "KRW";

  const [market, setMarketState] = useState<Market>(initialMarket);
  const setMarket = useCallback((m: Market) => {
    setMarketState(m);
    const params = new URLSearchParams(searchParams.toString());
    params.set("market", m);
    router.replace(`?${params.toString()}`, { scroll: false });
  }, [searchParams, router]);

  const amm = useAMM(market);

  const m = MARKETS[market];

  const maturityDate = amm.maturity
    ? new Date(Number(amm.maturity) * 1000).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  const daysToMaturity = amm.maturity
    ? Math.max(0, Math.ceil((Number(amm.maturity) - Date.now() / 1000) / 86400))
    : null;

  const implied =
    amm.reserves && amm.currentT
      ? calcImpliedRate(amm.reserves[0], amm.reserves[1], amm.currentT, m.forwardRate)
      : null;

  return (
    <div className="max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          {m.logo && (
            <img src={m.logo} alt={m.label} className="w-10 h-10 rounded-lg" />
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Tokenized Forward AMM</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Yield Space AMM for {m.logo ? "equity" : "FX"} forward tokens
            </p>
          </div>
        </div>

        <MarketSelector market={market} onSelect={setMarket} />
      </div>

      {/* Settlement Banner */}
      {amm.isSettled && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <span className="text-sm font-semibold text-emerald-800">Series Settled</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-emerald-600">f{market} Redemption Rate</p>
              <p className="text-lg font-mono font-bold text-gray-900">
                {amm.fTokenRedemptionRate !== undefined
                  ? Number(formatUnits(amm.fTokenRedemptionRate, 6)).toFixed(4)
                  : "—"}{" "}
                <span className="text-sm text-gray-400">USDC</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-600">sf{market} Redemption Rate</p>
              <p className="text-lg font-mono font-bold text-gray-900">
                {amm.sfTokenRedemptionRate !== undefined
                  ? Number(formatUnits(amm.sfTokenRedemptionRate, 6)).toFixed(4)
                  : "—"}{" "}
                <span className="text-sm text-gray-400">USDC</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Implied Rate Highlight */}
      {implied && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[10px] font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Pool Implied Rate</p>
              <p className="text-2xl font-mono font-bold text-gray-900 tracking-tight">
                {implied.impliedRate.toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {m.label}
                <span className={`ml-2 font-semibold ${implied.premium >= 0 ? "text-red-500" : "text-emerald-500"}`}>
                  {implied.premium >= 0 ? "+" : ""}{implied.premium.toFixed(2)}%
                </span>
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">Forward Rate (F&#8320;)</p>
              <p className="text-2xl font-mono font-bold text-gray-900 tracking-tight">
                {m.forwardRate.toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">Contract strike</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-emerald-500 mb-1.5 uppercase tracking-wider">f{market} Price</p>
              <p className="text-xl font-mono font-bold text-gray-900 tracking-tight">
                {implied.fTokenPrice.toFixed(4)} <span className="text-sm text-gray-400">USDC</span>
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Long — {implied.fTokenPrice > 1 ? <span className="text-emerald-500">In profit</span> : <span className="text-red-500">At loss</span>}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-violet-500 mb-1.5 uppercase tracking-wider">sf{market} Price</p>
              <p className="text-xl font-mono font-bold text-gray-900 tracking-tight">
                {implied.sfTokenPrice.toFixed(4)} <span className="text-sm text-gray-400">USDC</span>
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Short — {implied.sfTokenPrice > 1 ? <span className="text-emerald-500">In profit</span> : <span className="text-red-500">At loss</span>}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Pool Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        <StatCard label="Maturity" value={maturityDate} sub={amm.isSettled ? "Settled" : daysToMaturity !== null ? `${daysToMaturity}d left` : undefined} />
        <StatCard
          label="Forward Pool"
          value={amm.reserves ? `${formatWad(amm.reserves[0])} / ${formatWad(amm.reserves[1])}` : "—"}
          sub={`f${market} / sf${market}`}
        />
        <StatCard
          label="USDC Pool"
          value={amm.usdcPoolReserves ? `${formatWad(amm.usdcPoolReserves[0])} / ${formatUSDC(amm.usdcPoolReserves[1])}` : "—"}
          sub={`f${market} / USDC`}
        />
        <StatCard
          label="Curvature (t)"
          value={amm.currentT ? formatPercent(amm.currentT) : "—"}
          sub="Yield Space param"
        />
        <StatCard
          label="Pool Skew"
          value={amm.skew ? formatPercent(amm.skew) : "—"}
          sub={amm.skew && amm.skew > 50n * 10n ** 15n ? "Imbalanced" : "Balanced"}
        />
        <StatCard
          label="Total LP"
          value={amm.totalSupply ? formatWad(amm.totalSupply) : "0.00"}
          sub="LP tokens minted"
        />
      </div>

      {/* Main Layout: Chart Left, Actions Right */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Chart (3/5 width) */}
        <div className="lg:col-span-3 space-y-4">
          <FXChart symbol={m.chartSymbol} forwardRate={m.forwardRate} />

          {/* Pool Pricing Detail */}
          {implied && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <p className="text-[10px] font-semibold text-gray-400 mb-3 uppercase tracking-wider">Pool Pricing</p>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-[10px] text-gray-400 mb-1">Marginal Price</p>
                  <p className="text-sm font-mono font-semibold text-gray-900">
                    {(implied.fTokenPrice / implied.sfTokenPrice).toFixed(4)}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">f{market}/sf{market}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 mb-1">Implied Basis</p>
                  <p className={`text-sm font-mono font-semibold ${implied.premium >= 0 ? "text-red-500" : "text-emerald-500"}`}>
                    {implied.premium >= 0 ? "+" : ""}{(implied.impliedRate - m.forwardRate).toFixed(2)}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">S_implied - F&#8320;</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 mb-1">Annualized Basis</p>
                  <p className={`text-sm font-mono font-semibold ${implied.premium >= 0 ? "text-red-500" : "text-emerald-500"}`}>
                    {daysToMaturity && daysToMaturity > 0
                      ? `${(implied.premium * 365 / daysToMaturity).toFixed(2)}%`
                      : "—"
                    }
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">APR</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Action Panel (2/5 width) */}
        <div className="lg:col-span-2">
          {isConnected ? (
            <ActionPanel amm={amm} market={market} />
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-400">
                  <rect x="2" y="6" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
              </div>
              <p className="text-sm text-gray-500 mb-4">Connect wallet to trade</p>
              <ConnectButton />
            </div>
          )}

          {/* Token Balances Card */}
          {isConnected && (
            <div className="mt-4 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <p className="text-[10px] font-semibold text-gray-400 mb-3 uppercase tracking-wider">Your Balances</p>
              <div className="space-y-2.5">
                <BalanceRow label="mUSDC" value={amm.usdcBalance} decimals={6} color="text-gray-900" />
                <BalanceRow label={`f${market}`} sub="Long" value={amm.fTokenBalance} decimals={18} color="text-emerald-600" />
                <BalanceRow label={`sf${market}`} sub="Short" value={amm.sfTokenBalance} decimals={18} color="text-violet-600" />
                <BalanceRow label="LP Token" value={amm.lpBalance} decimals={18} color="text-blue-600" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Stat Card ───

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 hover:shadow-md transition-shadow duration-200">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{label}</p>
      <p className="text-sm font-mono font-bold text-gray-900 mt-1 truncate">{value}</p>
      {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

// ─── Balance Row ───

function BalanceRow({
  label,
  sub,
  value,
  decimals,
  color,
}: {
  label: string;
  sub?: string;
  value: bigint | undefined;
  decimals: number;
  color: string;
}) {
  const display =
    value !== undefined
      ? decimals === 6
        ? Number(formatUnits(value, 6)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : formatWad(value)
      : "—";

  return (
    <div className="flex items-center justify-between py-0.5">
      <div className="flex items-center gap-2">
        <span className={`text-sm font-medium ${color}`}>{label}</span>
        {sub && <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{sub}</span>}
      </div>
      <span className="text-sm font-mono text-gray-900">{display}</span>
    </div>
  );
}
