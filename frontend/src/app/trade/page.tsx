"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { parseUnits, formatUnits } from "viem";
import { useAccount } from "wagmi";
import { useCreateOffer, useAcceptOffer, useCancelOffer, useAllPositions } from "@/hooks/useForward";
import { useVault } from "@/hooks/useVault";
import { useFXRates } from "@/hooks/useFXRates";
import { useInterestRates, calcImpliedForward } from "@/hooks/useInterestRates";
import { formatUSDC, formatRate, formatCountdown, shortenAddress, calculateUnrealizedPnL, formatPnL } from "@/lib/format";
import { MARKETS, USDC_DECIMALS, MIN_MATURITY_SECONDS, type MarketKey } from "@/lib/constants";
import { TxButton } from "@/components/shared/TxButton";
import { ConnectButton } from "@/components/shared/ConnectButton";
import { TableRowSkeleton } from "@/components/shared/Skeleton";
import { useToast } from "@/components/shared/Toast";
import type { PositionWithId } from "@/types";

// ─── Market Icon ─────────────────────────────────────────────────────────────

function MarketIcon({ marketKey, size = 16 }: { marketKey: MarketKey; size?: number }) {
  const m = MARKETS[marketKey];
  if ("logo" in m && m.logo) {
    return <img src={m.logo} alt={m.label} width={size} height={size} className="rounded inline-block align-middle" />;
  }
  return <span className="inline-block align-middle">{m.icon}</span>;
}

// ─── Trade Market Selector ───────────────────────────────────────────────────

function TradeMarketSelector({
  market,
  onSelect,
}: {
  market: MarketKey;
  onSelect: (m: MarketKey) => void;
}) {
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
    <div className="relative mb-4" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2.5 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 cursor-pointer hover:border-gray-300 transition-all text-left"
      >
        <MarketIcon marketKey={market} size={18} />
        <span className="flex-1">{current.label}</span>
        <svg className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1 overflow-hidden animate-slide-down">
          {(Object.keys(MARKETS) as MarketKey[]).map((key) => {
            const m = MARKETS[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => { onSelect(key); setOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-gray-50 transition-colors text-left ${
                  key === market ? "bg-blue-50 text-blue-700 font-semibold" : "text-gray-700"
                }`}
              >
                <MarketIcon marketKey={key} size={18} />
                <span>{m.label}</span>
                {key === market && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="ml-auto text-blue-500">
                    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Sorting ─────────────────────────────────────────────────────────────────

type SortKey = "rate" | "notional" | "maturity";
type SortDir = "asc" | "desc";

function sortOffers(offers: PositionWithId[], key: SortKey, dir: SortDir) {
  return [...offers].sort((a, b) => {
    let cmp = 0;
    if (key === "rate") cmp = Number(a.forwardRate - b.forwardRate);
    else if (key === "notional") cmp = Number(a.notional - b.notional);
    else if (key === "maturity") cmp = Number(a.maturityTime - b.maturityTime);
    return dir === "asc" ? cmp : -cmp;
  });
}

// ─── Premium calculation ─────────────────────────────────────────────────────

function calcPremium(forwardRate: bigint, currentRate: number): number {
  if (currentRate <= 0) return 0;
  const fwd = Number(formatUnits(forwardRate, 18));
  return ((fwd - currentRate) / currentRate) * 100;
}

// ─── Market filter helper ────────────────────────────────────────────────────

function getOfferMarketKey(marketId: `0x${string}`): MarketKey | null {
  for (const [key, val] of Object.entries(MARKETS)) {
    if (val.id === marketId) return key as MarketKey;
  }
  return null;
}

// ─── Accept Confirmation Modal ───────────────────────────────────────────────

function AcceptModal({
  offer,
  currentRate,
  impliedForward,
  freeBalance,
  marketSymbol,
  onConfirm,
  onCancel,
  isPending,
  isConfirming,
}: {
  offer: PositionWithId;
  currentRate: number;
  impliedForward: number | null;
  freeBalance: bigint | undefined;
  marketSymbol: string;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
  isConfirming: boolean;
}) {
  const premium = calcPremium(offer.forwardRate, currentRate);
  const takerSide = offer.creatorIsLong ? "Short" : "Long";
  const insufficientBalance = freeBalance !== undefined && freeBalance < offer.notional;

  const fwdNum = Number(formatUnits(offer.forwardRate, 18));
  const impliedPremium = impliedForward && impliedForward > 0
    ? ((fwdNum - impliedForward) / impliedForward) * 100
    : null;

  const [maturitySeconds, setMaturitySeconds] = useState(
    Number(offer.maturityTime) - Math.floor(Date.now() / 1000)
  );
  useEffect(() => {
    const timer = setInterval(() => {
      setMaturitySeconds(Number(offer.maturityTime) - Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [offer.maturityTime]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-gray-100 rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl animate-scale-fade-in">
        <h3 className="text-lg font-semibold mb-4">Confirm Accept Offer</h3>

        <div className="space-y-3 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Position ID</span>
            <span className="font-mono text-gray-500">
              #{offer.tokenId.toString()}↔{offer.pairedTokenId.toString()}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Your Side</span>
            <span className={`font-medium ${takerSide === "Long" ? "text-emerald-700" : "text-red-700"}`}>
              {takerSide}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Notional</span>
            <span className="font-mono text-gray-900">{formatUSDC(offer.notional)} USDC</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Forward Rate</span>
            <div className="text-right">
              <span className="font-mono text-gray-900">{formatRate(offer.forwardRate)}</span>
              {impliedForward && (
                <p className="text-xs text-gray-400 mt-0.5">
                  Fair value: {marketSymbol}{impliedForward.toFixed(2)}
                  {impliedPremium !== null && (
                    <span className={`ml-1 ${impliedPremium >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                      ({impliedPremium >= 0 ? "+" : ""}{impliedPremium.toFixed(2)}%)
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">vs Spot Rate</span>
            <span className={`font-mono font-medium ${premium >= 0 ? "text-emerald-700" : "text-red-700"}`}>
              {premium >= 0 ? "+" : ""}{premium.toFixed(2)}%
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Maturity</span>
            <span className="font-mono text-gray-900">{formatCountdown(Math.max(0, maturitySeconds))}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Counterparty</span>
            {(() => {
              const creatorAddr = offer.owner !== "0x0000000000000000000000000000000000000000" ? offer.owner : offer.pairedOwner;
              return (
                <a
                  href={`https://sepolia.basescan.org/address/${creatorAddr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-blue-600 text-xs hover:underline"
                >
                  {shortenAddress(creatorAddr)}
                </a>
              );
            })()}
          </div>
        </div>

        <div className={`rounded-lg p-3 mb-6 text-xs ${insufficientBalance ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-600"}`}>
          {insufficientBalance ? (
            <>
              Insufficient balance. You need <span className="font-mono font-medium">{formatUSDC(offer.notional)} USDC</span> but have{" "}
              <span className="font-mono font-medium">{freeBalance !== undefined ? formatUSDC(freeBalance) : "0.00"} USDC</span>.
              Deposit more USDC first.
            </>
          ) : (
            <>
              Accepting will lock <span className="text-gray-900 font-mono">{formatUSDC(offer.notional)} USDC</span> from your free balance as collateral.
            </>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isPending || isConfirming || insufficientBalance}
            className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-wait"
          >
            {isPending ? "Confirm in wallet..." : isConfirming ? "Confirming..." : insufficientBalance ? "Insufficient Balance" : "Accept Offer"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Success Receipt Modal ───────────────────────────────────────────────────

interface ReceiptData {
  type: "create" | "accept";
  side: string;
  market: string;
  notional: string;
  forwardRate: string;
  maturity: string;
  txHash?: string;
}

function SuccessModal({ data, onClose }: { data: ReceiptData; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-gray-100 rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl animate-scale-fade-in">
        <div className="flex flex-col items-center mb-5">
          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900">
            {data.type === "create" ? "Offer Created!" : "Offer Accepted!"}
          </h3>
          <p className="text-sm text-gray-500 mt-0.5">
            {data.type === "create" ? "Your offer is now live." : "Position is now active."}
          </p>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 space-y-2.5 mb-5">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Side</span>
            <span className={`font-medium ${data.side === "Long" ? "text-emerald-700" : "text-red-700"}`}>{data.side}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Market</span>
            <span className="text-gray-900">{data.market}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Notional</span>
            <span className="font-mono text-gray-900">{data.notional} USDC</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Forward Rate</span>
            <span className="font-mono text-gray-900">{data.forwardRate}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Maturity</span>
            <span className="text-gray-900">{data.maturity}</span>
          </div>
          {data.txHash && (
            <div className="flex justify-between text-sm pt-1 border-t border-gray-200">
              <span className="text-gray-500">Tx</span>
              <a
                href={`https://sepolia.basescan.org/tx/${data.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-600 text-xs hover:underline"
              >
                {data.txHash.slice(0, 10)}...{data.txHash.slice(-6)}
              </a>
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}

// ─── PnL Simulator ───────────────────────────────────────────────────────────

function PnLSimulator({
  notional,
  forwardRate,
  isLong,
  currentRate,
}: {
  notional: string;
  forwardRate: string;
  isLong: boolean;
  currentRate: number | undefined;
}) {
  if (!notional || !forwardRate || !currentRate || Number(notional) <= 0) return null;

  const notionalNum = Number(notional);
  const fwdRate = Number(forwardRate);
  if (fwdRate <= 0) return null;

  // Scenarios: -2%, -1%, spot, +1%, +2%
  const scenarios = [
    { label: "-2%", rate: currentRate * 0.98 },
    { label: "-1%", rate: currentRate * 0.99 },
    { label: "Spot", rate: currentRate },
    { label: "+1%", rate: currentRate * 1.01 },
    { label: "+2%", rate: currentRate * 1.02 },
  ];

  return (
    <div className="bg-gray-100 rounded-lg p-3 mb-4">
      <p className="text-xs text-gray-500 mb-2">PnL Scenarios at Settlement</p>
      <div className="grid grid-cols-5 gap-1 text-center">
        {scenarios.map((s) => {
          const pnl = (notionalNum * (s.rate - fwdRate)) / s.rate;
          const displayPnl = isLong ? pnl : -pnl;
          return (
            <div key={s.label}>
              <p className="text-[10px] text-gray-500">{s.label}</p>
              <p className="text-[10px] font-mono text-gray-600">
                {s.rate.toFixed(1)}
              </p>
              <p
                className={`text-xs font-mono font-medium ${displayPnl >= 0 ? "text-emerald-700" : "text-red-700"
                  }`}
              >
                {displayPnl >= 0 ? "+" : ""}
                {displayPnl.toFixed(2)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Trade Page ─────────────────────────────────────────────────────────

export default function TradePage() {
  const { isConnected } = useAccount();
  const { data: fxRates, isLoading: ratesLoading } = useFXRates();
  const { data: interestRates } = useInterestRates();
  const vault = useVault();
  const { openOffers, myOpenOffers, myPositions, refetchPositions } = useAllPositions();
  const createOffer = useCreateOffer();
  const acceptOffer = useAcceptOffer();
  const cancelOffer = useCancelOffer();
  const { toast } = useToast();

  // Live clock for countdowns (updates every second)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  const [market, setMarket] = useState<MarketKey>("USD/KRW");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [notional, setNotional] = useState("");
  const [forwardRate, setForwardRate] = useState("");
  const [maturityMinutes, setMaturityMinutes] = useState("10");
  const [depositAmount, setDepositAmount] = useState("");
  const [showDeposit, setShowDeposit] = useState(false);

  // Offer list filters & sorting
  const [offerMarketFilter, setOfferMarketFilter] = useState<MarketKey | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("rate");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Accept modal
  const [acceptTarget, setAcceptTarget] = useState<PositionWithId | null>(null);

  // Success receipt modal
  const [successReceipt, setSuccessReceipt] = useState<ReceiptData | null>(null);

  // Set default forward rate from FX data
  useEffect(() => {
    if (fxRates && !forwardRate) {
      const rateKey = market === "USD/KRW" ? "KRW" : market === "USD/JPY" ? "JPY" : market === "SAMSUNG/USD" ? "SAMSUNG" : market === "GOOGLE/USD" ? "GOOGLE" : "EUR";
      const rate = fxRates.rates[rateKey];
      setForwardRate(rate.toString());
    }
  }, [fxRates, market]);

  // Refetch after confirmed tx
  useEffect(() => {
    if (createOffer.isConfirmed) {
      const matSec = Number(maturityMinutes) * 60;
      setSuccessReceipt({
        type: "create",
        side: direction === "long" ? "Long" : "Short",
        market,
        notional: notional,
        forwardRate: `${MARKETS[market].symbol}${Number(forwardRate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        maturity: formatCountdown(matSec),
        txHash: createOffer.txHash,
      });
      refetchPositions();
      vault.refetchAll();
      setNotional("");
    }
  }, [createOffer.isConfirmed]);

  useEffect(() => {
    if (acceptOffer.isConfirmed && acceptTarget) {
      const mk = getOfferMarketKey(acceptTarget.marketId);
      const matSec = Math.max(0, Number(acceptTarget.maturityTime) - Math.floor(Date.now() / 1000));
      setSuccessReceipt({
        type: "accept",
        side: acceptTarget.creatorIsLong ? "Short" : "Long",
        market: mk || "—",
        notional: formatUSDC(acceptTarget.notional),
        forwardRate: formatRate(acceptTarget.forwardRate),
        maturity: formatCountdown(matSec),
        txHash: acceptOffer.txHash,
      });
      refetchPositions();
      vault.refetchAll();
      setAcceptTarget(null);
    }
  }, [acceptOffer.isConfirmed]);

  useEffect(() => {
    if (cancelOffer.isConfirmed) {
      toast("Offer cancelled.", "success");
      refetchPositions();
      vault.refetchAll();
    }
  }, [cancelOffer.isConfirmed]);

  // Current spot rate for selected market
  const currentRate = fxRates?.rates[market === "USD/KRW" ? "KRW" : market === "USD/JPY" ? "JPY" : market === "SAMSUNG/USD" ? "SAMSUNG" : market === "GOOGLE/USD" ? "GOOGLE" : "EUR"];

  // Spot rate for a given offer's market
  function getOfferSpotRate(offer: PositionWithId): number {
    const mk = getOfferMarketKey(offer.marketId);
    if (!mk || !fxRates) return 0;
    if (mk === "USD/KRW") return fxRates.rates.KRW;
    if (mk === "USD/JPY") return fxRates.rates.JPY;
    if (mk === "EUR/USD") return fxRates.rates.EUR;
    if (mk === "SAMSUNG/USD") return fxRates.rates.SAMSUNG;
    if (mk === "GOOGLE/USD") return fxRates.rates.GOOGLE;
    return 0;
  }

  // Filter + sort offers
  const filteredOffers = useMemo(() => {
    let result = openOffers;
    if (offerMarketFilter !== "all") {
      result = result.filter(
        (o) => getOfferMarketKey(o.marketId) === offerMarketFilter
      );
    }
    return sortOffers(result, sortKey, sortDir);
  }, [openOffers, offerMarketFilter, sortKey, sortDir]);

  // Toggle sort
  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : "";

  // Forward rate premium vs spot
  const premium = useMemo(() => {
    if (!forwardRate || !currentRate || currentRate <= 0) return null;
    return ((Number(forwardRate) - currentRate) / currentRate) * 100;
  }, [forwardRate, currentRate]);

  // Implied forward rate from interest rate parity (FX only, not equities)
  const impliedForward = useMemo(() => {
    if (!currentRate || !interestRates || !maturityMinutes) return null;
    if (market === "SAMSUNG/USD" || market === "GOOGLE/USD") return null;
    const daysToMaturity = (Number(maturityMinutes) * 60) / 86400;
    if (daysToMaturity <= 0) return null;
    const rDomestic = market === "USD/KRW" ? interestRates.krwCall : market === "USD/JPY" ? interestRates.jpyTona : interestRates.eurEstr;
    const rForeign = interestRates.sofr;
    return calcImpliedForward(currentRate, rDomestic, rForeign, daysToMaturity);
  }, [currentRate, interestRates, maturityMinutes, market]);

  const needsApproval = useMemo(() => {
    if (!depositAmount || vault.allowance === undefined) return true;
    try {
      return parseUnits(depositAmount, USDC_DECIMALS) > vault.allowance;
    } catch { return true; }
  }, [depositAmount, vault.allowance]);

  function handleDeposit() {
    const amount = parseUnits(depositAmount || "0", USDC_DECIMALS);
    if (needsApproval) {
      vault.approve(amount);
    } else {
      vault.deposit(amount);
    }
  }

  // Auto-proceed: after approve confirms, immediately trigger deposit
  useEffect(() => {
    if (vault.isApproveConfirmed && depositAmount) {
      vault.resetApprove();
      const amount = parseUnits(depositAmount, USDC_DECIMALS);
      vault.deposit(amount);
    }
  }, [vault.isApproveConfirmed]);

  // After deposit confirms, reset
  useEffect(() => {
    if (vault.isDepositConfirmed) {
      toast("Deposit confirmed!", "success");
      setDepositAmount("");
      setShowDeposit(false);
      vault.resetDeposit();
      vault.refetchAll();
    }
  }, [vault.isDepositConfirmed]);

  function handleCreateOffer() {
    const notionalBigInt = parseUnits(notional || "0", USDC_DECIMALS);
    const rateBigInt = parseUnits(forwardRate || "0", 18);
    const maturityTime = BigInt(
      Math.floor(Date.now() / 1000) + Number(maturityMinutes) * 60
    );

    createOffer.createOffer(
      MARKETS[market].id,
      notionalBigInt,
      rateBigInt,
      maturityTime,
      direction === "long"
    );
  }

  return (
    <div>
      {/* Accept Modal */}
      {acceptTarget && (() => {
        const mk = getOfferMarketKey(acceptTarget.marketId);
        const spotRate = getOfferSpotRate(acceptTarget);
        const daysToMat = Math.max(0, (Number(acceptTarget.maturityTime) - Date.now() / 1000) / 86400);
        const modalImplied = mk && interestRates && spotRate > 0 && daysToMat > 0
          ? calcImpliedForward(
              spotRate,
              mk === "USD/KRW" ? interestRates.krwCall : mk === "USD/JPY" ? interestRates.jpyTona : interestRates.eurEstr,
              interestRates.sofr,
              daysToMat
            )
          : null;
        return (
          <AcceptModal
            offer={acceptTarget}
            currentRate={spotRate}
            impliedForward={modalImplied}
            freeBalance={vault.freeBalance}
            marketSymbol={mk ? MARKETS[mk].symbol : ""}
            onConfirm={() => acceptOffer.acceptOffer(acceptTarget.tokenId)}
            onCancel={() => {
              setAcceptTarget(null);
              acceptOffer.reset();
            }}
            isPending={acceptOffer.isPending}
            isConfirming={acceptOffer.isConfirming}
          />
        );
      })()}

      {/* Success Receipt */}
      {successReceipt && (
        <SuccessModal
          data={successReceipt}
          onClose={() => {
            setSuccessReceipt(null);
            createOffer.reset();
            acceptOffer.reset();
          }}
        />
      )}

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Trade</h1>
        {currentRate && (
          <div className="text-right">
            <p className="text-xs text-gray-500">{market} Spot Rate</p>
            <p className="text-xl font-mono font-bold text-gray-900">
              {MARKETS[market].symbol}{currentRate.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-[1fr_360px] gap-6">
        {/* Left: Tables */}
        <div className="order-2 md:order-1 space-y-6">

          {/* Open Offers */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Open Offers</h2>
              <div className="relative">
                <select
                  value={offerMarketFilter}
                  onChange={(e) => setOfferMarketFilter(e.target.value as MarketKey | "all")}
                  className="appearance-none bg-white border border-gray-200 rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium text-gray-900 shadow-sm cursor-pointer hover:border-gray-300 focus:outline-none focus:border-blue-500"
                >
                  <option value="all">All Markets</option>
                  {(Object.keys(MARKETS) as MarketKey[]).map((m) => (
                    <option key={m} value={m}>{MARKETS[m].icon} {m}</option>
                  ))}
                </select>
                <svg className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {filteredOffers.length === 0 ? (
              <div className="bg-white rounded-xl p-12 border border-gray-200 text-center">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <p className="text-gray-600 font-medium mb-1">No open offers</p>
                <p className="text-gray-400 text-sm">Create the first one using the form.</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="text-left px-4 py-3 font-medium">ID</th>
                      <th className="text-left px-4 py-3 font-medium">Side</th>
                      <th className="text-left px-4 py-3 font-medium">Market</th>
                      <th className="text-right px-4 py-3 font-medium cursor-pointer hover:text-gray-700 select-none" onClick={() => handleSort("notional")}>
                        Notional{sortIndicator("notional")}
                      </th>
                      <th className="text-right px-4 py-3 font-medium cursor-pointer hover:text-gray-700 select-none" onClick={() => handleSort("rate")}>
                        Rate{sortIndicator("rate")}
                      </th>
                      <th className="text-right px-4 py-3 font-medium">Premium</th>
                      <th className="text-right px-4 py-3 font-medium cursor-pointer hover:text-gray-700 select-none" onClick={() => handleSort("maturity")}>
                        Maturity{sortIndicator("maturity")}
                      </th>
                      <th className="text-right px-4 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOffers.map((offer) => {
                      const spotRate = getOfferSpotRate(offer);
                      const prem = calcPremium(offer.forwardRate, spotRate);
                      const matSec = Number(offer.maturityTime) - now;
                      const mk = getOfferMarketKey(offer.marketId);
                      return (
                        <tr key={offer.tokenId.toString()} className="border-b border-gray-200/50 hover:bg-gray-100/30">
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-gray-500">
                              #{offer.tokenId.toString()}↔{offer.pairedTokenId.toString()}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${offer.creatorIsLong ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}>
                              {offer.creatorIsLong ? "Long" : "Short"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-700 text-xs">{mk ? <span className="inline-flex items-center gap-1.5"><MarketIcon marketKey={mk} size={14} />{mk}</span> : "—"}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatUSDC(offer.notional)}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatRate(offer.forwardRate)}</td>
                          <td className="px-4 py-3 text-right">
                            <span className={`font-mono text-xs ${prem >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                              {prem >= 0 ? "+" : ""}{prem.toFixed(2)}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">
                            {formatCountdown(Math.max(0, matSec))}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isConnected ? (
                              matSec <= 300 ? (
                                <span className="text-xs text-gray-400">Too close to maturity</span>
                              ) : (
                                <button
                                  onClick={() => setAcceptTarget(offer)}
                                  className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-500"
                                >
                                  Accept
                                </button>
                              )
                            ) : (
                              <span className="text-xs text-gray-400">Connect wallet</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* My Offers */}
          {isConnected && myOpenOffers.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3">My Offers</h2>
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500 text-xs">
                      <th className="text-left px-4 py-3 font-medium">ID</th>
                      <th className="text-left px-4 py-3 font-medium">Side</th>
                      <th className="text-left px-4 py-3 font-medium">Market</th>
                      <th className="text-right px-4 py-3 font-medium">Notional</th>
                      <th className="text-right px-4 py-3 font-medium">Rate</th>
                      <th className="text-right px-4 py-3 font-medium">Maturity</th>
                      <th className="text-right px-4 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myOpenOffers.map((offer) => {
                      const matSec = Number(offer.maturityTime) - now;
                      const mk = getOfferMarketKey(offer.marketId);
                      return (
                        <tr key={offer.tokenId.toString()} className="border-b border-gray-200/50">
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-gray-500">
                              #{offer.tokenId.toString()}↔{offer.pairedTokenId.toString()}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${offer.creatorIsLong ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}>
                              {offer.creatorIsLong ? "Long" : "Short"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-700 text-xs">{mk ? <span className="inline-flex items-center gap-1.5"><MarketIcon marketKey={mk} size={14} />{mk}</span> : "—"}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatUSDC(offer.notional)}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatRate(offer.forwardRate)}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">
                            {matSec <= 0
                              ? <span className="text-red-600 font-medium">Expired</span>
                              : formatCountdown(matSec)
                            }
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => cancelOffer.cancelOffer(offer.tokenId)}
                              disabled={cancelOffer.isPending || cancelOffer.isConfirming}
                              className={`px-3 py-1.5 text-xs rounded-lg disabled:opacity-50 ${
                                matSec <= 0
                                  ? "bg-red-100 text-red-700 hover:bg-red-200"
                                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                              }`}
                            >
                              {cancelOffer.isPending ? "Confirm..." : cancelOffer.isConfirming ? "Cancelling..." : "Cancel"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>{/* end left column */}

        {/* Right: Create Offer Sidebar */}
        <div className="order-1 md:order-2 md:sticky md:top-20 md:self-start bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
          {!isConnected ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-400">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <p className="text-gray-900 font-semibold mb-1">Connect to Trade</p>
              <p className="text-gray-500 text-sm text-center mb-4">Connect your wallet to create and accept offers.</p>
              <ConnectButton />
            </div>
          ) : (
          <>
          <h2 className="text-lg font-semibold mb-4">Create Offer</h2>

          {/* Market Select */}
          <label className="block text-sm text-gray-600 mb-1">Market</label>
          <TradeMarketSelector
            market={market}
            onSelect={(m) => {
              setMarket(m);
              setForwardRate("");
              createOffer.reset();
            }}
          />

          {/* Direction */}
          <label className="block text-sm text-gray-600 mb-1">Direction</label>
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setDirection("long")}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${direction === "long"
                ? "bg-emerald-500 text-white shadow-sm"
                : "bg-gray-100 text-gray-500 hover:text-gray-700 hover:bg-gray-150"
                }`}
            >
              Long
            </button>
            <button
              onClick={() => setDirection("short")}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${direction === "short"
                ? "bg-red-500 text-white shadow-sm"
                : "bg-gray-100 text-gray-500 hover:text-gray-700 hover:bg-gray-150"
                }`}
            >
              Short
            </button>
          </div>

          {/* Notional */}
          <label className="block text-sm text-gray-600 mb-1">Notional (USDC)</label>
          <input
            type="number"
            value={notional}
            onChange={(e) => { setNotional(e.target.value); createOffer.reset(); }}
            placeholder="10.00"
            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 font-mono mb-4 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
          />

          {/* Forward Rate */}
          <label className="block text-sm text-gray-600 mb-1">Forward Rate ({MARKETS[market].symbol})</label>
          <input
            type="number"
            value={forwardRate}
            onChange={(e) => { setForwardRate(e.target.value); createOffer.reset(); }}
            placeholder={currentRate?.toString() || "0.00"}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 font-mono mb-1 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
          />
          {(premium !== null || impliedForward !== null) && (
            <div className="flex items-baseline gap-2 text-xs mb-4 flex-wrap">
              {premium !== null && (
                <span className={premium >= 0 ? "text-emerald-700" : "text-red-700"}>
                  {premium >= 0 ? "+" : ""}{premium.toFixed(2)}% vs spot
                </span>
              )}
              {premium !== null && impliedForward !== null && (
                <span className="text-gray-300">|</span>
              )}
              {impliedForward !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setForwardRate(impliedForward.toFixed(MARKETS[market].decimals));
                    createOffer.reset();
                  }}
                  className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                  title="Click to use implied forward rate"
                >
                  Implied: {MARKETS[market].symbol}{impliedForward.toFixed(MARKETS[market].decimals)}
                  {maturityMinutes ? ` (${maturityMinutes}min)` : ""}
                </button>
              )}
            </div>
          )}
          {premium === null && impliedForward === null && <div className="mb-4" />}

          {/* Maturity */}
          <label className="block text-sm text-gray-600 mb-1">Maturity (minutes from now)</label>
          <div className="relative mb-1">
            <input
              type="number"
              value={maturityMinutes}
              onChange={(e) => { setMaturityMinutes(e.target.value); createOffer.reset(); }}
              min={Math.ceil(MIN_MATURITY_SECONDS / 60)}
              placeholder={String(Math.ceil(MIN_MATURITY_SECONDS / 60))}
              className={`w-full bg-gray-50 border rounded-xl px-4 py-2.5 pr-12 text-gray-900 font-mono focus:outline-none focus:bg-white transition-colors ${maturityMinutes && Number(maturityMinutes) * 60 < MIN_MATURITY_SECONDS
                ? "border-red-400 focus:border-red-500"
                : "border-gray-200 focus:border-blue-500"
                }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-400 pointer-events-none">min</span>
          </div>
          {maturityMinutes && Number(maturityMinutes) * 60 < MIN_MATURITY_SECONDS ? (
            <p className="text-xs text-red-600 mb-1">Minimum {Math.ceil(MIN_MATURITY_SECONDS / 60)} minutes required</p>
          ) : (
            <div className="mb-1" />
          )}
          <div className="flex gap-1.5 mb-3">
            {([
              { label: "1M", minutes: 30 * 24 * 60 },
              { label: "2M", minutes: 60 * 24 * 60 },
              { label: "3M", minutes: 90 * 24 * 60 },
              { label: "6M", minutes: 180 * 24 * 60 },
            ] as const).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => { setMaturityMinutes(String(preset.minutes)); createOffer.reset(); }}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${maturityMinutes === String(preset.minutes)
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-500 hover:text-gray-900"
                  }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <PnLSimulator notional={notional} forwardRate={forwardRate} isLong={direction === "long"} currentRate={currentRate} />

          {/* Balance & Deposit */}
          {(() => {
            const notionalBi = (() => { try { return parseUnits(notional || "0", USDC_DECIMALS); } catch { return 0n; } })();
            const hasEnough = vault.freeBalance !== undefined && vault.freeBalance >= notionalBi && notionalBi > 0n;
            const insufficientBalance = notional && Number(notional) > 0 && vault.freeBalance !== undefined && vault.freeBalance < notionalBi;
            return (
              <>
                <div className="bg-gray-50 rounded-lg p-3 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Available</span>
                    <span className={`font-mono ${insufficientBalance ? "text-red-600" : "text-gray-700"}`}>
                      {vault.freeBalance !== undefined ? `${formatUSDC(vault.freeBalance)} USDC` : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm mt-1">
                    <span className="text-gray-500">Wallet</span>
                    <span className="font-mono text-gray-700">
                      {vault.walletBalance !== undefined ? `${formatUSDC(vault.walletBalance)} USDC` : "—"}
                    </span>
                  </div>
                  {insufficientBalance && (
                    <p className="text-xs text-red-500 mt-1.5">
                      {formatUSDC(notionalBi - (vault.freeBalance ?? 0n))} USDC more needed
                    </p>
                  )}
                </div>

                {createOffer.error && (
                  <p className="text-xs text-red-700 mb-3">{(createOffer.error as Error).message?.slice(0, 100)}</p>
                )}

                {insufficientBalance ? (
                  !showDeposit ? (
                    <button
                      onClick={() => setShowDeposit(true)}
                      className="w-full py-3 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors"
                    >
                      Deposit USDC
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          placeholder="Amount"
                          className="flex-1 bg-white border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-blue-500"
                        />
                        <button
                          onClick={() => vault.walletBalance && setDepositAmount(formatUSDC(vault.walletBalance))}
                          className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                        >
                          Max
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setShowDeposit(false); setDepositAmount(""); }}
                          className="flex-1 py-2.5 text-xs text-gray-600 bg-gray-200 rounded-lg hover:bg-gray-300"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleDeposit}
                          disabled={!depositAmount || vault.isApproving || vault.isDepositing || vault.isApproveConfirming || vault.isDepositConfirming}
                          className="flex-1 py-2.5 text-xs text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50"
                        >
                          {vault.isApproving || vault.isApproveConfirming
                            ? "Approving..."
                            : vault.isDepositing || vault.isDepositConfirming
                              ? "Depositing..."
                              : needsApproval
                                ? "Approve & Deposit"
                                : "Deposit"}
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <TxButton
                    onClick={handleCreateOffer}
                    isPending={createOffer.isPending}
                    isConfirming={createOffer.isConfirming}
                    isConfirmed={createOffer.isConfirmed}
                    label={`Create ${direction === "long" ? "Long" : "Short"} Offer`}
                    disabled={!notional || !forwardRate || !maturityMinutes || Number(maturityMinutes) * 60 < MIN_MATURITY_SECONDS}
                  />
                )}
              </>
            );
          })()}
          </>
          )}
        </div>
      </div>

      {/* My Positions — full width below grid */}
      {isConnected && myPositions.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-3">My Positions</h2>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 text-xs">
                  <th className="text-left px-4 py-3 font-medium">ID</th>
                  <th className="text-left px-4 py-3 font-medium">Side</th>
                  <th className="text-left px-4 py-3 font-medium">Market</th>
                  <th className="text-right px-4 py-3 font-medium">Notional</th>
                  <th className="text-right px-4 py-3 font-medium">Rate</th>
                  <th className="text-right px-4 py-3 font-medium">PnL</th>
                  <th className="text-right px-4 py-3 font-medium">Maturity</th>
                  <th className="text-right px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {myPositions.map((pos) => {
                  const matSec = Number(pos.maturityTime) - now;
                  const mk = getOfferMarketKey(pos.marketId);
                  const spotRate = getOfferSpotRate(pos);
                  const pnl = calculateUnrealizedPnL(pos.notional, pos.forwardRate, spotRate, pos.isLong);
                  const status = pos.settled ? "Settled" : pos.counterparty === "0x0000000000000000000000000000000000000000" ? "Pending" : matSec <= 0 ? "Matured" : "Active";
                  return (
                    <tr key={pos.tokenId.toString()} className="border-b border-gray-200/50">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs text-gray-500">
                          #{pos.tokenId.toString()}↔{pos.pairedTokenId.toString()}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${pos.isLong ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                          }`}>
                          {pos.isLong ? "Long" : "Short"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700 text-xs">{mk ? <span className="inline-flex items-center gap-1.5"><MarketIcon marketKey={mk} size={14} />{mk}</span> : "—"}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatUSDC(pos.notional)}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatRate(pos.forwardRate)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-mono text-xs ${pnl >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                          {formatPnL(pnl)} USDC
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">
                        {formatCountdown(Math.max(0, matSec))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${status === "Active" ? "bg-blue-50 text-blue-700"
                          : status === "Matured" ? "bg-amber-50 text-amber-700"
                            : status === "Settled" ? "bg-gray-100 text-gray-500"
                              : "bg-gray-50 text-gray-600"
                          }`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
