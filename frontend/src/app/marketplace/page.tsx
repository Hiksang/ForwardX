"use client";

import { useState, useEffect, useMemo } from "react";
import { useAccount } from "wagmi";
import { useAllPositions } from "@/hooks/useForward";
import {
  useListings,
  useBuyPosition,
  useCancelListing,
  useApproveNFT,
  useListPosition,
  useNFTApproval,
  type ListingWithId,
} from "@/hooks/useMarketplace";
import { useVault } from "@/hooks/useVault";
import { useFXRates } from "@/hooks/useFXRates";
import { useCountdown } from "@/hooks/useCountdown";
import { formatUSDC, formatRate, formatCountdown, calculateUnrealizedPnL, shortenAddress } from "@/lib/format";
import { MARKETS, type MarketKey, USDC_DECIMALS } from "@/lib/constants";
import { type PositionWithId, getPositionStatus } from "@/types";
import { useToast } from "@/components/shared/Toast";
import { zeroAddress, parseUnits } from "viem";

type MarketFilter = "all" | MarketKey;
type SortField = "price" | "maturity";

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
  rates: { KRW: number; JPY: number; EUR: number; SAMSUNG: number } | undefined
): number {
  if (!rates) return 0;
  const label = getMarketLabel(marketId);
  if (label === "USD/KRW") return rates.KRW;
  if (label === "USD/JPY") return rates.JPY;
  if (label === "EUR/USD") return rates.EUR;
  if (label === "SAMSUNG/USD") return rates.SAMSUNG;
  return 0;
}

function MaturityCountdown({ maturityTime }: { maturityTime: bigint }) {
  const seconds = useCountdown(maturityTime);
  return (
    <span className="font-mono text-xs">
      {formatCountdown(seconds)}
    </span>
  );
}

function BuyModal({
  listing,
  position,
  currentRate,
  freeBalance,
  onBuy,
  onClose,
  isBuying,
}: {
  listing: ListingWithId;
  position: PositionWithId | undefined;
  currentRate: number;
  freeBalance: bigint;
  onBuy: () => void;
  onClose: () => void;
  isBuying: boolean;
}) {
  if (!position) return null;

  const intrinsicValue =
    currentRate > 0
      ? calculateUnrealizedPnL(
          position.notional,
          position.forwardRate,
          currentRate,
          position.isLong
        )
      : null;

  const askPriceNum = Number(listing.askPrice) / 1e6;
  const hasSufficientBalance = freeBalance >= listing.askPrice;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6 animate-scale-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Buy Position</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-3 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Position</span>
            <span className="font-mono">
              #{listing.tokenId.toString()} ({position.isLong ? "Long" : "Short"})
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Market</span>
            <span className="inline-flex items-center gap-1.5"><MarketIconInline marketId={position.marketId} />{getMarketLabel(position.marketId)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Notional</span>
            <span className="font-mono">{formatUSDC(position.notional)} USDC</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Forward Rate</span>
            <span className="font-mono">{formatRate(position.forwardRate)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Seller</span>
            <span className="font-mono text-gray-600">
              {shortenAddress(listing.seller)}
            </span>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Ask Price</span>
              <span className="font-mono font-bold text-gray-900">
                {formatUSDC(listing.askPrice)} USDC
              </span>
            </div>
            {intrinsicValue !== null && (
              <div className="flex justify-between text-sm mt-1">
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
            {intrinsicValue !== null && (
              <div className="flex justify-between text-sm mt-1">
                <span className="text-gray-500">Premium</span>
                <span
                  className={`font-mono text-xs ${
                    askPriceNum > intrinsicValue
                      ? "text-red-500"
                      : "text-emerald-500"
                  }`}
                >
                  {askPriceNum > intrinsicValue ? "+" : ""}
                  {(askPriceNum - intrinsicValue).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  USDC
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Available Balance</span>
            <span
              className={`font-mono ${
                hasSufficientBalance ? "text-gray-900" : "text-red-600"
              }`}
            >
              {formatUSDC(freeBalance)} USDC
            </span>
          </div>
        </div>

        {!hasSufficientBalance && (
          <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
            Insufficient free balance. Deposit more USDC to your vault first.
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onBuy}
            disabled={!hasSufficientBalance || isBuying}
            className={`flex-1 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
              !hasSufficientBalance || isBuying
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "bg-blue-600 text-white hover:bg-blue-500 active:scale-[0.98]"
            }`}
          >
            {isBuying ? (
              <>
                <span className="inline-block w-4 h-4 mr-2 border-2 border-gray-400 border-t-transparent rounded-full animate-spin align-middle" />
                Buying...
              </>
            ) : (
              `Buy for ${formatUSDC(listing.askPrice)} USDC`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function SellModal({
  position,
  currentRate,
  onClose,
  onListed,
}: {
  position: PositionWithId;
  currentRate: number;
  onClose: () => void;
  onListed: () => void;
}) {
  const [askPriceInput, setAskPriceInput] = useState("");
  const approveNFT = useApproveNFT();
  const listAction = useListPosition();
  const { isApproved, refetchApproval } = useNFTApproval(position.tokenId);
  const { toast } = useToast();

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

  useEffect(() => {
    if (approveNFT.isConfirmed) {
      toast("NFT approved! Listing now...", "success");
      refetchApproval();
      approveNFT.reset();
      // Auto-proceed to listing after approval
      if (askPriceBigint > 0n) {
        listAction.listPosition(position.tokenId, askPriceBigint);
      }
    }
  }, [approveNFT.isConfirmed]);

  useEffect(() => {
    if (listAction.isConfirmed) {
      toast("Position listed on marketplace!", "success");
      listAction.reset();
      onListed();
      onClose();
    }
  }, [listAction.isConfirmed]);

  const isProcessing =
    approveNFT.isPending || approveNFT.isConfirming ||
    listAction.isPending || listAction.isConfirming;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6 animate-scale-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">List Position for Sale</h3>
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
            <span className="text-gray-500">Market</span>
            <span className="inline-flex items-center gap-1.5"><MarketIconInline marketId={position.marketId} />{getMarketLabel(position.marketId)}</span>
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

        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Ask Price (USDC)
          </label>
          <input
            type="number"
            value={askPriceInput}
            onChange={(e) => setAskPriceInput(e.target.value)}
            placeholder="e.g. 50"
            min="0"
            step="0.01"
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm font-mono focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>

        <div className="space-y-2">
          {!isApproved ? (
            <button
              onClick={() => approveNFT.approveNFT(position.tokenId)}
              disabled={isProcessing || askPriceBigint === 0n}
              className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                isProcessing || askPriceBigint === 0n
                  ? "bg-gray-200 text-gray-600 cursor-not-allowed"
                  : "bg-gray-900 text-white hover:bg-gray-800 active:scale-[0.98]"
              }`}
            >
              {approveNFT.isPending
                ? "Confirm in wallet..."
                : approveNFT.isConfirming
                  ? "Approving..."
                  : listAction.isPending
                    ? "Confirm listing in wallet..."
                    : listAction.isConfirming
                      ? "Listing..."
                      : askPriceBigint === 0n
                        ? "Enter a valid price first"
                        : "Approve & List"}
            </button>
          ) : (
            <button
              onClick={() => {
                if (askPriceBigint > 0n) {
                  listAction.listPosition(position.tokenId, askPriceBigint);
                }
              }}
              disabled={isProcessing || askPriceBigint === 0n}
              className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                isProcessing || askPriceBigint === 0n
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-500 active:scale-[0.98]"
              }`}
            >
              {listAction.isPending
                ? "Confirm in wallet..."
                : listAction.isConfirming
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

export default function MarketplacePage() {
  const { isConnected, address } = useAccount();
  const { positions, myPositions, refetchPositions } = useAllPositions();
  const { activeListings, refetchListings } = useListings();
  const vault = useVault();
  const { data: fxRates } = useFXRates();
  const buyAction = useBuyPosition();
  const cancelAction = useCancelListing();
  const { toast } = useToast();
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");
  const [sortField, setSortField] = useState<SortField>("price");
  const [selectedListing, setSelectedListing] = useState<ListingWithId | null>(null);
  const [sellPosition, setSellPosition] = useState<PositionWithId | null>(null);
  const [showPositionPicker, setShowPositionPicker] = useState(false);

  useEffect(() => {
    if (buyAction.isConfirmed) {
      toast("Position purchased successfully!", "success");
      setSelectedListing(null);
      refetchListings();
      refetchPositions();
      vault.refetchAll();
      buyAction.reset();
    }
  }, [buyAction.isConfirmed]);

  useEffect(() => {
    if (cancelAction.isConfirmed) {
      toast("Listing cancelled.", "success");
      refetchListings();
      cancelAction.reset();
    }
  }, [cancelAction.isConfirmed]);

  // My active listings
  const myListings = useMemo(() => {
    if (!address) return [];
    return activeListings
      .filter((l) => l.seller.toLowerCase() === address.toLowerCase())
      .map((listing) => {
        const pos = positions.find((p) => p.tokenId === listing.tokenId);
        return { listing, position: pos };
      })
      .filter((item) => !!item.position);
  }, [activeListings, positions, address]);

  // Positions I can list (active, matched, not settled, not locked, not already listed)
  // Positions I can list (active only — not matured, settled, locked, or already listed)
  const listablePositions = useMemo(() => {
    const listedTokenIds = new Set(activeListings.map((l) => l.tokenId));
    return myPositions.filter((p) => {
      const status = getPositionStatus(p);
      if (status !== "active") return false; // matured positions can't be listed (contract rejects)
      if (p.locked) return false;
      if (listedTokenIds.has(p.tokenId)) return false;
      return true;
    });
  }, [myPositions, activeListings]);

  // Enrich listings with position data
  const enrichedListings = useMemo(() => {
    return activeListings
      .map((listing) => {
        const pos = positions.find(
          (p) => p.tokenId === listing.tokenId
        );
        return { listing, position: pos };
      })
      .filter((item) => {
        if (!item.position) return false;
        const status = getPositionStatus(item.position);
        if (status === "settled") return false;
        // Market filter
        if (marketFilter !== "all") {
          const label = getMarketLabel(item.position.marketId);
          if (label !== marketFilter) return false;
        }
        // Exclude own listings
        if (address && item.listing.seller.toLowerCase() === address.toLowerCase()) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortField === "price") {
          return Number(a.listing.askPrice - b.listing.askPrice);
        }
        return Number(a.position!.maturityTime - b.position!.maturityTime);
      });
  }, [activeListings, positions, marketFilter, sortField, address]);

  const selectedPosition = selectedListing
    ? positions.find((p) => p.tokenId === selectedListing.tokenId)
    : undefined;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Position Marketplace</h1>
          <p className="text-gray-500 text-sm mt-1">
            Buy and sell active Forward positions
          </p>
        </div>
        {isConnected && (
          <div className="flex items-center gap-4">
            {listablePositions.length > 0 && (
              <button
                onClick={() => setShowPositionPicker(true)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors"
              >
                + List Position
              </button>
            )}
            <div className="text-right">
              <p className="text-xs text-gray-500">Available Balance</p>
              <p className="font-mono text-lg font-bold text-gray-900">
                {vault.freeBalance !== undefined ? formatUSDC(vault.freeBalance) : "..."} USDC
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Position Picker Modal */}
      {showPositionPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Select Position to List</h3>
                <p className="text-xs text-gray-500 mt-0.5">{listablePositions.length} position{listablePositions.length !== 1 ? "s" : ""} available</p>
              </div>
              <button
                onClick={() => setShowPositionPicker(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50">
                  <tr className="text-left text-gray-500 text-xs">
                    <th className="px-6 py-3 font-medium">Position</th>
                    <th className="px-4 py-3 font-medium">Market</th>
                    <th className="px-4 py-3 font-medium text-right">Notional</th>
                    <th className="px-4 py-3 font-medium text-right">Forward Rate</th>
                    <th className="px-4 py-3 font-medium text-right">Unrealized PnL</th>
                    <th className="px-4 py-3 font-medium text-right">Maturity</th>
                    <th className="px-6 py-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {listablePositions.map((pos) => {
                    const rate = getMarketRate(pos.marketId, fxRates?.rates);
                    const pnl = rate > 0
                      ? calculateUnrealizedPnL(pos.notional, pos.forwardRate, rate, pos.isLong)
                      : null;
                    return (
                      <tr
                        key={pos.tokenId.toString()}
                        className="hover:bg-blue-50/50 transition-colors cursor-pointer"
                        onClick={() => {
                          setSellPosition(pos);
                          setShowPositionPicker(false);
                        }}
                      >
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-gray-700">#{pos.tokenId.toString()}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                                pos.isLong ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}
                            >
                              {pos.isLong ? "Long" : "Short"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-gray-900"><span className="inline-flex items-center gap-1.5"><MarketIconInline marketId={pos.marketId} />{getMarketLabel(pos.marketId)}</span></td>
                        <td className="px-4 py-3.5 text-right font-mono text-gray-900">{formatUSDC(pos.notional)}</td>
                        <td className="px-4 py-3.5 text-right font-mono text-gray-900">{formatRate(pos.forwardRate)}</td>
                        <td className="px-4 py-3.5 text-right">
                          {pnl !== null ? (
                            <span className={`font-mono text-xs font-medium ${pnl >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                              {pnl >= 0 ? "+" : ""}{pnl.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <MaturityCountdown maturityTime={pos.maturityTime} />
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <span className="text-blue-600 text-xs font-medium">Select</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sell Modal */}
      {sellPosition && (
        <SellModal
          position={sellPosition}
          currentRate={getMarketRate(sellPosition.marketId, fxRates?.rates)}
          onClose={() => setSellPosition(null)}
          onListed={() => {
            refetchListings();
            refetchPositions();
          }}
        />
      )}

      {/* Browse Listings */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Browse Listings</h2>
      </div>
      <div className="flex items-center gap-4 mb-6">
        <div className="flex gap-1 bg-white shadow-sm rounded-lg p-1">
          {(["all", "USD/KRW", "USD/JPY", "EUR/USD"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMarketFilter(m)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                marketFilter === m
                  ? "bg-gray-200 text-gray-900"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {m === "all" ? "All" : m}
            </button>
          ))}
        </div>
        <div className="flex gap-1 bg-white shadow-sm rounded-lg p-1">
          {([
            { key: "price" as SortField, label: "Price" },
            { key: "maturity" as SortField, label: "Maturity" },
          ]).map((s) => (
            <button
              key={s.key}
              onClick={() => setSortField(s.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                sortField === s.key
                  ? "bg-gray-200 text-gray-900"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Listings table */}
      {enrichedListings.length === 0 ? (
        <div className="bg-white shadow-sm rounded-xl p-12 border border-gray-200 text-center">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
              <path d="M3 3h18v18H3z" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
          <p className="text-gray-600 font-medium mb-1">No listings available</p>
          <p className="text-gray-400 text-sm">
            Positions listed for sale will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white shadow-sm rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 text-xs border-b border-gray-100">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Side</th>
                  <th className="px-4 py-3 font-medium">Market</th>
                  <th className="px-4 py-3 font-medium">Rate</th>
                  <th className="px-4 py-3 font-medium">Notional</th>
                  <th className="px-4 py-3 font-medium">Maturity</th>
                  <th className="px-4 py-3 font-medium">Value</th>
                  <th className="px-4 py-3 font-medium">Ask Price</th>
                  <th className="px-4 py-3 font-medium">Seller</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {enrichedListings.map(({ listing, position }) => {
                  if (!position) return null;
                  const currentRate = getMarketRate(position.marketId, fxRates?.rates);
                  const intrinsicValue =
                    currentRate > 0
                      ? calculateUnrealizedPnL(
                          position.notional,
                          position.forwardRate,
                          currentRate,
                          position.isLong
                        )
                      : null;
                  const askNum = Number(listing.askPrice) / 1e6;

                  return (
                    <tr
                      key={listing.tokenId.toString()}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-gray-600">
                        #{listing.tokenId.toString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            position.isLong
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {position.isLong ? "Long" : "Short"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-900">
                        <span className="inline-flex items-center gap-1.5"><MarketIconInline marketId={position.marketId} />{getMarketLabel(position.marketId)}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-900">
                        {formatRate(position.forwardRate)}
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-900">
                        {formatUSDC(position.notional)}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <MaturityCountdown maturityTime={position.maturityTime} />
                      </td>
                      <td className="px-4 py-3">
                        {intrinsicValue !== null ? (
                          <span
                            className={`font-mono text-xs font-medium ${
                              intrinsicValue >= 0
                                ? "text-emerald-600"
                                : "text-red-600"
                            }`}
                          >
                            {intrinsicValue >= 0 ? "+" : ""}
                            {intrinsicValue.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-bold text-gray-900">
                          {formatUSDC(listing.askPrice)}
                        </span>
                        {intrinsicValue !== null && (
                          <span
                            className={`ml-1 text-xs ${
                              askNum > intrinsicValue
                                ? "text-red-400"
                                : "text-emerald-400"
                            }`}
                          >
                            {askNum > intrinsicValue ? "premium" : "discount"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        {shortenAddress(listing.seller)}
                      </td>
                      <td className="px-4 py-3">
                        {isConnected ? (
                          <button
                            onClick={() => setSelectedListing(listing)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 transition-colors"
                          >
                            Buy
                          </button>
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
        </div>
      )}

      {/* Buy Modal */}
      {selectedListing && (
        <BuyModal
          listing={selectedListing}
          position={selectedPosition}
          currentRate={
            selectedPosition
              ? getMarketRate(selectedPosition.marketId, fxRates?.rates)
              : 0
          }
          freeBalance={vault.freeBalance ?? 0n}
          onBuy={() => buyAction.buyPosition(selectedListing.tokenId)}
          onClose={() => setSelectedListing(null)}
          isBuying={buyAction.isPending || buyAction.isConfirming}
        />
      )}

      {/* My Listings */}
      {isConnected && myListings.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-3">My Listings</h2>
          <div className="bg-white shadow-sm rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 text-xs border-b border-gray-100">
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Side</th>
                    <th className="px-4 py-3 font-medium">Market</th>
                    <th className="px-4 py-3 font-medium">Notional</th>
                    <th className="px-4 py-3 font-medium">Ask Price</th>
                    <th className="px-4 py-3 font-medium">Listed</th>
                    <th className="px-4 py-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {myListings.map(({ listing, position }) => {
                    if (!position) return null;
                    return (
                      <tr key={listing.tokenId.toString()} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-gray-600">
                          #{listing.tokenId.toString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-medium ${
                              position.isLong
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {position.isLong ? "Long" : "Short"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-900">
                          <span className="inline-flex items-center gap-1.5"><MarketIconInline marketId={position.marketId} />{getMarketLabel(position.marketId)}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-gray-900">
                          {formatUSDC(position.notional)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-gray-900">
                          {formatUSDC(listing.askPrice)} USDC
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {new Date(Number(listing.listedAt) * 1000).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => cancelAction.cancelListing(listing.tokenId)}
                            disabled={cancelAction.isPending || cancelAction.isConfirming}
                            className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 text-xs font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
                          >
                            {cancelAction.isPending ? "Confirm..." : cancelAction.isConfirming ? "Cancelling..." : "Cancel"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
