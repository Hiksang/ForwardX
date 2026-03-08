"use client";

import { useEffect, useState } from "react";
import { useAccount, useChainId, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useContracts, mockUsdcAbi, erc20Abi } from "@/lib/contracts";
import { hyperEvmTestnet } from "@/lib/chains";
import { formatUSDC } from "@/lib/format";
import { TxButton } from "@/components/shared/TxButton";
import { useToast } from "@/components/shared/Toast";

export default function FaucetPage() {
  const { address, isConnected, connector } = useAccount();
  const { toast } = useToast();
  const [copiedMusdc, setCopiedMusdc] = useState(false);
  const [copiedAusdc, setCopiedAusdc] = useState(false);
  const contracts = useContracts();
  const chainId = useChainId();
  const explorerBase = chainId === hyperEvmTestnet.id
    ? "https://testnet.purrsec.com/address"
    : "https://sepolia.basescan.org/address";

  // ── mUSDC ──
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: contracts.mockUsdc,
    abi: mockUsdcAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 5_000 },
  });

  const {
    writeContract: doFaucet,
    data: faucetTxHash,
    isPending: isFaucetPending,
    reset: resetFaucet,
  } = useWriteContract();

  const { isLoading: isFaucetConfirming, isSuccess: isFaucetConfirmed } =
    useWaitForTransactionReceipt({ hash: faucetTxHash });

  const mintAbi = [{
    type: "function" as const,
    name: "mint" as const,
    inputs: [
      { name: "to", type: "address" as const },
      { name: "amount", type: "uint256" as const },
    ],
    outputs: [],
    stateMutability: "nonpayable" as const,
  }] as const;

  useEffect(() => {
    if (isFaucetConfirmed) {
      toast("10,000 mUSDC received!", "success");
      refetchBalance();
      refetchAusdcBalance();
      setTimeout(() => resetFaucet(), 3000);
    }
  }, [isFaucetConfirmed]);

  function handleFaucet() {
    if (!address) return;
    if (chainId === hyperEvmTestnet.id) {
      // HyperEVM MockUSDC uses ERC20Mock (mint only, no faucet function)
      doFaucet({
        address: contracts.mockUsdc,
        abi: mintAbi,
        functionName: "mint",
        args: [address, BigInt(10_000e6)],
      });
    } else {
      doFaucet({
        address: contracts.mockUsdc,
        abi: mockUsdcAbi,
        functionName: "faucet",
      });
    }
  }

  // ── aUSDC ──
  const hasAusdc = contracts.aUsdc !== "0x0000000000000000000000000000000000000000";

  const { data: ausdcBalance, refetch: refetchAusdcBalance } = useReadContract({
    address: contracts.aUsdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address && hasAusdc, refetchInterval: 5_000 },
  });

  const {
    writeContract: doAusdcMint,
    data: ausdcTxHash,
    isPending: isAusdcPending,
    reset: resetAusdc,
  } = useWriteContract();

  const { isLoading: isAusdcConfirming, isSuccess: isAusdcConfirmed } =
    useWaitForTransactionReceipt({ hash: ausdcTxHash });

  useEffect(() => {
    if (isAusdcConfirmed) {
      toast("10,000 aUSDC received!", "success");
      refetchAusdcBalance();
      setTimeout(() => resetAusdc(), 3000);
    }
  }, [isAusdcConfirmed]);

  function handleAusdcFaucet() {
    if (!address) return;
    doAusdcMint({
      address: contracts.aUsdc,
      abi: mintAbi,
      functionName: "mint",
      args: [address, BigInt(10_000e6)],
    });
  }

  function handleCopyMusdc() {
    navigator.clipboard.writeText(contracts.mockUsdc);
    setCopiedMusdc(true);
    toast("Address copied!", "success");
    setTimeout(() => setCopiedMusdc(false), 2000);
  }

  function handleCopyAusdc() {
    navigator.clipboard.writeText(contracts.aUsdc);
    setCopiedAusdc(true);
    toast("Address copied!", "success");
    setTimeout(() => setCopiedAusdc(false), 2000);
  }

  async function handleAddMusdcToWallet() {
    try {
      const provider = await connector?.getProvider();
      if (provider && (provider as any).request) {
        await (provider as any).request({
          method: "wallet_watchAsset",
          params: {
            type: "ERC20",
            options: {
              address: contracts.mockUsdc,
              symbol: "mUSDC",
              decimals: 6,
            },
          },
        });
        toast("mUSDC added to wallet!", "success");
      }
    } catch {
      toast("Failed to add token", "error");
    }
  }

  async function handleAddAusdcToWallet() {
    try {
      const provider = await connector?.getProvider();
      if (provider && (provider as any).request) {
        await (provider as any).request({
          method: "wallet_watchAsset",
          params: {
            type: "ERC20",
            options: {
              address: contracts.aUsdc,
              symbol: "aUSDC",
              decimals: 6,
            },
          },
        });
        toast("aUSDC added to wallet!", "success");
      }
    } catch {
      toast("Failed to add token", "error");
    }
  }

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
            <path d="M12 6v6l4 2" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">Faucet</h1>
        <p className="text-gray-500 text-sm">Connect your wallet to get test mUSDC.</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold tracking-tight mb-6">Faucet</h1>

      {/* Balance Card */}
      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm mb-6">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Your mUSDC Balance</p>
        <p className="text-3xl font-mono font-bold text-gray-900 tracking-tight">
          {balance !== undefined ? formatUSDC(balance as bigint) : "—"}
        </p>
        <p className="text-sm text-gray-500 mt-1">Mock USDC (mUSDC)</p>
      </div>

      {/* Faucet Card */}
      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
        <div className="text-center mb-6">
          <p className="text-sm text-gray-600 mb-2">
            Get <span className="font-mono font-bold text-gray-900">10,000 mUSDC</span> per request
          </p>
          <p className="text-xs text-gray-400">
            Use mUSDC to trade on the Tokenized Forward AMM
          </p>
        </div>

        <TxButton
          onClick={handleFaucet}
          isPending={isFaucetPending}
          isConfirming={isFaucetConfirming}
          isConfirmed={isFaucetConfirmed}
          label="Get 10,000 mUSDC"
        />

        {/* Contract Info + Actions */}
        <div className="mt-4 p-3 bg-gray-50 rounded-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-gray-500 min-w-0">
              <span className="font-medium text-gray-700">Contract:</span>{" "}
              <a
                href={`${explorerBase}/${contracts.mockUsdc}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-600 hover:underline break-all"
              >
                {contracts.mockUsdc.slice(0, 10)}...{contracts.mockUsdc.slice(-8)}
              </a>
            </p>

            {/* Copy Button */}
            <button
              onClick={handleCopyMusdc}
              className="flex-shrink-0 p-1.5 rounded-md hover:bg-gray-200 transition-colors"
              title="Copy address"
            >
              {copiedMusdc ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                </svg>
              )}
            </button>
          </div>

          {/* Add to Wallet Button */}
          <button
            onClick={handleAddMusdcToWallet}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-500">
              <rect x="2" y="6" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
              <circle cx="16" cy="15" r="1.5" />
            </svg>
            Add mUSDC to Wallet
          </button>
        </div>
      </div>

      {/* aUSDC Faucet Card */}
      {hasAusdc && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm mt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs text-gray-500 mb-1">Your aUSDC Balance</p>
              <p className="text-2xl font-mono font-bold text-gray-900">
                {ausdcBalance !== undefined ? formatUSDC(ausdcBalance as bigint) : "—"}
              </p>
              <p className="text-sm text-gray-500 mt-0.5">Aave USDC (aUSDC)</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
              <span className="text-purple-600 font-bold text-sm">a</span>
            </div>
          </div>

          <div className="text-center mb-4">
            <p className="text-xs text-gray-400">
              Mint fTokens/sfTokens directly with aUSDC via CollateralSwap
            </p>
          </div>

          <TxButton
            onClick={handleAusdcFaucet}
            isPending={isAusdcPending}
            isConfirming={isAusdcConfirming}
            isConfirmed={isAusdcConfirmed}
            label="Get 10,000 aUSDC"
          />

          {/* Contract Info + Actions */}
          <div className="mt-4 p-3 bg-gray-50 rounded-lg space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-500 min-w-0">
                <span className="font-medium text-gray-700">Contract:</span>{" "}
                <a
                  href={`${explorerBase}/${contracts.aUsdc}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-blue-600 hover:underline break-all"
                >
                  {contracts.aUsdc.slice(0, 10)}...{contracts.aUsdc.slice(-8)}
                </a>
              </p>

              <button
                onClick={handleCopyAusdc}
                className="flex-shrink-0 p-1.5 rounded-md hover:bg-gray-200 transition-colors"
                title="Copy address"
              >
                {copiedAusdc ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                  </svg>
                )}
              </button>
            </div>

            <button
              onClick={handleAddAusdcToWallet}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-500">
                <rect x="2" y="6" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
                <circle cx="16" cy="15" r="1.5" />
              </svg>
              Add aUSDC to Wallet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
