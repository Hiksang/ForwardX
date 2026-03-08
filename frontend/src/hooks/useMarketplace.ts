"use client";

import {
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
  useWatchContractEvent,
} from "wagmi";
import { useContracts, marketplaceAbi, forwardAbi } from "@/lib/contracts";
import { zeroAddress, type Address } from "viem";
import { useMemo } from "react";
import { useNextPairId } from "./useForward";

export interface Listing {
  seller: Address;
  askPrice: bigint;
  listedAt: bigint;
}

export interface ListingWithId extends Listing {
  tokenId: bigint;
}

export function useListings() {
  const { data: nextPairId } = useNextPairId();
  const contracts = useContracts();

  // Generate all possible token IDs (both long and short)
  const allTokenIds = useMemo(() => {
    if (!nextPairId || nextPairId <= 2n) return [];
    const ids: bigint[] = [];
    for (let i = 2n; i < nextPairId; i++) {
      ids.push(i);
    }
    return ids;
  }, [nextPairId]);

  const listingContracts = useMemo(
    () =>
      allTokenIds.map((id) => ({
        address: contracts.marketplace as Address,
        abi: marketplaceAbi,
        functionName: "getListing" as const,
        args: [id] as const,
      })),
    [allTokenIds, contracts.marketplace]
  );

  const { data: listingsData, refetch: refetchListings } = useReadContracts({
    contracts: listingContracts,
    query: { enabled: allTokenIds.length > 0, refetchInterval: 5_000 },
  });

  // Watch marketplace events for real-time updates
  useWatchContractEvent({
    address: contracts.marketplace as Address,
    abi: marketplaceAbi,
    eventName: "Listed",
    onLogs: () => { refetchListings(); },
    poll: true,
    pollingInterval: 4_000,
  });

  useWatchContractEvent({
    address: contracts.marketplace as Address,
    abi: marketplaceAbi,
    eventName: "Sold",
    onLogs: () => { refetchListings(); },
    poll: true,
    pollingInterval: 4_000,
  });

  useWatchContractEvent({
    address: contracts.marketplace as Address,
    abi: marketplaceAbi,
    eventName: "Unlisted",
    onLogs: () => { refetchListings(); },
    poll: true,
    pollingInterval: 4_000,
  });

  const activeListings = useMemo(() => {
    if (!listingsData) return [];
    const result: ListingWithId[] = [];
    for (let i = 0; i < allTokenIds.length; i++) {
      const r = listingsData[i];
      if (r.status !== "success" || !r.result) continue;
      const listing = r.result as unknown as Listing;
      if (listing.seller === zeroAddress) continue;
      result.push({ ...listing, tokenId: allTokenIds[i] });
    }
    return result;
  }, [listingsData, allTokenIds]);

  return { activeListings, refetchListings };
}

export function useListPosition() {
  const contracts = useContracts();
  const {
    writeContract,
    data: txHash,
    isPending,
    reset,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash: txHash });

  function listPosition(tokenId: bigint, askPrice: bigint) {
    writeContract({
      address: contracts.marketplace,
      abi: marketplaceAbi,
      functionName: "list",
      args: [tokenId, askPrice],
    });
  }

  return { listPosition, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useCancelListing() {
  const contracts = useContracts();
  const {
    writeContract,
    data: txHash,
    isPending,
    reset,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash: txHash });

  function cancelListing(tokenId: bigint) {
    writeContract({
      address: contracts.marketplace,
      abi: marketplaceAbi,
      functionName: "cancelListing",
      args: [tokenId],
    });
  }

  return { cancelListing, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useBuyPosition() {
  const contracts = useContracts();
  const {
    writeContract,
    data: txHash,
    isPending,
    reset,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash: txHash });

  function buyPosition(tokenId: bigint) {
    writeContract({
      address: contracts.marketplace,
      abi: marketplaceAbi,
      functionName: "buy",
      args: [tokenId],
    });
  }

  return { buyPosition, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useApproveNFT() {
  const contracts = useContracts();
  const {
    writeContract,
    data: txHash,
    isPending,
    reset,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash: txHash });

  function approveNFT(tokenId: bigint) {
    writeContract({
      address: contracts.forward,
      abi: forwardAbi,
      functionName: "approve",
      args: [contracts.marketplace, tokenId],
    });
  }

  return { approveNFT, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useNFTApproval(tokenId: bigint | undefined) {
  const { address } = useAccount();
  const contracts = useContracts();

  const approvalContracts = useMemo(() => {
    const calls: Array<{ address: Address; abi: typeof forwardAbi; functionName: string; args?: readonly unknown[] }> = [];
    if (tokenId !== undefined) {
      calls.push({ address: contracts.forward as Address, abi: forwardAbi, functionName: "getApproved", args: [tokenId] as const });
    }
    if (address) {
      calls.push({ address: contracts.forward as Address, abi: forwardAbi, functionName: "isApprovedForAll", args: [address, contracts.marketplace] as const });
    }
    return calls;
  }, [tokenId, address, contracts.forward, contracts.marketplace]);

  const { data: approvalData, refetch: refetchApproval } = useReadContracts({
    contracts: approvalContracts,
    query: { enabled: approvalContracts.length > 0 },
  });

  const approvedAddress = tokenId !== undefined ? (approvalData?.[0]?.result as Address | undefined) : undefined;
  const isApprovedForAllIdx = tokenId !== undefined ? 1 : 0;
  const isApprovedForAll = address ? (approvalData?.[isApprovedForAllIdx]?.result as boolean | undefined) : undefined;

  const isApproved =
    approvedAddress?.toLowerCase() === contracts.marketplace.toLowerCase() ||
    isApprovedForAll === true;

  return { isApproved, refetchApproval };
}
