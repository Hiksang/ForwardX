"use client";

import { useState, useEffect, useMemo } from "react";
import { useAccount } from "wagmi";
import { useAllPositions, useCancelOffer } from "@/hooks/useForward";
import { useVault } from "@/hooks/useVault";
import { useFXRates } from "@/hooks/useFXRates";
import { useCountdown } from "@/hooks/useCountdown";
import { useApproveNFT, useListPosition, useNFTApproval, useListings } from "@/hooks/useMarketplace";
import { formatUSDC, formatRate, formatPnL, formatCountdown, calculateUnrealizedPnL } from "@/lib/format";
import { MARKETS, type MarketKey, USDC_DECIMALS } from "@/lib/constants";
import { getPositionStatus, type PositionWithId, type PositionStatus } from "@/types";
import { useToast } from "@/components/shared/Toast";
import { PositionCardSkeleton } from "@/components/shared/Skeleton";
import { zeroAddress, parseUnits } from "viem";

type Tab = "active" | "pending" | "settled";

function getMarketLabel(marketId: `0x${string}`): string {
  for (const [key, val] of Object.entries(MARKETS)) {
    if (val.id === marketId) return key;
  }
  return "Unknown";
}

function getMarketKey(marketId: `0x${string}`): MarketKey | null {
  for (const [key, val] of Object.entries(MARKETS)) {
    if (val.id === marketId) return key as MarketKey;
  }
  return null;
}

function MarketIconInline({ marketId, size = 14 }: { marketId: `0x${string}`; size?: number }) {
  const mk = getMarketKey(marketId);
  if (!mk) return null;
  const m = MARKETS[mk];
  if ("logo" in m && m.logo) {
    return <img src={m.logo} alt={m.label} width={size} height={size} className="rounded inline-block" />;
  }
  return <span>{m.icon}</span>;
}

function getMarketRate(
  marketId: `0x${string}`,
  rates: { KRW: number; JPY: number; EUR: number; SAMSUNG: number; GOOGLE: number } | undefined
): number {
  if (!rates) return 0;
  const label = getMarketLabel(marketId);
  if (label === "USD/KRW") return rates.KRW;
  if (label === "USD/JPY") return rates.JPY;
  if (label === "EUR/USD") return rates.EUR;
  if (label === "SAMSUNG/USD") return rates.SAMSUNG;
  if (label === "GOOGLE/USD") return rates.GOOGLE;
  return 0;
}

function SellModal({
  position,
  currentRate,
  onClose,
}: {
  position: PositionWithId;
  currentRate: number;
  onClose: () => void;
}) {
  const [askPriceInput, setAskPriceInput] = useState("");
  const approveNFT = useApproveNFT();
  const listPosition = useListPosition();
  const { isApproved, refetchApproval } = useNFTApproval(position.tokenId);
  const { toast } = useToast();
  const { refetchListings } = useListings();

  const intrinsicValue =
    currentRate > 0
      ? calculateUnrealizedPnL(
          position.notional,
          position.forwardRate,
          currentRate,
          position.isLong
        )
      : null;

  const askPriceBigint = useMemo(() => {
    try {
      if (!askPriceInput || Number(askPriceInput) <= 0) return 0n;
      return parseUnits(askPriceInput, USDC_DECIMALS);
    } catch {
      return 0n;
    }
  }, [askPriceInput]);

  // Step 1: Approve NFT
  useEffect(() => {
    if (approveNFT.isConfirmed) {
      toast("NFT approved for marketplace.", "success");
      refetchApproval();
      approveNFT.reset();
    }
  }, [approveNFT.isConfirmed]);

  // Step 2: List
  useEffect(() => {
    if (listPosition.isConfirmed) {
      toast("Position listed on marketplace!", "success");
      refetchListings();
      listPosition.reset();
      onClose();
    }
  }, [listPosition.isConfirmed]);

  const isProcessing =
    approveNFT.isPending || approveNFT.isConfirming ||
    listPosition.isPending || listPosition.isConfirming;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Sell Position</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-3 mb-5">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Position</span>
            <span className="font-mono">
              #{position.tokenId.toString()} ({position.isLong ? "Long" : "Short"})
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Notional</span>
            <span className="font-mono">{formatUSDC(position.notional)} USDC</span>
          </div>
          {intrinsicValue !== null && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Intrinsic Value</span>
              <span
                className={`font-mono ${
                  intrinsicValue >= 0 ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {intrinsicValue >= 0 ? "+" : ""}
                {intrinsicValue.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                USDC
              </span>
            </div>
          )}
        </div>

        {/* Ask Price input */}
        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Ask Price (USDC)
          </label>
          <input
            type="number"
            value={askPriceInput}
            onChange={(e) => setAskPriceInput(e.target.value)}
            placeholder="e.g. 50000"
            min="0"
            step="0.01"
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>

        {/* Two-step flow */}
        <div className="space-y-2">
          {!isApproved ? (
            <button
              onClick={() => approveNFT.approveNFT(position.tokenId)}
              disabled={isProcessing}
              className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                isProcessing
                  ? "bg-gray-200 text-gray-600 cursor-wait"
                  : "bg-gray-900 text-white hover:bg-gray-800 active:scale-[0.98]"
              }`}
            >
              {approveNFT.isPending
                ? "Confirm in wallet..."
                : approveNFT.isConfirming
                  ? "Approving..."
                  : "Step 1: Approve NFT"}
            </button>
          ) : (
            <button
              onClick={() => {
                if (askPriceBigint > 0n) {
                  listPosition.listPosition(position.tokenId, askPriceBigint);
                }
              }}
              disabled={isProcessing || askPriceBigint === 0n}
              className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                isProcessing || askPriceBigint === 0n
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-500 active:scale-[0.98]"
              }`}
            >
              {listPosition.isPending
                ? "Confirm in wallet..."
                : listPosition.isConfirming
                  ? "Listing..."
                  : askPriceBigint === 0n
                    ? "Enter a valid price"
                    : `List for ${askPriceInput} USDC`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PositionCard({
  position,
  currentRate,
  onCancel,
  isCancelling,
  onSell,
}: {
  position: PositionWithId;
  currentRate: number;
  onCancel?: (tokenId: bigint) => void;
  isCancelling?: boolean;
  onSell?: (position: PositionWithId) => void;
}) {
  const status = getPositionStatus(position);
  const secondsLeft = useCountdown(position.maturityTime);
  const marketLabel = getMarketLabel(position.marketId);

  const pnl =
    status === "active" || status === "matured"
      ? calculateUnrealizedPnL(
        position.notional,
        position.forwardRate,
        currentRate,
        position.isLong
      )
      : null;

  const progress =
    status === "active"
      ? (() => {
        const now = Math.floor(Date.now() / 1000);
        const created = Number(position.maturityTime) - 600; // approximate
        const total = Number(position.maturityTime) - created;
        const elapsed = now - created;
        return Math.min(100, Math.max(0, (elapsed / total) * 100));
      })()
      : status === "matured" || status === "settled"
        ? 100
        : 0;

  return (
    <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm hover:border-gray-300 hover:shadow-md transition-all duration-200">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-gray-600">
            #{position.tokenId.toString()}↔{position.pairedTokenId.toString()}
          </span>
          <span className="text-sm font-medium text-gray-900 inline-flex items-center gap-1.5">
            <MarketIconInline marketId={position.marketId} size={14} />
            {marketLabel}
          </span>
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${position.isLong
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
              }`}
          >
            {position.isLong ? "Long" : "Short"}
          </span>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium ${status === "active"
            ? "bg-blue-50 text-blue-700"
            : status === "pending"
              ? "bg-amber-100 text-amber-700"
              : status === "matured"
                ? "bg-purple-50 text-purple-700"
                : "bg-gray-200 text-gray-600"
            }`}
        >
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm mb-3">
        <div>
          <p className="text-gray-500 text-xs">Notional</p>
          <p className="font-mono text-gray-900">{formatUSDC(position.notional)} USDC</p>
        </div>
        <div>
          <p className="text-gray-500 text-xs">Forward Rate</p>
          <p className="font-mono text-gray-900">{formatRate(position.forwardRate)}</p>
        </div>
        {currentRate > 0 && (status === "active" || status === "matured") && (
          <div>
            <p className="text-gray-500 text-xs">Current Rate</p>
            <p className="font-mono text-gray-900">
              {currentRate.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        )}
        {pnl !== null && (
          <div>
            <p className="text-gray-500 text-xs">Unrealized PnL</p>
            <p
              className={`font-mono font-bold ${pnl >= 0 ? "text-emerald-700" : "text-red-700"
                }`}
            >
              {formatPnL(pnl)} USDC
            </p>
          </div>
        )}
      </div>

      {/* Maturity */}
      {status !== "settled" && (
        <div className="mb-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-gray-500">Maturity</span>
            <span className="text-gray-600 font-mono">
              {formatCountdown(secondsLeft)}
            </span>
          </div>
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${progress >= 100 ? "bg-purple-500" : "bg-blue-500"
                }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Cancel button for pending offers */}
      {status === "pending" && onCancel && (
        <button
          onClick={() => onCancel(position.tokenId)}
          disabled={isCancelling}
          className="w-full py-2 rounded-lg bg-gray-100 text-gray-600 text-sm hover:bg-gray-200 hover:text-gray-900 transition-colors disabled:opacity-50"
        >
          {isCancelling ? "Cancelling..." : "Cancel Offer"}
        </button>
      )}

      {/* Sell button for active positions (not matured — contract rejects matured listings) */}
      {status === "active" && onSell && !position.locked && (
        <button
          onClick={() => onSell(position)}
          className="w-full py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-medium hover:bg-blue-100 transition-colors"
        >
          Sell on Market
        </button>
      )}
    </div>
  );
}

export default function PositionsPage() {
  const { isConnected } = useAccount();
  const { myPositions, refetchPositions } = useAllPositions();
  const vault = useVault();
  const { data: fxRates } = useFXRates();
  const cancelOffer = useCancelOffer();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("active");
  const [sellPosition, setSellPosition] = useState<PositionWithId | null>(null);

  useEffect(() => {
    if (cancelOffer.isConfirmed) {
      toast("Offer cancelled successfully.", "success");
      refetchPositions();
      vault.refetchAll();
    }
  }, [cancelOffer.isConfirmed]);

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18" />
            <path d="M9 21V9" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">Positions</h1>
        <p className="text-gray-500 text-sm">Connect your wallet to view positions.</p>
      </div>
    );
  }

  const filtered = myPositions.filter((p) => {
    const status = getPositionStatus(p);
    if (tab === "active") return status === "active" || status === "matured";
    if (tab === "pending") return status === "pending";
    return status === "settled";
  });

  const counts = {
    active: myPositions.filter((p) => {
      const s = getPositionStatus(p);
      return s === "active" || s === "matured";
    }).length,
    pending: myPositions.filter((p) => getPositionStatus(p) === "pending").length,
    settled: myPositions.filter((p) => getPositionStatus(p) === "settled").length,
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight mb-6">My Positions</h1>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-white shadow-sm rounded-lg p-1 w-fit">
        {(["active", "pending", "settled"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === t
              ? "bg-gray-200 text-gray-900"
              : "text-gray-600 hover:text-gray-900"
              }`}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
            {counts[t] > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-gray-300 text-xs">
                {counts[t]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Position Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl p-12 border border-gray-200 text-center">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
          <p className="text-gray-600 font-medium mb-1">
            No {tab} positions
          </p>
          <p className="text-gray-400 text-sm">
            {tab === "active"
              ? "Your active forwards will appear here."
              : tab === "pending"
                ? "Open offers waiting for a counterparty."
                : "Settled positions history."}
          </p>
          {tab === "active" && (
            <a
              href="/trade"
              className="inline-block mt-4 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-500 transition-colors"
            >
              Start Trading
            </a>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((pos) => (
            <PositionCard
              key={pos.tokenId.toString()}
              position={pos}
              currentRate={getMarketRate(pos.marketId, fxRates?.rates)}
              onCancel={
                tab === "pending"
                  ? (tokenId) => cancelOffer.cancelOffer(tokenId)
                  : undefined
              }
              isCancelling={cancelOffer.isPending || cancelOffer.isConfirming}
              onSell={tab === "active" ? (p) => setSellPosition(p) : undefined}
            />
          ))}
        </div>
      )}

      {/* Sell Modal */}
      {sellPosition && (
        <SellModal
          position={sellPosition}
          currentRate={getMarketRate(sellPosition.marketId, fxRates?.rates)}
          onClose={() => setSellPosition(null)}
        />
      )}
    </div>
  );
}
