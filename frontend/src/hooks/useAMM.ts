"use client";

import {
  useAccount,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  useContracts,
  maturityTokenFactoryAbi,
  fxPoolAbi,
  fxPoolUsdcAbi,
  erc20Abi,
  maturityTokenAbi,
  routerAbi,
} from "@/lib/contracts";
import { useMemo } from "react";
import type { Address } from "viem";

export type PoolMarket = "KRW" | "EUR" | "JPY" | "SAMSUNG" | "GOOGLE";

function usePoolAddresses(market: PoolMarket) {
  const contracts = useContracts();
  const shared = {
    mockUsdc: contracts.mockUsdc,
    maturityTokenFactory: contracts.maturityTokenFactory,
    router: contracts.router,
    aUsdc: contracts.aUsdc,
    collateralSwap: contracts.collateralSwap,
    escrowVault: contracts.escrowVault,
  };
  if (market === "EUR") {
    return { ...shared, fxPool: contracts.fxPoolEur, fToken: contracts.fTokenEur, sfToken: contracts.sfTokenEur, seriesId: contracts.seriesIdEur, fxPoolUsdc: contracts.fxPoolUsdcEur };
  }
  if (market === "JPY") {
    return { ...shared, fxPool: contracts.fxPoolJpy, fToken: contracts.fTokenJpy, sfToken: contracts.sfTokenJpy, seriesId: contracts.seriesIdJpy, fxPoolUsdc: contracts.fxPoolUsdcJpy };
  }
  if (market === "SAMSUNG") {
    return { ...shared, fxPool: contracts.fxPoolSamsung, fToken: contracts.fTokenSamsung, sfToken: contracts.sfTokenSamsung, seriesId: contracts.seriesIdSamsung, fxPoolUsdc: contracts.fxPoolUsdcSamsung };
  }
  if (market === "GOOGLE") {
    return { ...shared, fxPool: contracts.fxPoolGoogle, fToken: contracts.fTokenGoogle, sfToken: contracts.sfTokenGoogle, seriesId: contracts.seriesIdGoogle, fxPoolUsdc: contracts.fxPoolUsdcGoogle };
  }
  return { ...shared, fxPool: contracts.fxPool, fToken: contracts.fToken, sfToken: contracts.sfToken, seriesId: contracts.seriesIdKrw, fxPoolUsdc: contracts.fxPoolUsdc };
}

export function useAMM(market: PoolMarket = "KRW") {
  const { address } = useAccount();
  const contracts = useContracts();
  const pool = usePoolAddresses(market);

  // ─── Batch 1: User balances + allowances (requires address) ───
  const userContracts = useMemo(() => {
    if (!address) return [];
    return [
      { address: pool.fToken as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [address] as const },
      { address: pool.sfToken as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [address] as const },
      { address: pool.mockUsdc as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [address] as const },
      { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "balanceOf" as const, args: [address] as const },
      { address: pool.mockUsdc as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.maturityTokenFactory] as const },
      { address: pool.fToken as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.fxPool] as const },
      { address: pool.sfToken as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.fxPool] as const },
      // Router allowances (for buyToken/sellToken)
      { address: pool.mockUsdc as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.router] as const },
      { address: pool.fToken as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.router] as const },
      { address: pool.sfToken as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.router] as const },
      // USDC Pool: LP balance + allowances for fToken & USDC to FXPoolUSDC (indices 10, 11, 12)
      { address: pool.fxPoolUsdc as Address, abi: fxPoolUsdcAbi, functionName: "balanceOf" as const, args: [address] as const },
      { address: pool.fToken as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.fxPoolUsdc] as const },
      { address: pool.mockUsdc as Address, abi: erc20Abi, functionName: "allowance" as const, args: [address, pool.fxPoolUsdc] as const },
    ];
  }, [address, pool.fToken, pool.sfToken, pool.mockUsdc, pool.fxPool, pool.fxPoolUsdc, pool.maturityTokenFactory, pool.router]);

  const { data: userData, refetch: refetchUser } = useReadContracts({
    contracts: userContracts,
    query: { enabled: !!address, refetchInterval: 5_000 },
  });

  const fTokenBalance = userData?.[0]?.result as bigint | undefined;
  const sfTokenBalance = userData?.[1]?.result as bigint | undefined;
  const usdcBalance = userData?.[2]?.result as bigint | undefined;
  const lpBalance = userData?.[3]?.result as bigint | undefined;
  const usdcAllowance = userData?.[4]?.result as bigint | undefined;
  const fTokenPoolAllowance = userData?.[5]?.result as bigint | undefined;
  const sfTokenPoolAllowance = userData?.[6]?.result as bigint | undefined;
  const usdcRouterAllowance = userData?.[7]?.result as bigint | undefined;
  const fTokenRouterAllowance = userData?.[8]?.result as bigint | undefined;
  const sfTokenRouterAllowance = userData?.[9]?.result as bigint | undefined;
  const usdcPoolLpBalance = userData?.[10]?.result as bigint | undefined;
  const fTokenUsdcPoolAllowance = userData?.[11]?.result as bigint | undefined;
  const usdcUsdcPoolAllowance = userData?.[12]?.result as bigint | undefined;

  // ─── Batch 2: Pool state + settlement (no address needed) ───
  const poolContracts = useMemo(() => [
    { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "getReserves" as const },
    { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "getCurrentT" as const },
    { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "getSkew" as const },
    { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "totalSupply" as const },
    { address: pool.fxPool as Address, abi: fxPoolAbi, functionName: "maturity" as const },
    { address: pool.fToken as Address, abi: maturityTokenAbi, functionName: "isSettled" as const },
    { address: pool.fToken as Address, abi: maturityTokenAbi, functionName: "redemptionRate" as const },
    { address: pool.sfToken as Address, abi: maturityTokenAbi, functionName: "redemptionRate" as const },
    // USDC Pool state (indices 8, 9)
    { address: pool.fxPoolUsdc as Address, abi: fxPoolUsdcAbi, functionName: "getReserves" as const },
    { address: pool.fxPoolUsdc as Address, abi: fxPoolUsdcAbi, functionName: "totalSupply" as const },
  ], [pool.fxPool, pool.fxPoolUsdc, pool.fToken, pool.sfToken]);

  const { data: poolData, refetch: refetchPool } = useReadContracts({
    contracts: poolContracts,
    query: { refetchInterval: 5_000 },
  });

  const reserves = poolData?.[0]?.result as [bigint, bigint] | undefined;
  const currentT = poolData?.[1]?.result as bigint | undefined;
  const skew = poolData?.[2]?.result as bigint | undefined;
  const totalSupply = poolData?.[3]?.result as bigint | undefined;
  const maturity = poolData?.[4]?.result as bigint | undefined;
  const fTokenSettled = poolData?.[5]?.result as boolean | undefined;
  const fTokenRedemptionRate = fTokenSettled ? (poolData?.[6]?.result as bigint | undefined) : undefined;
  const sfTokenRedemptionRate = fTokenSettled ? (poolData?.[7]?.result as bigint | undefined) : undefined;
  const usdcPoolReserves = poolData?.[8]?.result as [bigint, bigint] | undefined;
  const usdcPoolTotalSupply = poolData?.[9]?.result as bigint | undefined;

  // ─── Write: Approve ───
  const {
    writeContract: doApprove,
    data: approveTxHash,
    isPending: isApproving,
    reset: resetApprove,
    error: approveError,
  } = useWriteContract();
  const { isLoading: isApproveConfirming, isSuccess: isApproveConfirmed } =
    useWaitForTransactionReceipt({ hash: approveTxHash });

  // ─── Write: Mint ───
  const {
    writeContract: doMint,
    data: mintTxHash,
    isPending: isMinting,
    reset: resetMint,
    error: mintError,
  } = useWriteContract();
  const { isLoading: isMintConfirming, isSuccess: isMintConfirmed } =
    useWaitForTransactionReceipt({ hash: mintTxHash });

  // ─── Write: Swap ───
  const {
    writeContract: doSwap,
    data: swapTxHash,
    isPending: isSwapping,
    reset: resetSwap,
    error: swapError,
  } = useWriteContract();
  const { isLoading: isSwapConfirming, isSuccess: isSwapConfirmed } =
    useWaitForTransactionReceipt({ hash: swapTxHash });

  // ─── Write: Add Liquidity ───
  const {
    writeContract: doAddLiq,
    data: addLiqTxHash,
    isPending: isAddingLiq,
    reset: resetAddLiq,
  } = useWriteContract();
  const { isLoading: isAddLiqConfirming, isSuccess: isAddLiqConfirmed } =
    useWaitForTransactionReceipt({ hash: addLiqTxHash });

  // ─── Write: Remove Liquidity ───
  const {
    writeContract: doRemoveLiq,
    data: removeLiqTxHash,
    isPending: isRemovingLiq,
    reset: resetRemoveLiq,
  } = useWriteContract();
  const { isLoading: isRemoveLiqConfirming, isSuccess: isRemoveLiqConfirmed } =
    useWaitForTransactionReceipt({ hash: removeLiqTxHash });

  // ─── Write: Redeem ───
  const {
    writeContract: doRedeem,
    data: redeemTxHash,
    isPending: isRedeeming,
    reset: resetRedeem,
  } = useWriteContract();
  const { isLoading: isRedeemConfirming, isSuccess: isRedeemConfirmed } =
    useWaitForTransactionReceipt({ hash: redeemTxHash });

  // ─── Write: USDC Pool Add Liquidity ───
  const {
    writeContract: doUsdcPoolAddLiq,
    data: usdcPoolAddLiqTxHash,
    isPending: isUsdcPoolAddingLiq,
    reset: resetUsdcPoolAddLiq,
  } = useWriteContract();
  const { isLoading: isUsdcPoolAddLiqConfirming, isSuccess: isUsdcPoolAddLiqConfirmed } =
    useWaitForTransactionReceipt({ hash: usdcPoolAddLiqTxHash });

  // ─── Write: USDC Pool Remove Liquidity ───
  const {
    writeContract: doUsdcPoolRemoveLiq,
    data: usdcPoolRemoveLiqTxHash,
    isPending: isUsdcPoolRemovingLiq,
    reset: resetUsdcPoolRemoveLiq,
  } = useWriteContract();
  const { isLoading: isUsdcPoolRemoveLiqConfirming, isSuccess: isUsdcPoolRemoveLiqConfirmed } =
    useWaitForTransactionReceipt({ hash: usdcPoolRemoveLiqTxHash });

  // ─── Write: Buy Token (via Router) ───
  const {
    writeContract: doBuy,
    data: buyTxHash,
    isPending: isBuying,
    reset: resetBuy,
    error: buyError,
  } = useWriteContract();
  const { isLoading: isBuyConfirming, isSuccess: isBuyConfirmed } =
    useWaitForTransactionReceipt({ hash: buyTxHash });

  // ─── Write: Sell Token (via Router) ───
  const {
    writeContract: doSell,
    data: sellTxHash,
    isPending: isSelling,
    reset: resetSell,
    error: sellError,
  } = useWriteContract();
  const { isLoading: isSellConfirming, isSuccess: isSellConfirmed } =
    useWaitForTransactionReceipt({ hash: sellTxHash });

  // ─── Actions ───

  function approveUsdc(amount: bigint) {
    doApprove({
      address: pool.mockUsdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.maturityTokenFactory, amount],
    });
  }

  function approveFTokenForPool(amount: bigint) {
    doApprove({
      address: pool.fToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.fxPool, amount],
    });
  }

  function approveSfTokenForPool(amount: bigint) {
    doApprove({
      address: pool.sfToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.fxPool, amount],
    });
  }

  function mint(amount: bigint) {
    doMint({
      address: pool.maturityTokenFactory,
      abi: maturityTokenFactoryAbi,
      functionName: "mint",
      args: [pool.seriesId, amount],
    });
  }

  function swap(tokenIn: `0x${string}`, amountIn: bigint, minOut: bigint) {
    doSwap({
      address: pool.fxPool,
      abi: fxPoolAbi,
      functionName: "swap",
      args: [tokenIn, amountIn, minOut],
    });
  }

  function addLiquidity(amountX: bigint, amountY: bigint, minLp: bigint) {
    doAddLiq({
      address: pool.fxPool,
      abi: fxPoolAbi,
      functionName: "addLiquidity",
      args: [amountX, amountY, minLp],
    });
  }

  function removeLiquidity(lpTokens: bigint, minX: bigint, minY: bigint) {
    doRemoveLiq({
      address: pool.fxPool,
      abi: fxPoolAbi,
      functionName: "removeLiquidity",
      args: [lpTokens, minX, minY],
    });
  }

  function redeemFToken(amount: bigint) {
    doRedeem({
      address: pool.fToken,
      abi: maturityTokenAbi,
      functionName: "redeem",
      args: [amount],
    });
  }

  function redeemSfToken(amount: bigint) {
    doRedeem({
      address: pool.sfToken,
      abi: maturityTokenAbi,
      functionName: "redeem",
      args: [amount],
    });
  }

  function approveFTokenForUsdcPool(amount: bigint) {
    doApprove({
      address: pool.fToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.fxPoolUsdc, amount],
    });
  }

  function approveUsdcForUsdcPool(amount: bigint) {
    doApprove({
      address: pool.mockUsdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.fxPoolUsdc, amount],
    });
  }

  function usdcPoolAddLiquidity(amountFToken: bigint, amountUSDC: bigint, minLp: bigint) {
    doUsdcPoolAddLiq({
      address: pool.fxPoolUsdc,
      abi: fxPoolUsdcAbi,
      functionName: "addLiquidity",
      args: [amountFToken, amountUSDC, minLp],
    });
  }

  function usdcPoolRemoveLiquidity(lpTokens: bigint, minFToken: bigint, minUSDC: bigint) {
    doUsdcPoolRemoveLiq({
      address: pool.fxPoolUsdc,
      abi: fxPoolUsdcAbi,
      functionName: "removeLiquidity",
      args: [lpTokens, minFToken, minUSDC],
    });
  }

  function approveUsdcForRouter(amount: bigint) {
    doApprove({
      address: pool.mockUsdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.router, amount],
    });
  }

  function approveFTokenForRouter(amount: bigint) {
    doApprove({
      address: pool.fToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.router, amount],
    });
  }

  function approveSfTokenForRouter(amount: bigint) {
    doApprove({
      address: pool.sfToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [pool.router, amount],
    });
  }

  function getDeadline() {
    return BigInt(Math.floor(Date.now() / 1000) + 3600);
  }

  function buyToken(usdcAmount: bigint, wantFToken: boolean, minOut: bigint) {
    doBuy({
      address: pool.router,
      abi: routerAbi,
      functionName: "buyToken",
      args: [pool.seriesId, usdcAmount, pool.fxPoolUsdc, pool.fxPool, wantFToken, minOut, getDeadline()],
    });
  }

  function sellToken(tokenAmount: bigint, isFToken: boolean, minUsdcOut: bigint) {
    if (!isFToken) {
      // sfToken → USDC: use multi-hop (sfToken → fToken via YS Pool → USDC via USDC Pool)
      doSell({
        address: pool.router,
        abi: routerAbi,
        functionName: "sellTokenMultiHop",
        args: [pool.seriesId, tokenAmount, pool.fxPoolUsdc, pool.fxPool, false, minUsdcOut, getDeadline()],
      });
    } else {
      doSell({
        address: pool.router,
        abi: routerAbi,
        functionName: "sellToken",
        args: [pool.seriesId, tokenAmount, pool.fxPoolUsdc, true, minUsdcOut, getDeadline()],
      });
    }
  }

  function refetchAll() {
    refetchUser();
    refetchPool();
  }

  return {
    // Pool addresses (for ActionPanel to use in approve targets, etc.)
    pool,
    // Balances
    fTokenBalance,
    sfTokenBalance,
    usdcBalance,
    lpBalance,
    // Pool state
    reserves,
    currentT,
    skew,
    totalSupply,
    maturity,
    // Settlement state
    isSettled: fTokenSettled,
    fTokenRedemptionRate,
    sfTokenRedemptionRate,
    // Allowances
    usdcAllowance,
    fTokenPoolAllowance,
    sfTokenPoolAllowance,
    usdcRouterAllowance,
    fTokenRouterAllowance,
    sfTokenRouterAllowance,
    // USDC Pool state
    usdcPoolLpBalance,
    usdcPoolReserves,
    usdcPoolTotalSupply,
    fTokenUsdcPoolAllowance,
    usdcUsdcPoolAllowance,
    // Actions
    approveUsdc,
    approveFTokenForPool,
    approveSfTokenForPool,
    approveUsdcForRouter,
    approveFTokenForRouter,
    approveSfTokenForRouter,
    approveFTokenForUsdcPool,
    approveUsdcForUsdcPool,
    usdcPoolAddLiquidity,
    usdcPoolRemoveLiquidity,
    mint,
    swap,
    addLiquidity,
    removeLiquidity,
    redeemFToken,
    redeemSfToken,
    buyToken,
    sellToken,
    refetchAll,
    // Approve state
    isApproving,
    isApproveConfirming,
    isApproveConfirmed,
    resetApprove,
    approveError,
    // Mint state
    isMinting,
    isMintConfirming,
    isMintConfirmed,
    resetMint,
    mintError,
    // Swap state
    isSwapping,
    isSwapConfirming,
    isSwapConfirmed,
    resetSwap,
    // Add liq state
    isAddingLiq,
    isAddLiqConfirming,
    isAddLiqConfirmed,
    resetAddLiq,
    // Remove liq state
    isRemovingLiq,
    isRemoveLiqConfirming,
    isRemoveLiqConfirmed,
    resetRemoveLiq,
    // Redeem state
    isRedeeming,
    isRedeemConfirming,
    isRedeemConfirmed,
    resetRedeem,
    // USDC Pool Add Liq state
    isUsdcPoolAddingLiq,
    isUsdcPoolAddLiqConfirming,
    isUsdcPoolAddLiqConfirmed,
    resetUsdcPoolAddLiq,
    // USDC Pool Remove Liq state
    isUsdcPoolRemovingLiq,
    isUsdcPoolRemoveLiqConfirming,
    isUsdcPoolRemoveLiqConfirmed,
    resetUsdcPoolRemoveLiq,
    // Buy state
    isBuying,
    isBuyConfirming,
    isBuyConfirmed,
    resetBuy,
    buyError,
    // Sell state
    isSelling,
    isSellConfirming,
    isSellConfirmed,
    resetSell,
    sellError,
    // Swap error
    swapError,
  };
}
