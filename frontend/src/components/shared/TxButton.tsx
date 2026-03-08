"use client";

import { useAccount, useSwitchChain } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { hyperEvmTestnet, supportedChainIds } from "@/lib/chains";

interface TxButtonProps {
  onClick: () => void;
  isPending: boolean;
  isConfirming: boolean;
  isConfirmed: boolean;
  label: string;
  disabled?: boolean;
  className?: string;
}

export function TxButton({
  onClick,
  isPending,
  isConfirming,
  isConfirmed,
  label,
  disabled,
  className = "",
}: TxButtonProps) {
  const { chainId } = useAccount();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const isWrongNetwork = chainId && !supportedChainIds.includes(chainId);

  if (isWrongNetwork) {
    return (
      <div className={`space-y-2 ${className}`}>
        <button
          onClick={() => switchChain({ chainId: baseSepolia.id })}
          disabled={isSwitching}
          className="w-full px-4 py-3 rounded-xl font-medium text-sm bg-blue-600 text-white hover:bg-blue-500 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isSwitching ? "Switching..." : "Switch to Base Sepolia"}
        </button>
        <button
          onClick={() => switchChain({ chainId: hyperEvmTestnet.id })}
          disabled={isSwitching}
          className="w-full px-4 py-3 rounded-xl font-medium text-sm bg-emerald-600 text-white hover:bg-emerald-500 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isSwitching ? "Switching..." : "Switch to HyperEVM Testnet"}
        </button>
      </div>
    );
  }

  const isLoading = isPending || isConfirming;

  let displayLabel = label;
  if (isPending) displayLabel = "Confirm in wallet...";
  if (isConfirming) displayLabel = "Confirming...";
  if (isConfirmed) displayLabel = "Confirmed!";

  return (
    <button
      onClick={onClick}
      disabled={disabled || isLoading}
      className={`w-full px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 ${
        isConfirmed
          ? "bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.3)]"
          : isLoading
            ? "bg-gray-100 text-gray-500 cursor-wait"
            : disabled
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-blue-600 text-white hover:bg-blue-500 hover:shadow-lg active:scale-[0.98] shadow-sm"
      } ${className}`}
    >
      <span className="inline-flex items-center justify-center gap-2">
        {isLoading && (
          <span className="inline-block w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
        )}
        {isConfirmed && (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        )}
        {displayLabel}
      </span>
    </button>
  );
}
