"use client";

import { useAccount, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useContracts, vaultAbi, erc20Abi } from "@/lib/contracts";
import { useMemo } from "react";
import type { Address } from "viem";

export function useVault() {
  const { address } = useAccount();
  const contracts = useContracts();

  const batchContracts = useMemo(() => {
    if (!address) return [];
    return [
      { address: contracts.vault as Address, abi: vaultAbi, functionName: "freeBalance" as const, args: [address] as const },
      { address: contracts.vault as Address, abi: vaultAbi, functionName: "lockedBalance" as const, args: [address] as const },
      { address: contracts.usdc as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [address] as const },
      { address: contracts.usdc as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, contracts.vault] as const },
    ];
  }, [address, contracts.vault, contracts.usdc]);

  const { data: batchData, refetch: refetchBatch } = useReadContracts({
    contracts: batchContracts,
    query: { enabled: !!address, refetchInterval: 5_000 },
  });

  const freeBalance = batchData?.[0]?.result as bigint | undefined;
  const lockedBalance = batchData?.[1]?.result as bigint | undefined;
  const walletBalance = batchData?.[2]?.result as bigint | undefined;
  const allowance = batchData?.[3]?.result as bigint | undefined;

  // --- Approve ---
  const {
    writeContract: doApprove,
    data: approveTxHash,
    isPending: isApproving,
    reset: resetApprove,
  } = useWriteContract();

  const { isLoading: isApproveConfirming, isSuccess: isApproveConfirmed } =
    useWaitForTransactionReceipt({ hash: approveTxHash });

  // --- Deposit ---
  const {
    writeContract: doDeposit,
    data: depositTxHash,
    isPending: isDepositing,
    reset: resetDeposit,
  } = useWriteContract();

  const { isLoading: isDepositConfirming, isSuccess: isDepositConfirmed } =
    useWaitForTransactionReceipt({ hash: depositTxHash });

  // --- Withdraw ---
  const {
    writeContract: doWithdraw,
    data: withdrawTxHash,
    isPending: isWithdrawing,
    reset: resetWithdraw,
  } = useWriteContract();

  const { isLoading: isWithdrawConfirming, isSuccess: isWithdrawConfirmed } =
    useWaitForTransactionReceipt({ hash: withdrawTxHash });

  function approve(amount: bigint) {
    doApprove({
      address: contracts.usdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [contracts.vault, amount],
    });
  }

  function deposit(amount: bigint) {
    doDeposit({
      address: contracts.vault,
      abi: vaultAbi,
      functionName: "deposit",
      args: [amount],
    });
  }

  function withdraw(amount: bigint) {
    doWithdraw({
      address: contracts.vault,
      abi: vaultAbi,
      functionName: "withdraw",
      args: [amount],
    });
  }

  function refetchAll() {
    refetchBatch();
  }

  return {
    freeBalance,
    lockedBalance,
    walletBalance,
    allowance,
    approve,
    deposit,
    withdraw,
    isApproving,
    isApproveConfirming,
    isApproveConfirmed,
    isDepositing,
    isDepositConfirming,
    isDepositConfirmed,
    isWithdrawing,
    isWithdrawConfirming,
    isWithdrawConfirmed,
    resetApprove,
    resetDeposit,
    resetWithdraw,
    refetchAll,
    depositTxHash,
    withdrawTxHash,
  };
}
