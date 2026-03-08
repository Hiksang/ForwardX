"use client";

import {
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
  useWatchContractEvent,
} from "wagmi";
import { useContracts, forwardAbi } from "@/lib/contracts";
import type { ForwardPosition, PositionWithId } from "@/types";
import { zeroAddress, type Address } from "viem";
import { useMemo, useCallback } from "react";

export function useNextPairId() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.forward,
    abi: forwardAbi,
    functionName: "nextPairId",
    query: { refetchInterval: 5_000 },
  });
}

export function usePosition(tokenId: bigint | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.forward,
    abi: forwardAbi,
    functionName: "getPosition",
    args: tokenId !== undefined ? [tokenId] : undefined,
    query: { enabled: tokenId !== undefined, refetchInterval: 10_000 },
  });
}

export function useAllPositions() {
  const { data: nextPairId, refetch: refetchNextPairId } = useNextPairId();
  const { address } = useAccount();
  const contracts = useContracts();

  // Generate all long token IDs (even: 2, 4, 6, ...)
  const longIds = useMemo(() => {
    if (!nextPairId || nextPairId <= 2n) return [];
    const ids: bigint[] = [];
    for (let i = 2n; i < nextPairId; i += 2n) {
      ids.push(i);
    }
    return ids;
  }, [nextPairId]);

  // Batch read all positions
  const positionContracts = useMemo(
    () =>
      longIds.map((id) => ({
        address: contracts.forward as Address,
        abi: forwardAbi,
        functionName: "getPosition" as const,
        args: [id] as const,
      })),
    [longIds, contracts.forward]
  );

  const ownerContracts = useMemo(
    () =>
      longIds.flatMap((id) => [
        {
          address: contracts.forward as Address,
          abi: forwardAbi,
          functionName: "ownerOf" as const,
          args: [id] as const,
        },
        {
          address: contracts.forward as Address,
          abi: forwardAbi,
          functionName: "ownerOf" as const,
          args: [id + 1n] as const,
        },
      ]),
    [longIds, contracts.forward]
  );

  const { data: positionsData, refetch: refetchPositionData } = useReadContracts({
    contracts: positionContracts,
    query: { enabled: longIds.length > 0, refetchInterval: 5_000 },
  });

  const { data: ownersData, refetch: refetchOwners } = useReadContracts({
    contracts: ownerContracts,
    query: { enabled: longIds.length > 0, refetchInterval: 5_000 },
  });

  // Comprehensive refetch: nextPairId (for new offers) + positions + owners
  const refetchAll = useCallback(() => {
    refetchNextPairId();
    refetchPositionData();
    refetchOwners();
  }, [refetchNextPairId, refetchPositionData, refetchOwners]);

  // Watch for on-chain events from other users → auto-refetch
  useWatchContractEvent({
    address: contracts.forward as Address,
    abi: forwardAbi,
    eventName: "OfferCreated",
    onLogs: () => { refetchNextPairId(); refetchPositionData(); refetchOwners(); },
    poll: true,
    pollingInterval: 4_000,
  });

  useWatchContractEvent({
    address: contracts.forward as Address,
    abi: forwardAbi,
    eventName: "OfferAccepted",
    onLogs: () => { refetchPositionData(); refetchOwners(); },
    poll: true,
    pollingInterval: 4_000,
  });

  useWatchContractEvent({
    address: contracts.forward as Address,
    abi: forwardAbi,
    eventName: "OfferCancelled",
    onLogs: () => { refetchPositionData(); refetchOwners(); },
    poll: true,
    pollingInterval: 4_000,
  });

  // Parse positions into structured data
  const positions = useMemo(() => {
    if (!positionsData || !ownersData) return [];
    const result: PositionWithId[] = [];

    for (let i = 0; i < longIds.length; i++) {
      const posResult = positionsData[i];
      if (posResult.status !== "success" || !posResult.result) continue;

      const pos = posResult.result as unknown as ForwardPosition;
      if (pos.notional === 0n) continue;

      const longOwnerResult = ownersData[i * 2];
      const shortOwnerResult = ownersData[i * 2 + 1];

      // After settlement, NFTs are burned so ownerOf reverts.
      // Fall back to originalOwner / counterparty for settled positions.
      // After accept: Long.originalOwner is always the long holder.
      // If originalOwner ≠ counterparty → creator was long, counterparty = short holder.
      // If originalOwner == counterparty → creator was short, short holder unknown from Long pos alone.
      let longOwner =
        longOwnerResult?.status === "success"
          ? (longOwnerResult.result as Address)
          : zeroAddress;
      let shortOwner =
        shortOwnerResult?.status === "success"
          ? (shortOwnerResult.result as Address)
          : zeroAddress;

      if (pos.settled && longOwner === zeroAddress && pos.counterparty !== zeroAddress) {
        longOwner = pos.originalOwner as Address;
        shortOwner = pos.counterparty as Address;
      }

      // Determine creator's side from originalOwner:
      // Long token has originalOwner = creator if creator chose Long, else address(0)
      // So: creatorIsLong = (pos.originalOwner !== zeroAddress) when reading the Long token
      const creatorIsLong = pos.originalOwner !== zeroAddress;

      // Add long position
      result.push({
        ...pos,
        tokenId: longIds[i],
        owner: longOwner,
        pairedOwner: shortOwner,
        pairedTokenId: longIds[i] + 1n,
        creatorIsLong,
        isLong: true,
      });

      // Add short position
      result.push({
        ...pos,
        tokenId: longIds[i] + 1n,
        owner: shortOwner,
        pairedOwner: longOwner,
        pairedTokenId: longIds[i],
        creatorIsLong,
        isLong: false,
      });
    }

    return result;
  }, [positionsData, ownersData, longIds]);

  // Filter: only user's positions
  const myPositions = useMemo(() => {
    if (!address) return [];
    return positions.filter(
      (p) => p.owner.toLowerCase() === address.toLowerCase()
    );
  }, [positions, address]);

  // Filter: open offers (counterparty == zero, not settled, not matured, not created by user)
  const openOffers = useMemo(() => {
    if (!positions.length) return [];
    const seen = new Set<string>();
    const addr = address?.toLowerCase() ?? "";
    const now = BigInt(Math.floor(Date.now() / 1000));
    return positions.filter((p) => {
      if (p.counterparty !== zeroAddress || p.settled) return false;
      // Hide matured open offers from the public list
      if (p.maturityTime <= now) return false;
      // Deduplicate: one entry per pair
      const pairKey = p.isLong ? p.tokenId.toString() : p.pairedTokenId.toString();
      if (seen.has(pairKey)) return false;
      seen.add(pairKey);
      if (!p.isLong) return false;
      // Exclude user's own offers: check ALL possible owner fields
      if (addr && (
        p.owner.toLowerCase() === addr ||
        p.pairedOwner.toLowerCase() === addr ||
        p.originalOwner.toLowerCase() === addr
      )) return false;
      return true;
    });
  }, [positions, address]);

  // Filter: user's own pending offers (counterparty == zero, user is creator)
  const myOpenOffers = useMemo(() => {
    if (!positions.length || !address) return [];
    const seen = new Set<string>();
    const addr = address.toLowerCase();
    return positions.filter((p) => {
      if (p.counterparty !== zeroAddress || p.settled) return false;
      const pairKey = p.isLong ? p.tokenId.toString() : p.pairedTokenId.toString();
      if (seen.has(pairKey)) return false;
      seen.add(pairKey);
      // Only show Long entry (deduplicated)
      if (!p.isLong) return false;
      // Must be user's offer
      return (
        p.owner.toLowerCase() === addr ||
        p.pairedOwner.toLowerCase() === addr ||
        p.originalOwner.toLowerCase() === addr
      );
    });
  }, [positions, address]);

  return { positions, myPositions, myOpenOffers, openOffers, refetchPositions: refetchAll };
}

export function useCreateOffer() {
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

  function createOffer(
    marketId: `0x${string}`,
    notional: bigint,
    forwardRate: bigint,
    maturityTime: bigint,
    isLong: boolean
  ) {
    writeContract({
      address: contracts.forward,
      abi: forwardAbi,
      functionName: "createOffer",
      args: [marketId, notional, forwardRate, maturityTime, isLong],
    });
  }

  return { createOffer, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useAcceptOffer() {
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

  function acceptOffer(tokenId: bigint) {
    writeContract({
      address: contracts.forward,
      abi: forwardAbi,
      functionName: "acceptOffer",
      args: [tokenId],
    });
  }

  return { acceptOffer, txHash, isPending, isConfirming, isConfirmed, reset, error };
}

export function useCancelOffer() {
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

  function cancelOffer(tokenId: bigint) {
    writeContract({
      address: contracts.forward,
      abi: forwardAbi,
      functionName: "cancelOffer",
      args: [tokenId],
    });
  }

  return { cancelOffer, txHash, isPending, isConfirming, isConfirmed, reset, error };
}
